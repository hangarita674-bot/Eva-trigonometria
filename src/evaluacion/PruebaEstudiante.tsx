/**
 * Pretest A / postest B para el estudiante.
 * Condiciones: sin videos, sin GeoGebra, sin pistas, sin asistente, sin
 * resultados visibles y sin calificación automática. Se registra la duración
 * efectiva (tiempo con la página visible) y se guarda cada problema con
 * control de versión.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Aviso, CampoTexto } from '../componentes/basicos';
import { ColaGuardado } from '../datos/cola';
import { cifrarJSON, descifrarJSON } from '../seguridad/cripto';
import { LienzoDibujo } from '../componentes/LienzoDibujo';
import { useSesion } from '../estudiante/SesionContext';
import { fijarParticipanteDemo, servicioPruebas } from '../servicio';
import {
  CAMPOS_PROBLEMA,
  DURACION_PRUEBA_MIN,
  ErrorServicio,
  MENSAJE_ERROR,
  type Campos,
  type IdPrueba,
  type InfoPrueba,
  type PruebaAbierta,
  type RespuestaProblema,
} from '../servicio/tipos';

type EstadoEnvio = 'guardado' | 'guardando' | 'pendiente' | 'error';
const CLAVE_LOCAL = (intento: string) => `eva-prueba-pendiente-${intento}`;

function formatoTiempo(s: number) {
  const m = Math.floor(s / 60);
  return `${m} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
}

export function RutaPrueba() {
  const { id } = useParams();
  const sesion = useSesion();
  fijarParticipanteDemo(sesion.estado.codigo);
  if (id !== 'A' && id !== 'B') return <Aviso tipo="error">Esta prueba no existe.</Aviso>;
  return <Prueba key={id} id={id} />;
}

function Prueba({ id }: { id: IdPrueba }) {
  const [info, setInfo] = useState<InfoPrueba | null>(null);
  const [abierta, setAbierta] = useState<PruebaAbierta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [entregada, setEntregada] = useState<number | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  useEffect(() => {
    servicioPruebas()
      .then((s) => s.listarPruebas())
      .then((l) => setInfo(l.find((p) => p.id === id) ?? null))
      .catch((e) => setError(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e)));
  }, [id]);

  useEffect(() => {
    if (!abierta || abierta.ficticia) return;
    let vigente = true;
    const consultar = async () => {
      try {
        const pruebas = await (await servicioPruebas()).listarPruebas();
        const actual = pruebas.find((p) => p.id === id);
        if (vigente && actual?.estado !== 'habilitada') {
          setAbierta(null);
          setInfo(actual ?? null);
          setError(MENSAJE_ERROR[actual ? 'prueba_no_habilitada' : 'acceso_denegado']);
        }
      } catch (e) {
        if (vigente && e instanceof ErrorServicio && e.codigo === 'acceso_denegado') {
          setAbierta(null);
          setInfo(null);
          setError(MENSAJE_ERROR.acceso_denegado);
        }
      }
    };
    const alVolver = () => { if (!document.hidden) void consultar(); };
    const periodo = window.setInterval(alVolver, 15_000);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alVolver);
    return () => {
      vigente = false;
      window.clearInterval(periodo);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alVolver);
    };
  }, [abierta, id]);

  const comenzar = async () => {
    setError(null);
    setAbriendo(true);
    try {
      const s = await servicioPruebas();
      setAbierta(await s.abrirPrueba(id, navigator.userAgent.slice(0, 120)));
    } catch (e) {
      setError(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
    } finally {
      setAbriendo(false);
    }
  };

  if (entregada !== null) {
    return (
      <main className="estrecho" id="contenido">
        <div className="tarjeta">
          <h1>Entregaste la prueba</h1>
          <p>Tus respuestas quedaron registradas. Tiempo de trabajo: {formatoTiempo(entregada)}.</p>
          <p className="texto-suave">El docente revisará tu trabajo con la rúbrica. No hay calificación automática.</p>
          <Link className="boton" to="/estudiante">
            Volver a mis misiones
          </Link>
        </div>
      </main>
    );
  }
  if (abierta) return <PruebaEnCurso abierta={abierta} onEntregada={setEntregada} />;

  return (
    <main className="estrecho" id="contenido">
      <div className="tarjeta" data-zona="prueba">
        <h1>{info?.nombre ?? `Prueba ${id}`}</h1>
        {error && <Aviso tipo="revisar">{error}</Aviso>}
        {info && info.estado !== 'habilitada' && !error && (
          <Aviso tipo="info">
            {info.estado === 'cerrada'
              ? 'La prueba todavía no está habilitada. El docente la habilita al comenzar la sesión.'
              : 'La prueba ya finalizó.'}
          </Aviso>
        )}
        <h2>Condiciones</h2>
        <ul>
          <li>Trabajo individual. Tiempo previsto: {info?.duracionMin ?? DURACION_PRUEBA_MIN} minutos.</li>
          <li>Puedes usar calculadora científica básica.</li>
          <li>No hay videos, GeoGebra, pistas ni asistente durante la prueba.</li>
          <li>Para cada problema escribe los datos, un croquis, el procedimiento y por qué, los cálculos, el resultado con unidades y cómo lo comprobaste.</li>
          <li>Lo que escribes se guarda solo. Si se corta la conexión, queda en este equipo hasta que vuelva.</li>
          <li>Cuando termines, pulsa «Entregar la prueba». Después ya no se puede modificar.</li>
        </ul>
        {info?.instrucciones && <p>{info.instrucciones}</p>}
        <div className="acciones">
          <button type="button" className="boton" disabled={abriendo || info?.estado !== 'habilitada'} onClick={comenzar}>
            Comenzar la prueba
          </button>
          <Link className="boton secundario" to="/estudiante">
            Volver
          </Link>
        </div>
      </div>
    </main>
  );
}

function PruebaEnCurso({ abierta, onEntregada }: { abierta: PruebaAbierta; onEntregada: (s: number) => void }) {
  const { claveBorrador } = useSesion();
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaProblema>>(() => ({
    ...Object.fromEntries(abierta.problemas.map((p) => [p.numero, { numero: p.numero, campos: {}, croquis: null, version: 0 }])),
    ...Object.fromEntries(abierta.respuestas.map((r) => [r.numero, r])),
  }));
  const [actual, setActual] = useState(abierta.problemas[0]?.numero ?? 1);
  const [envio, setEnvio] = useState<EstadoEnvio>('guardado');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [segundos, setSegundos] = useState(abierta.segundosActivos);
  const [confirmar, setConfirmar] = useState(false);
  const [entregando, setEntregando] = useState(false);
  const [cargandoBorrador, setCargandoBorrador] = useState(true);
  const pendientes = useRef(new Set<number>());
  const temporizador = useRef<number | null>(null);
  const curso = useRef<Promise<void> | null>(null);
  const segRef = useRef(segundos);
  segRef.current = segundos;
  const resRef = useRef(respuestas);

  const [respaldo] = useState(() => new ColaGuardado<RespuestaProblema[]>(async (datos) => {
    const nombre = CLAVE_LOCAL(abierta.intentoId);
    if (!datos.length) {
      localStorage.removeItem(nombre);
      return;
    }
    const clave = claveBorrador();
    if (!abierta.ficticia && !clave) throw new Error('Se cerró la sesión.');
    const contenido = abierta.ficticia ? datos : await cifrarJSON(clave!, datos);
    localStorage.setItem(nombre, JSON.stringify(contenido));
  }));

  const guardarLocal = useCallback(async () => {
    respaldo.encolar([...pendientes.current].map((n) => resRef.current[n]));
    try {
      await respaldo.vaciar();
      return true;
    } catch {
      setMensaje('No se pudo guardar el borrador en este equipo. Mantén esta pestaña abierta y vuelve a intentar el envío.');
      return false;
    }
  }, [respaldo]);

  // Duración efectiva: solo cuenta con la página visible.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') setSegundos((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const enviar = useCallback(() => {
    if (curso.current) return curso.current;
    if (!pendientes.current.size) return Promise.resolve();
    const procesar = async () => {
      setEnvio('guardando');
      const s = await servicioPruebas();
      while (pendientes.current.size) {
        const n = pendientes.current.values().next().value!;
        const r = resRef.current[n];
        try {
          const version = await s.guardarRespuesta(abierta.intentoId, r, segRef.current);
          const cambioDuranteEnvio = resRef.current[n] !== r;
          if (!cambioDuranteEnvio) pendientes.current.delete(n);
          resRef.current = { ...resRef.current, [n]: { ...resRef.current[n], version } };
          setRespuestas(resRef.current);
          await guardarLocal();
        } catch (e) {
          const err = e instanceof ErrorServicio ? e : new ErrorServicio('desconocido');
          const copiaLocal = await guardarLocal();
          setEnvio(err.codigo === 'sin_conexion' && copiaLocal ? 'pendiente' : 'error');
          if (err.codigo !== 'sin_conexion' && copiaLocal) setMensaje(MENSAJE_ERROR[err.codigo]);
          return;
        }
      }
      setEnvio('guardado');
      setMensaje(null);
    };
    curso.current = procesar().finally(() => { curso.current = null; });
    return curso.current;
  }, [abierta.intentoId, guardarLocal]);

  useEffect(() => {
    let vigente = true;
    async function leerBorrador() {
      try {
        const bruto = localStorage.getItem(CLAVE_LOCAL(abierta.intentoId));
        if (!bruto) return;
        const valor = JSON.parse(bruto);
        const clave = claveBorrador();
        const local = abierta.ficticia ? Object.values(valor) as RespuestaProblema[]
          : await descifrarJSON<RespuestaProblema[]>(clave!, valor);
        if (!vigente) return;
        for (const r of local) {
          const remota = resRef.current[r.numero];
          if (!remota) continue;
          // Los borradores de 0.4 en modo demo incluían respuestas sin editar.
          if (r.version <= remota.version && r.croquis === remota.croquis &&
              CAMPOS_PROBLEMA.every(({ id }) => r.campos[id] === remota.campos[id])) continue;
          pendientes.current.add(r.numero);
          resRef.current = { ...resRef.current, [r.numero]: r };
        }
        setRespuestas(resRef.current);
        if (pendientes.current.size) void enviar();
      } catch {
        if (vigente) setMensaje('No se pudo abrir el borrador local de esta prueba.');
      } finally {
        if (vigente) setCargandoBorrador(false);
      }
    }
    void leerBorrador();
    return () => { vigente = false; };
  }, [abierta, claveBorrador, enviar]);

  useEffect(() => {
    const al = () => void enviar();
    const alOcultar = () => { if (document.visibilityState === 'hidden') al(); };
    const antesDeSalir = (e: BeforeUnloadEvent) => {
      if (respaldo.hayPendiente || respaldo.ocupada) e.preventDefault();
    };
    window.addEventListener('online', al);
    window.addEventListener('beforeunload', antesDeSalir);
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      if (temporizador.current) window.clearTimeout(temporizador.current);
      window.removeEventListener('online', al);
      window.removeEventListener('beforeunload', antesDeSalir);
      document.removeEventListener('visibilitychange', alOcultar);
    };
  }, [enviar, respaldo]);

  const cambiar = (n: number, cambio: Partial<RespuestaProblema>) => {
    resRef.current = { ...resRef.current, [n]: { ...resRef.current[n], ...cambio } };
    setRespuestas(resRef.current);
    pendientes.current.add(n);
    setEnvio('pendiente');
    void guardarLocal();
    if (temporizador.current) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => void enviar(), 1200);
  };

  const entregar = async () => {
    setEntregando(true);
    try {
      await enviar();
      if (pendientes.current.size) {
        setMensaje('Todavía hay respuestas sin enviar. Revisa el aviso de guardado antes de entregar.');
        return;
      }
      await (await servicioPruebas()).entregar(abierta.intentoId, segRef.current);
      onEntregada(segRef.current);
    } catch (e) {
      setMensaje(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : 'No se pudo entregar la prueba.');
    } finally {
      setEntregando(false);
    }
  };

  if (cargandoBorrador) return <Aviso tipo="info">Cargando las respuestas de la prueba…</Aviso>;

  const limite = abierta.prueba.duracionMin * 60;
  const p = abierta.problemas.find((x) => x.numero === actual)!;
  const r = respuestas[actual];
  const completo = (x: RespuestaProblema) => CAMPOS_PROBLEMA.filter((c) => (x.campos[c.id] ?? '').trim()).length;

  return (
    <main id="contenido" data-zona="prueba">
      <div className="tarjeta" style={{ position: 'sticky', top: 0, zIndex: 5 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <strong>{abierta.prueba.nombre}</strong>
          <span role="timer" aria-live="off">
            Tiempo de trabajo: {formatoTiempo(segundos)} de {abierta.prueba.duracionMin} min
          </span>
          <span role="status" data-envio={envio}>
            {envio === 'guardado' && (abierta.ficticia ? '● Guardado (demostración, en este navegador)' : '● Guardado en el servidor')}
            {envio === 'guardando' && '… Guardando'}
            {envio === 'pendiente' && '○ Pendiente de envío (guardado en este equipo)'}
            {envio === 'error' && '✕ No se pudo guardar'}
          </span>
        </div>
        {segundos >= limite && <Aviso tipo="revisar">Se cumplió el tiempo previsto. Termina tu respuesta y entrega la prueba.</Aviso>}
        {abierta.ficticia && (
          <Aviso tipo="demo">Modo demostración: los problemas son ejemplos ficticios, no las pruebas A y B del estudio.</Aviso>
        )}
        {mensaje && <Aviso tipo="error">{mensaje}</Aviso>}
        <nav aria-label="Problemas de la prueba" className="acciones">
          {abierta.problemas.map((x) => (
            <button
              key={x.numero}
              type="button"
              className={`boton pequeno ${x.numero === actual ? '' : 'secundario'}`}
              aria-current={x.numero === actual ? 'step' : undefined}
              onClick={() => setActual(x.numero)}
            >
              Problema {x.numero} · {completo(respuestas[x.numero])}/6
            </button>
          ))}
        </nav>
      </div>

      <section className="tarjeta" aria-labelledby="titulo-problema">
        <h2 id="titulo-problema">
          Problema {p.numero}. {p.titulo}
        </h2>
        <p style={{ fontSize: '1.1rem' }}>{p.enunciado}</p>
        <fieldset disabled={entregando} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {CAMPOS_PROBLEMA.map((c) => (
          <div key={c.id}>
            <CampoTexto
              etiqueta={c.etiqueta}
              ayuda={c.ayuda}
              valor={r.campos[c.id] ?? ''}
              filas={c.id === 'calculos' ? 6 : 3}
              onCambio={(v) => cambiar(actual, { campos: { ...r.campos, [c.id]: v } as Campos })}
            />
            {c.id === 'representacion' && (
              <LienzoDibujo key={`croquis-${actual}`} etiqueta={`Croquis del problema ${actual}`} inicial={r.croquis} onGuardar={(png) => cambiar(actual, { croquis: png })} />
            )}
          </div>
        ))}
        </fieldset>
        <div className="acciones">
          {actual > 1 && (
            <button type="button" className="boton secundario" onClick={() => setActual(actual - 1)}>
              ← Problema {actual - 1}
            </button>
          )}
          {actual < abierta.problemas.length && (
            <button type="button" className="boton" onClick={() => setActual(actual + 1)}>
              Problema {actual + 1} →
            </button>
          )}
        </div>
      </section>

      <section className="tarjeta">
        {!confirmar ? (
          <button type="button" className="boton" onClick={() => setConfirmar(true)}>
            Entregar la prueba
          </button>
        ) : (
          <>
            <p>
              <strong>¿Entregar ahora?</strong> Después no podrás modificar tus respuestas.{' '}
              {abierta.problemas.filter((x) => completo(respuestas[x.numero]) < 6).length > 0 &&
                'Algunos problemas tienen campos vacíos.'}
            </p>
            <div className="acciones">
              <button type="button" className="boton" disabled={entregando} onClick={entregar}>
                Sí, entregar la prueba
              </button>
              <button type="button" className="boton secundario" disabled={entregando} onClick={() => setConfirmar(false)}>
                Seguir trabajando
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
