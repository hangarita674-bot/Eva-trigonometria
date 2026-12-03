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
import { LienzoDibujo } from '../componentes/LienzoDibujo';
import { useSesion } from '../estudiante/SesionContext';
import { fijarParticipanteDemo, servicioPruebas } from '../servicio';
import {
  CAMPOS_PROBLEMA,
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
  return <Prueba id={id} />;
}

function Prueba({ id }: { id: IdPrueba }) {
  const [info, setInfo] = useState<InfoPrueba | null>(null);
  const [abierta, setAbierta] = useState<PruebaAbierta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [entregada, setEntregada] = useState<number | null>(null);

  useEffect(() => {
    servicioPruebas()
      .then((s) => s.listarPruebas())
      .then((l) => setInfo(l.find((p) => p.id === id) ?? null))
      .catch((e) => setError(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e)));
  }, [id]);

  const comenzar = async () => {
    setError(null);
    try {
      const s = await servicioPruebas();
      setAbierta(await s.abrirPrueba(id, navigator.userAgent.slice(0, 120)));
    } catch (e) {
      setError(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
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
          <li>Trabajo individual. Tiempo previsto: {info?.duracionMin ?? 60} minutos.</li>
          <li>Puedes usar calculadora científica básica.</li>
          <li>No hay videos, GeoGebra, pistas ni asistente durante la prueba.</li>
          <li>Para cada problema escribe los datos, un croquis, el procedimiento y por qué, los cálculos, el resultado con unidades y cómo lo comprobaste.</li>
          <li>Lo que escribes se guarda solo. Si se corta la conexión, queda en este equipo hasta que vuelva.</li>
          <li>Cuando termines, pulsa «Entregar la prueba». Después ya no se puede modificar.</li>
        </ul>
        {info?.instrucciones && <p>{info.instrucciones}</p>}
        <div className="acciones">
          <button type="button" className="boton" disabled={info?.estado !== 'habilitada'} onClick={comenzar}>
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
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaProblema>>(() => {
    const base: Record<number, RespuestaProblema> = {};
    for (const p of abierta.problemas) base[p.numero] = { numero: p.numero, campos: {}, croquis: null, version: 0 };
    for (const r of abierta.respuestas) base[r.numero] = r;
    // Copia local pendiente de envío (si se cortó la conexión)
    try {
      const local = JSON.parse(localStorage.getItem(CLAVE_LOCAL(abierta.intentoId)) ?? 'null') as Record<number, RespuestaProblema> | null;
      if (local) for (const r of Object.values(local)) base[r.numero] = { ...r, version: base[r.numero]?.version ?? r.version };
    } catch {
      /* sin almacenamiento local */
    }
    return base;
  });
  const [actual, setActual] = useState(abierta.problemas[0]?.numero ?? 1);
  const [envio, setEnvio] = useState<EstadoEnvio>('guardado');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [segundos, setSegundos] = useState(abierta.segundosActivos);
  const [confirmar, setConfirmar] = useState(false);
  const pendientes = useRef(new Set<number>());
  const temporizador = useRef<number | null>(null);
  const segRef = useRef(segundos);
  segRef.current = segundos;
  const resRef = useRef(respuestas);
  resRef.current = respuestas;

  // Duración efectiva: solo cuenta con la página visible.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') setSegundos((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const enviar = useCallback(async () => {
    if (!pendientes.current.size) return;
    setEnvio('guardando');
    const s = await servicioPruebas();
    for (const n of [...pendientes.current]) {
      const r = resRef.current[n];
      try {
        const version = await s.guardarRespuesta(abierta.intentoId, r, segRef.current);
        pendientes.current.delete(n);
        setRespuestas((prev) => ({ ...prev, [n]: { ...prev[n], version } }));
        resRef.current = { ...resRef.current, [n]: { ...resRef.current[n], version } };
      } catch (e) {
        const err = e instanceof ErrorServicio ? e : new ErrorServicio('desconocido', String(e));
        if (err.codigo === 'sin_conexion') {
          setEnvio('pendiente');
        } else {
          setEnvio('error');
          setMensaje(MENSAJE_ERROR[err.codigo]);
        }
        return;
      }
    }
    try {
      localStorage.removeItem(CLAVE_LOCAL(abierta.intentoId));
    } catch {
      /* nada */
    }
    setEnvio('guardado');
  }, [abierta.intentoId]);

  // Reintento al volver la conexión y al ocultar la página
  useEffect(() => {
    const al = () => void enviar();
    window.addEventListener('online', al);
    document.addEventListener('visibilitychange', al);
    return () => {
      window.removeEventListener('online', al);
      document.removeEventListener('visibilitychange', al);
    };
  }, [enviar]);

  const cambiar = (n: number, cambio: Partial<RespuestaProblema>) => {
    setRespuestas((prev) => {
      const nuevo = { ...prev, [n]: { ...prev[n], ...cambio } };
      try {
        localStorage.setItem(CLAVE_LOCAL(abierta.intentoId), JSON.stringify(nuevo));
      } catch {
        /* sin almacenamiento local */
      }
      resRef.current = nuevo;
      return nuevo;
    });
    pendientes.current.add(n);
    setEnvio('pendiente');
    if (temporizador.current) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => void enviar(), 1200);
  };

  const entregar = async () => {
    await enviar();
    if (pendientes.current.size) {
      setMensaje('Todavía hay respuestas sin enviar. Revisa la conexión y vuelve a intentar.');
      return;
    }
    try {
      await (await servicioPruebas()).entregar(abierta.intentoId, segRef.current);
      onEntregada(segRef.current);
    } catch (e) {
      setMensaje(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
    }
  };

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
              <button type="button" className="boton" onClick={entregar}>
                Sí, entregar la prueba
              </button>
              <button type="button" className="boton secundario" onClick={() => setConfirmar(false)}>
                Seguir trabajando
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
