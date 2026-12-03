import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MODO, VERSION_EVA } from '../config';
import { accesoEstudiante, cerrarAcceso } from '../servicio/acceso';
import { enviarCopia, leerCopiaRemota } from '../servicio/evidencias';
import type { ClavePublicaInvestigador } from '../seguridad/cripto';
import type { ModalidadAyuda } from '../datos/tipos';
import { obtenerClavePublica, obtenerRegistros } from '../datos/proveedores';
import { importarRegistroDemo } from '../demo/demo';
import {
  actualizarControlReal, guardarEstado, leerEstado, leerRegistro, leerRegistroReal, solicitarPersistencia,
} from '../datos/almacen';
import { ColaGuardado } from '../datos/cola';
import { crearRespaldo, type ArchivoRespaldo } from '../datos/respaldo';
import { abrirRecuperacion, ErrorRecuperacion, type Recuperacion } from '../datos/recuperacion';
import {
  estadoInicial,
  migrarEstado,
  type Dispositivo,
  type EstadoParticipante,
  type EventoProceso,
} from '../datos/tipos';
import { derivarClaveAES, descifrarJSON } from '../seguridad/cripto';
import { normalizarCredencial, verificarCredencial } from '../seguridad/credenciales';

export type EstadoGuardado =
  | { tipo: 'sin_cambios' }
  | { tipo: 'pendiente' }
  | { tipo: 'guardando' }
  | { tipo: 'guardado'; hora: string }
  | { tipo: 'error'; mensaje: string };

/** Tiempo máximo entre un cambio y su escritura (no se reinicia al seguir escribiendo). */
export const ESPERA_MAXIMA_MS = 400;

export type ResultadoImportacion =
  | { tipo: 'listo'; estado: EstadoParticipante; masReciente: boolean }
  | { tipo: 'error'; mensaje: string };

interface Sesion {
  estado: EstadoParticipante;
  cuenta: string | undefined;
  sincronizacion: 'pendiente' | 'sincronizada' | 'conflicto' | null;
  claveBorrador: () => CryptoKey | null;
  usarCopiaServidor: () => Promise<void>;
  guardado: EstadoGuardado;
  otraPestana: boolean;
  actualizar: (cambio: (e: EstadoParticipante) => EstadoParticipante) => void;
  registrarEvento: (ev: Omit<EventoProceso, 't'>) => void;
  guardarAhora: () => Promise<void>;
  salir: () => Promise<void>;
  leerRespaldoPropio: (archivo: ArchivoRespaldo) => Promise<ResultadoImportacion>;
  reemplazarEstado: (e: EstadoParticipante) => Promise<void>;
}

interface Ctx {
  sesion: Sesion | null;
  entrar: (credencial: string, codigo?: string, recuperacion?: Recuperacion) => Promise<'ok' | 'credencial_invalida'>;
  /** Respaldo traído de otro computador, a la espera de entrar con la credencial. */
  respaldoPendiente: ArchivoRespaldo | null;
  respaldoDeRecuperacion: ArchivoRespaldo | null;
  prepararRespaldo: (archivo: ArchivoRespaldo) => Promise<string>;
  descartarRespaldo: () => void;
}

const Contexto = createContext<Ctx | null>(null);

function dispositivoActual(): Dispositivo {
  const w = window.innerWidth;
  if (w < 640) return 'telefono';
  if (w < 1024) return 'tableta';
  return 'computador';
}

const ID_PESTANA = Math.random().toString(36).slice(2);

