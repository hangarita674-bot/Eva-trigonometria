/**
 * Evaluación docente de las pruebas A y B:
 *  - habilitar / cerrar / finalizar cada prueba (con motivo e historial);
 *  - abrir cada intento, leer las seis partes y el croquis por problema;
 *  - calificar manualmente las cuatro dimensiones (0–3) con observaciones,
 *    confirmar y conservar el historial de cambios;
 *  - exportar resultados y ver una comparación descriptiva A→B
 *    (sin atribuir causalidad).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Aviso } from '../componentes/basicos';
import { servicioPruebas } from '../servicio';
import {
  CAMPOS_PROBLEMA,
  DIMENSIONES,
  ErrorServicio,
  MENSAJE_ERROR,
  type Calificacion,
  type CambioCalificacion,
  type CambioEstado,
  type Dimension,
  type EstadoPrueba,
  type IdPrueba,
  type InfoPrueba,
  type IntentoDocente,
  type ProblemaPrueba,
  type RespuestaProblema,
} from '../servicio/tipos';
import { compararPrePost, descargarTexto, filasExportacion, totalIntento, type ResumenComparacion } from './resultados';

const ESTADOS: Record<EstadoPrueba, string> = { cerrada: 'Cerrada', habilitada: 'Habilitada', finalizada: 'Finalizada' };
const fecha = (s: string | null) => (s ? new Date(s).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export function useDatosEvaluacion() {
  const [pruebas, setPruebas] = useState<InfoPrueba[]>([]);
  const [intentos, setIntentos] = useState<IntentoDocente[]>([]);
  const [calif, setCalif] = useState<Calificacion[]>([]);
  const [historial, setHistorial] = useState<CambioEstado[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tipo, setTipo] = useState<'demo' | 'supabase'>('demo');
  const recargar = useCallback(async () => {
    try {
      const s = await servicioPruebas();
      setTipo(s.tipo);
      const [p, i, c, h] = await Promise.all([s.listarPruebas(), s.listarIntentos(), s.calificaciones(), s.historialEstados()]);
      setPruebas(p);
      setIntentos(i);
      setCalif(c);
      setHistorial(h);
      setError(null);
    } catch (e) {
      setError(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
    }
  }, []);
  useEffect(() => {
    void recargar();
  }, [recargar]);
  return { pruebas, intentos, calif, historial, error, tipo, recargar };
}

export function ControlPruebas({ datos }: { datos: ReturnType<typeof useDatosEvaluacion> }) {
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const cambiar = async (id: IdPrueba, estado: EstadoPrueba) => {
    setMsg(null);
    try {
      await (await servicioPruebas()).cambiarEstado(id, estado, motivo.trim());
      setMotivo('');
      await datos.recargar();
      setMsg(`Prueba ${id}: ${ESTADOS[estado].toLowerCase()}.`);
    } catch (e) {
      setMsg(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
    }
  };
  return (
    <section className="tarjeta" aria-labelledby="ctrl-pruebas">
      <h2 id="ctrl-pruebas">Habilitar o cerrar las pruebas</h2>
      {datos.tipo === 'demo' && (
        <Aviso tipo="demo">
          Demostración: las pruebas usan problemas ficticios guardados en este navegador. Los enunciados de A y B solo existirán en el
          servidor protegido.
        </Aviso>
      )}
      <div className="campo">
        <label htmlFor="motivo-cambio">Motivo o nota del cambio (queda en el historial)</label>
        <input id="motivo-cambio" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: inicio de la sesión del pretest" />
      </div>
      <div className="desplazable">
        <table className="datos">
          <thead>
            <tr>
              <th>Prueba</th>
              <th>Estado</th>
              <th>Intentos</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {datos.pruebas.map((p) => (
              <tr key={p.id}>
                <td>{p.nombre}</td>
                <td>
                  <span className={`insignia ${p.estado === 'habilitada' ? 'ok' : 'gris'}`} data-estado-prueba={p.id}>
                    {ESTADOS[p.estado]}
                  </span>
                </td>
                <td>
                  {datos.intentos.filter((i) => i.pruebaId === p.id && i.estado === 'entregado').length} entregados ·{' '}
                  {datos.intentos.filter((i) => i.pruebaId === p.id && i.estado === 'en_curso').length} en curso
                </td>
                <td className="acciones">
                  {p.estado !== 'habilitada' && (
                    <button type="button" className="boton pequeno" onClick={() => cambiar(p.id, 'habilitada')}>
                      Habilitar {p.id}
                    </button>
                  )}
                  {p.estado === 'habilitada' && (
                    <button type="button" className="boton pequeno secundario" onClick={() => cambiar(p.id, 'cerrada')}>
                      Cerrar {p.id}
                    </button>
                  )}
                  {p.estado !== 'finalizada' && (
                    <button type="button" className="boton pequeno secundario" onClick={() => cambiar(p.id, 'finalizada')}>
                      Marcar {p.id} como finalizada
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {msg && <p role="status">{msg}</p>}
      {datos.historial.length > 0 && (
        <details>
          <summary>Historial de cambios de estado ({datos.historial.length})</summary>
          <ul>
            {datos.historial.map((h, k) => (
              <li key={k}>
                {fecha(h.cambiadoEn)} · Prueba {h.pruebaId}: {h.estadoAnterior ? ESTADOS[h.estadoAnterior] : '—'} → {ESTADOS[h.estadoNuevo]}
                {h.motivo && ` · ${h.motivo}`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

export function Evaluacion({ datos }: { datos: ReturnType<typeof useDatosEvaluacion> }) {
  const [filtro, setFiltro] = useState<'todas' | IdPrueba>('todas');
  const [buscar, setBuscar] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const lista = datos.intentos.filter(
    (i) => (filtro === 'todas' || i.pruebaId === filtro) && i.codigo.toLowerCase().includes(buscar.trim().toLowerCase()),
  );
  const comparacion = useMemo(() => compararPrePost(datos.intentos, datos.calif), [datos.intentos, datos.calif]);

  if (abierto) {
    return (
      <VistaIntento
        intentoId={abierto}
        onCerrar={async () => {
          setAbierto(null);
          await datos.recargar();
        }}
      />
    );
  }
  return (
    <>
      <ControlPruebas datos={datos} />
      <section className="tarjeta" aria-labelledby="lista-intentos">
        <h2 id="lista-intentos">Respuestas de las pruebas</h2>
        {datos.error && <Aviso tipo="error">{datos.error}</Aviso>}
        <div className="acciones">
          <div className="campo" style={{ margin: 0 }}>
            <label htmlFor="filtro-prueba">Prueba</label>
            <select id="filtro-prueba" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
              <option value="todas">A y B</option>
              <option value="A">A (inicial)</option>
              <option value="B">B (final)</option>
            </select>
          </div>
          <div className="campo" style={{ margin: 0 }}>
            <label htmlFor="buscar-codigo">Buscar código</label>
            <input id="buscar-codigo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          </div>
        </div>
        {lista.length === 0 ? (
          <p className="texto-suave">No hay respuestas registradas con este filtro.</p>
        ) : (
          <div className="desplazable">
            <table className="datos">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Prueba</th>
                  <th>Estado</th>
                  <th>Duración efectiva</th>
                  <th>Calificación</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lista.map((i) => {
                  const t = totalIntento(i.id, datos.calif);
                  return (
                    <tr key={i.id}>
                      <td className="mono">{i.codigo}</td>
                      <td>{i.pruebaId}</td>
                      <td>{i.estado === 'entregado' ? `Entregada ${fecha(i.entregadoEn)}` : i.estado === 'en_curso' ? 'En curso' : 'Anulada'}</td>
                      <td>{Math.round(i.segundosActivos / 60)} min</td>
                      <td>
                        {t.calificadas}/16 dimensiones · {t.confirmadas === 16 ? `${t.total}/48 confirmado` : 'sin confirmar'}
                      </td>
                      <td>
                        <button type="button" className="boton pequeno" onClick={() => setAbierto(i.id)}>
                          Abrir {i.codigo} · {i.pruebaId}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="acciones">
          <button
            type="button"
            className="boton secundario"
            disabled={!datos.intentos.length}
            onClick={() => descargarTexto(`eva-resultados-pruebas-${new Date().toISOString().slice(0, 10)}.csv`, filasExportacion(datos.intentos, datos.calif), 'text/csv')}
          >
            Exportar resultados (CSV)
          </button>
        </div>
      </section>
      <Comparacion c={comparacion} />
    </>
  );
}

function Comparacion({ c }: { c: ResumenComparacion }) {
  return (
    <section className="tarjeta" aria-labelledby="comparacion">
      <h2 id="comparacion">Comparación descriptiva A → B</h2>
      <p className="texto-suave">
        Solo incluye participantes con las dos pruebas calificadas y confirmadas. Describe cambios observados; sin grupo de comparación no
        permite atribuirlos a la plataforma.
      </p>
      {c.pares.length === 0 ? (
        <p>Todavía no hay pares completos.</p>
      ) : (
        <>
          <p>
            Pares completos: <strong>{c.pares.length}</strong> · Media A {c.mediaA.toFixed(1)} · Media B {c.mediaB.toFixed(1)} · Cambio
            medio {c.mediaDelta >= 0 ? '+' : ''}
            {c.mediaDelta.toFixed(1)} · Mediana del cambio {c.medianaDelta.toFixed(1)} · Rango del cambio {c.minDelta} a {c.maxDelta}
          </p>
          <div className="desplazable">
            <table className="datos">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>A (0–48)</th>
                  <th>B (0–48)</th>
                  <th>Cambio</th>
                  {DIMENSIONES.map((d) => (
                    <th key={d.id}>Δ {d.nombre}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.pares.map((p) => (
                  <tr key={p.codigo}>
                    <td className="mono">{p.codigo}</td>
                    <td>{p.a}</td>
                    <td>{p.b}</td>
                    <td>{p.b - p.a >= 0 ? '+' : ''}{p.b - p.a}</td>
                    {DIMENSIONES.map((d) => (
                      <td key={d.id}>{p.porDimension[d.id] >= 0 ? '+' : ''}{p.porDimension[d.id]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function VistaIntento({ intentoId, onCerrar }: { intentoId: string; onCerrar: () => void }) {
  const [datos, setDatos] = useState<{ intento: IntentoDocente; problemas: ProblemaPrueba[]; respuestas: RespuestaProblema[]; referencias: Record<number, string> } | null>(null);
  const [calif, setCalif] = useState<Calificacion[]>([]);
  const [hist, setHist] = useState<CambioCalificacion[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const cargar = useCallback(async () => {
    const s = await servicioPruebas();
    setDatos(await s.leerIntento(intentoId));
    setCalif(await s.calificaciones(intentoId));
    setHist(await s.historialCalificaciones(intentoId));
  }, [intentoId]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  if (!datos) return <p>Cargando…</p>;
  const { intento } = datos;

  const guardar = async (numero: number, dimension: Dimension, puntaje: 0 | 1 | 2 | 3, observacion: string, confirmada: boolean) => {
    try {
      await (await servicioPruebas()).calificar({ intentoId, numero, dimension, puntaje, observacion, confirmada });
      await cargar();
      setMsg('Calificación guardada.');
    } catch (e) {
      setMsg(e instanceof ErrorServicio ? MENSAJE_ERROR[e.codigo] : String(e));
    }
  };
  const t = totalIntento(intentoId, calif);

  return (
    <section aria-labelledby="titulo-intento">
      <div className="tarjeta">
        <button type="button" className="boton secundario pequeno" onClick={onCerrar}>
          ← Volver a la lista
        </button>
        <h2 id="titulo-intento">
          {intento.codigo} · Prueba {intento.pruebaId}
        </h2>
        <p>
          Estado: {intento.estado} · Inicio {fecha(intento.iniciadoEn)} · Entrega {fecha(intento.entregadoEn)} · Duración efectiva{' '}
          {Math.round(intento.segundosActivos / 60)} min · Dispositivo: {intento.dispositivo || '—'}
        </p>
        <p>
          <strong>
            Total: {t.total}/48
          </strong>{' '}
          ({t.calificadas}/16 dimensiones calificadas, {t.confirmadas} confirmadas). La plataforma no califica: los puntajes los asigna y
          confirma el docente.
        </p>
        {msg && <p role="status">{msg}</p>}
      </div>
      {datos.problemas.map((p) => {
        const r = datos.respuestas.find((x) => x.numero === p.numero);
        return (
          <article key={p.numero} className="tarjeta" aria-labelledby={`p-${p.numero}`}>
            <h3 id={`p-${p.numero}`}>
              Problema {p.numero}. {p.titulo}
            </h3>
            <p className="texto-suave">{p.enunciado}</p>
            <div className="rejilla">
              <div>
                {CAMPOS_PROBLEMA.map((c) => (
                  <div key={c.id} className="respuesta-docente">
                    <strong>{c.etiqueta}</strong>
                    <p style={{ whiteSpace: 'pre-wrap' }}>{r?.campos[c.id]?.trim() || <em className="texto-suave">Sin respuesta</em>}</p>
                  </div>
                ))}
                {r?.croquis && <img src={r.croquis} alt={`Croquis del problema ${p.numero}`} style={{ maxWidth: '100%', border: '1px solid var(--borde)' }} />}
                <details>
                  <summary>Solucionario de referencia (solo docente)</summary>
                  <p>{datos.referencias[p.numero] ?? 'No cargado en el servidor.'}</p>
                  <p className="texto-suave">Se aceptan soluciones equivalentes y redondeos razonables. No asignar el nivel solo por el resultado numérico.</p>
                </details>
              </div>
              <div>
                {DIMENSIONES.map((d) => (
                  <FilaRubrica
                    key={d.id}
                    numero={p.numero}
                    dimension={d.id}
                    actual={calif.find((c) => c.numero === p.numero && c.dimension === d.id)}
                    onGuardar={guardar}
                  />
                ))}
              </div>
            </div>
          </article>
        );
      })}
      <details className="tarjeta">
        <summary>Historial de modificaciones de la calificación ({hist.length})</summary>
        <ul>
          {hist.map((h, k) => (
            <li key={k}>
              {fecha(h.cambiadoEn)} · P{h.numero} · {DIMENSIONES.find((d) => d.id === h.dimension)?.nombre}: {h.puntajeAnterior ?? '—'} → {h.puntajeNuevo}
              {h.confirmada ? ' (confirmada)' : ''} {h.observacion && `· ${h.observacion}`}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

function FilaRubrica({
  numero,
  dimension,
  actual,
  onGuardar,
}: {
  numero: number;
  dimension: Dimension;
  actual: Calificacion | undefined;
  onGuardar: (n: number, d: Dimension, p: 0 | 1 | 2 | 3, obs: string, conf: boolean) => Promise<void>;
}) {
  const d = DIMENSIONES.find((x) => x.id === dimension)!;
  const [puntaje, setPuntaje] = useState<0 | 1 | 2 | 3 | null>(actual?.puntaje ?? null);
  const [obs, setObs] = useState(actual?.observacion ?? '');
  useEffect(() => {
    setPuntaje(actual?.puntaje ?? null);
    setObs(actual?.observacion ?? '');
  }, [actual?.puntaje, actual?.observacion]);
  return (
    <fieldset className="rubrica" data-dimension={dimension}>
      <legend>
        P{numero} · {d.nombre} {actual?.confirmada && <span className="insignia ok">Confirmada</span>}
      </legend>
      {d.niveles.map((texto, nivel) => (
        <label key={nivel} className="opcion">
          <input type="radio" name={`r-${numero}-${dimension}`} checked={puntaje === nivel} onChange={() => setPuntaje(nivel as 0 | 1 | 2 | 3)} />
          <strong>{nivel}</strong> · {texto}
        </label>
      ))}
      <div className="campo">
        <label htmlFor={`obs-${numero}-${dimension}`}>Observación</label>
        <input id={`obs-${numero}-${dimension}`} value={obs} onChange={(e) => setObs(e.target.value)} />
      </div>
      <div className="acciones">
        <button type="button" className="boton pequeno secundario" disabled={puntaje === null} onClick={() => onGuardar(numero, dimension, puntaje!, obs, false)}>
          Guardar borrador
        </button>
        <button type="button" className="boton pequeno" disabled={puntaje === null} onClick={() => onGuardar(numero, dimension, puntaje!, obs, true)}>
          Confirmar puntaje
        </button>
      </div>
    </fieldset>
  );
}