async function reservarCuenta(id: string): Promise<() => void> {
  if (!navigator.locks) throw new Error('Abre EVA en un navegador actualizado para guardar el trabajo con seguridad.');
  return new Promise((resolver, rechazar) => {
    void navigator.locks.request(`eva-cuenta:${id}`, { ifAvailable: true }, async (bloqueo) => {
      if (!bloqueo) {
        rechazar(new Error('Esta cuenta ya está abierta en otra pestaña de este navegador.'));
        return;
      }
      await new Promise<void>((liberar) => resolver(liberar));
    }).catch(rechazar);
  });
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoParticipante | null>(null);
  const [guardado, setGuardado] = useState<EstadoGuardado>({ tipo: 'sin_cambios' });
  const [otraPestana, setOtraPestana] = useState(false);
  const [respaldoDeRecuperacion, setRespaldoDeRecuperacion] = useState<ArchivoRespaldo | null>(null);
  const [respaldoPendiente, setRespaldoPendiente] = useState<ArchivoRespaldo | null>(null);
  // La clave de cifrado vive SOLO en memoria: no se escribe en ningún almacenamiento.
  const claveRef = useRef<CryptoKey | null>(null);
  const real = useRef<{
    id: string; revision: number; publica: ClavePublicaInvestigador; conflicto: boolean;
    liberar: () => void; envioIntentado?: string;
  } | null>(null);
  const [sincronizacion, setSincronizacion] = useState<Sesion['sincronizacion']>(null);
  const [cuenta, setCuenta] = useState<string>();
  const envioEnCurso = useRef<Promise<void> | null>(null);
  const estadoRef = useRef<EstadoParticipante | null>(null);
  const temporizador = useRef<number | null>(null);

  const [cola] = useState(
    () =>
      new ColaGuardado<EstadoParticipante>(async (e) => {
        const clave = claveRef.current;
        if (!clave) return;
        const acceso = real.current;
        if (!acceso) {
          await guardarEstado(e, clave, await obtenerClavePublica());
          return;
        }
        await guardarEstado(e, clave, acceso.publica, () => ({
          cuenta: acceso.id, revision: acceso.revision, envio: crypto.randomUUID(),
          sincronizado: false, envioIntentado: acceso.envioIntentado,
        }));
        setSincronizacion(acceso.conflicto ? 'conflicto' : 'pendiente');
      }),
  );

  const sincronizar = useCallback(async () => {
    if (envioEnCurso.current) return envioEnCurso.current;
    const acceso = real.current;
    const estadoActual = estadoRef.current;
    if (!acceso || !estadoActual || acceso.conflicto || !navigator.onLine) return;
    const enviar = async () => {
      try {
        const pendiente = await leerRegistroReal(acceso.id);
        if (!pendiente || pendiente.sincronizado) return;
        const modalidades = Object.values(estadoActual.misiones).flatMap((m) => m?.ayuda?.modalidades ?? []);
        const modalidad: ModalidadAyuda = modalidades.includes('pistas_y_guia_ia') ? 'pistas_y_guia_ia'
          : modalidades.includes('pistas_y_guia_programada') ? 'pistas_y_guia_programada' : 'pistas_programadas';
        if (acceso.envioIntentado && acceso.envioIntentado !== pendiente.envio) {
          const remota = await leerCopiaRemota(estadoActual.codigo);
          if (remota && remota.envio === acceso.envioIntentado) acceso.revision = remota.revision;
        }
        acceso.envioIntentado = pendiente.envio;
        await actualizarControlReal(acceso.id, (r) => ({ ...r, envioIntentado: pendiente.envio, revision: acceso.revision }));
        const revision = await enviarCopia({ ...pendiente, revision: acceso.revision }, VERSION_EVA, modalidad);
        if (revision === null) {
          acceso.conflicto = true;
          setSincronizacion('conflicto');
          return;
        }
        acceso.revision = revision;
        acceso.envioIntentado = undefined;
        await actualizarControlReal(acceso.id, (r) => ({
          ...r, revision, envioIntentado: undefined, sincronizado: r.envio === pendiente.envio,
        }));
        const actual = await leerRegistroReal(acceso.id);
        setSincronizacion(actual?.sincronizado ? 'sincronizada' : 'pendiente');
      } catch {
        setSincronizacion('pendiente');
      }
    };
    envioEnCurso.current = enviar().finally(() => { envioEnCurso.current = null; });
    return envioEnCurso.current;
  }, []);

  useEffect(() => {
    if (!cuenta) return;
    const alReconectar = () => void sincronizar();
    window.addEventListener('online', alReconectar);
    const intervalo = window.setInterval(alReconectar, 4000);
    return () => {
      window.removeEventListener('online', alReconectar);
      window.clearInterval(intervalo);
    };
  }, [cuenta, sincronizar]);

  const vaciar = useCallback(async () => {
    if (temporizador.current) {
      window.clearTimeout(temporizador.current);
      temporizador.current = null;
    }
    if (!cola.hayPendiente && !cola.ocupada) return;
    setGuardado({ tipo: 'guardando' });
    try {
      await cola.vaciar();
      setGuardado(
        cola.hayPendiente
          ? { tipo: 'pendiente' }
          : { tipo: 'guardado', hora: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) },
      );
    } catch (err) {
      setGuardado({ tipo: 'error', mensaje: err instanceof Error ? err.message : 'Error desconocido al guardar.' });
    }
  }, [cola]);

  const programarGuardado = useCallback(() => {
    setGuardado({ tipo: 'pendiente' });
    // Espera máxima fija: aunque la persona siga escribiendo, se guarda cada ≤ 400 ms.
    if (temporizador.current) return;
    temporizador.current = window.setTimeout(() => {
      temporizador.current = null;
      void vaciar();
    }, ESPERA_MAXIMA_MS);
  }, [vaciar]);

  const actualizar = useCallback(
    (cambio: (e: EstadoParticipante) => EstadoParticipante) => {
      const actual = estadoRef.current;
      if (!actual) return;
      const nuevo = cambio(actual);
      const ahora = new Date().toISOString();
      const sesiones = [...nuevo.sesiones];
      if (sesiones.length) sesiones[sesiones.length - 1] = { ...sesiones[sesiones.length - 1], ultimaActividad: ahora };
      const final = { ...nuevo, actualizado: ahora, sesiones };
      estadoRef.current = final;
      setEstado(final);
      cola.encolar(final);
      programarGuardado();
    },
    [cola, programarGuardado],
  );

  const registrarEvento = useCallback(
    (ev: Omit<EventoProceso, 't'>) => {
      actualizar((e) => ({ ...e, eventos: [...e.eventos, { ...ev, t: new Date().toISOString() }] }));
    },
    [actualizar],
  );

  const salir = useCallback(async () => {
    await vaciar();
    if (cola.hayPendiente) throw new Error('No pudimos guardar el último cambio en este equipo. Intenta de nuevo.');
    const acceso = real.current;
    if (acceso) {
      await sincronizar();
      // Si ya se estaba enviando una versión previa, intentar también el último guardado.
      if (!acceso.conflicto && (await leerRegistroReal(acceso.id))?.sincronizado === false && !acceso.envioIntentado) await sincronizar();
      await cerrarAcceso();
      acceso.liberar();
    }
    real.current = null;
    setCuenta(undefined);
    setSincronizacion(null);
    claveRef.current = null;
    estadoRef.current = null;
    setEstado(null);
    setOtraPestana(false);
    setGuardado({ tipo: 'sin_cambios' });
  }, [cola, sincronizar, vaciar]);

  const entrar = useCallback(
    async (credencial: string, codigo = '', recuperacion?: Recuperacion) => {
      setRespaldoDeRecuperacion(null);
      let clave: CryptoKey;
      let previo: EstadoParticipante | null = null;
      if (MODO === 'real') {
        if (!/^[A-Z]{2,5}-[0-9]{2,3}$/.test(codigo)) return 'credencial_invalida' as const;
        const publica = await obtenerClavePublica();
        const acceso = await accesoEstudiante(codigo, credencial);
        if (!acceso) return 'credencial_invalida' as const;
        let liberar: (() => void) | undefined;
        try {
          liberar = await reservarCuenta(acceso.id);
          const [local, remoto] = await Promise.all([leerRegistroReal(acceso.id), leerCopiaRemota(codigo)]);
          const conservarLocal = local && (!remoto || (!local.sincronizado && local.envio !== remoto.envio));
          const mismoEnvio = remoto && remoto.envio === local?.envioIntentado;
          let conflicto = Boolean(conservarLocal && !mismoEnvio && local.revision !== (remoto?.revision ?? 0));
          const sobre = conservarLocal ? local.paraEstudiante : remoto?.cifrado.estudiante;
          try {
            previo = sobre ? migrarEstado(await descifrarJSON<EstadoParticipante>(acceso.clave, sobre)) : null;
          } catch {
            if (!recuperacion) {
              throw new ErrorRecuperacion('La credencial actual no abre la copia anterior. Usa la recuperación que prepare tu docente.', !!local);
            }
          }
          if (recuperacion) {
            if (previo) throw new Error('Tu credencial ya abre el trabajo actual. Entra sin cargar un archivo de recuperación.');
            previo = await abrirRecuperacion(recuperacion, acceso.id, codigo, remoto?.envio ?? null);
            if (conservarLocal && local.actualizado > previo.actualizado) {
              throw new ErrorRecuperacion('Este equipo tiene una copia local más reciente. Descárgala y pide al docente que la use para la recuperación.', true);
            }
            conflicto = false;
          }
          if (previo && (previo.codigo !== codigo || previo.modo !== 'real')) throw new Error('La copia cifrada no corresponde a esta cuenta.');
          clave = acceso.clave;
          real.current = { id: acceso.id, revision: conflicto ? local!.revision : remoto?.revision ?? 0, publica, conflicto, liberar };
          setCuenta(acceso.id);
          setSincronizacion(conflicto ? 'conflicto' : 'pendiente');
        } catch (e) {
          if (e instanceof ErrorRecuperacion && e.tieneCopiaLocal) {
            setRespaldoDeRecuperacion(await crearRespaldo(codigo, acceso.id).catch(() => null));
          }
          liberar?.();
          await cerrarAcceso();
          throw e;
        }
      } else {
        const registro = await verificarCredencial(credencial, await obtenerRegistros());
        if (!registro) return 'credencial_invalida' as const;
        codigo = registro.codigo;
        clave = await derivarClaveAES(normalizarCredencial(credencial), registro.salDatos, registro.iteraciones);
        if (await leerRegistro(codigo)) {
          const leido = await leerEstado(codigo, clave);
          previo = leido ? migrarEstado(leido) : null;
        }
      }
      const base = previo ?? estadoInicial(codigo, MODO, VERSION_EVA);
      const ahora = new Date().toISOString();
      const conSesion: EstadoParticipante = {
        ...base,
        versionEva: VERSION_EVA,
        actualizado: ahora,
        sesiones: [...base.sesiones, { inicio: ahora, ultimaActividad: ahora, dispositivo: dispositivoActual(), versionEva: VERSION_EVA }],
      };
      claveRef.current = clave;
      estadoRef.current = conSesion;
      setEstado(conSesion);
      cola.encolar(conSesion);
      await vaciar();
      void solicitarPersistencia();
      return 'ok' as const;
    },
    [cola, vaciar],
  );

  /** Abre un respaldo del propio estudiante (para continuar en otro computador). */
  const leerRespaldoPropio = useCallback(async (archivo: ArchivoRespaldo): Promise<ResultadoImportacion> => {
    const actual = estadoRef.current;
    const clave = claveRef.current;
    if (!actual || !clave) return { tipo: 'error', mensaje: 'No hay una sesión abierta.' };
    if (archivo.formato !== 'EVA-respaldo-v1') return { tipo: 'error', mensaje: 'El archivo no es un respaldo de la plataforma.' };
    if (archivo.modo !== actual.modo || archivo.codigo !== actual.codigo) return { tipo: 'error', mensaje: 'Este respaldo pertenece a otro participante.' };
    if (!archivo.sobreEstudiante) {
      return { tipo: 'error', mensaje: 'Este respaldo es de una versión anterior y solo lo puede abrir el investigador.' };
    }
    try {
      const e = migrarEstado(await descifrarJSON<EstadoParticipante>(clave, archivo.sobreEstudiante));
      if (e.codigo !== actual.codigo) return { tipo: 'error', mensaje: 'Este respaldo pertenece a otro participante.' };
      return { tipo: 'listo', estado: e, masReciente: e.actualizado > actual.actualizado };
    } catch {
      return { tipo: 'error', mensaje: 'No se pudo abrir el respaldo con tu credencial.' };
    }
  }, []);

  const reemplazarEstado = useCallback(
    async (e: EstadoParticipante) => {
      const actual = estadoRef.current;
      if (!actual) return;
      const ahora = new Date().toISOString();
      const final: EstadoParticipante = {
        ...e,
        versionEva: VERSION_EVA,
        actualizado: ahora,
        sesiones: [...e.sesiones, actual.sesiones[actual.sesiones.length - 1]].filter(Boolean),
        eventos: [...e.eventos, { t: ahora, modulo: 'sistema', paso: 'respaldo', tipo: 'entrada', detalle: { accion: 'restaurado_desde_respaldo', respaldoDel: e.actualizado } }],
      };
      estadoRef.current = final;
      setEstado(final);
      cola.encolar(final);
      await vaciar();
    },
    [cola, vaciar],
  );

  const usarCopiaServidor = useCallback(async () => {
    const acceso = real.current;
    const actual = estadoRef.current;
    const clave = claveRef.current;
    if (!acceso?.conflicto || !actual || !clave) return;
    const copia = await leerCopiaRemota(actual.codigo);
    if (!copia) throw new Error('El servidor no tiene una copia disponible.');
    const estado = migrarEstado(await descifrarJSON<EstadoParticipante>(clave, copia.cifrado.estudiante));
    if (estado.codigo !== actual.codigo || estado.modo !== 'real') throw new Error('La copia no corresponde a esta cuenta.');
    acceso.revision = copia.revision;
    acceso.conflicto = false;
    acceso.envioIntentado = undefined;
    await reemplazarEstado(estado);
  }, [reemplazarEstado]);

  const claveBorrador = useCallback(() => claveRef.current, []);

  /** Registra en este navegador al participante del respaldo (sin su credencial). */
  const prepararRespaldo = useCallback(async (archivo: ArchivoRespaldo) => {
    if (archivo?.formato !== 'EVA-respaldo-v1' || !archivo.registro) {
      throw new Error('Este archivo no sirve para continuar en otro computador (es de una versión anterior o no es un respaldo).');
    }
    const r = await importarRegistroDemo(archivo.registro);
    if (r === 'conflicto') {
      throw new Error(`En este navegador ya existe otro participante con el código ${archivo.codigo}. Usa otro navegador o pide ayuda al docente.`);
    }
    setRespaldoPendiente(archivo);
    return archivo.codigo;
  }, []);

  // Guardar al ocultar la pestaña, al cambiar de página o al cerrar.
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') void vaciar();
    };
    const alSalir = () => void vaciar();
    const antesDeSalir = (ev: BeforeUnloadEvent) => {
      if (cola.hayPendiente || cola.ocupada) {
        void vaciar();
        ev.preventDefault();
      }
    };
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', alSalir);
    window.addEventListener('beforeunload', antesDeSalir);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', alSalir);
      window.removeEventListener('beforeunload', antesDeSalir);
    };
  }, [cola, vaciar]);

  // Detectar la misma sesión abierta en otra pestaña del mismo navegador.
  const codigo = estado?.codigo;
  useEffect(() => {
    if (!codigo || typeof BroadcastChannel === 'undefined') return;
    const canal = new BroadcastChannel('eva-sesiones');
    canal.onmessage = (m: MessageEvent<{ t: string; codigo: string; id: string }>) => {
      if (m.data.codigo !== codigo || m.data.id === ID_PESTANA) return;
      setOtraPestana(true);
      if (m.data.t === 'entra') canal.postMessage({ t: 'aqui', codigo, id: ID_PESTANA });
    };
    canal.postMessage({ t: 'entra', codigo, id: ID_PESTANA });
    return () => canal.close();
  }, [codigo]);

  const valor = useMemo<Ctx>(
    () => ({
      entrar,
      respaldoPendiente,
      respaldoDeRecuperacion,
      prepararRespaldo,
      descartarRespaldo: () => setRespaldoPendiente(null),
      sesion: estado
        ? { estado, cuenta, sincronizacion, claveBorrador, usarCopiaServidor, guardado, otraPestana, actualizar, registrarEvento, guardarAhora: vaciar, salir, leerRespaldoPropio, reemplazarEstado }
        : null,
    }),
    [entrar, respaldoPendiente, respaldoDeRecuperacion, prepararRespaldo, estado, cuenta, sincronizacion, claveBorrador, usarCopiaServidor, guardado, otraPestana, actualizar, registrarEvento, vaciar, salir, leerRespaldoPropio, reemplazarEstado],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesionGlobal(): Ctx {
  const c = useContext(Contexto);
  if (!c) throw new Error('Falta ProveedorSesion');
  return c;
}

/** Sesión activa (los componentes que la usan están protegidos por la ruta). */
export function useSesion(): Sesion {
  const { sesion } = useSesionGlobal();
  if (!sesion) throw new Error('No hay sesión activa');
  return sesion;
}
