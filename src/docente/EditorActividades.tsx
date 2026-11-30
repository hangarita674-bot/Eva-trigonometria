import { useMemo, useState, type ReactNode } from 'react';
import { guardarBorrador, leerBorrador, useContenido } from '../contenido/ContenidoContext';
import {
  idYouTube,
  siguienteVersion,
  validarMision,
  type ArchivoActividades,
  type CambioActividad,
  type ConfigMision,
  type IdMision,
  type Pregunta,
} from '../contenido/tipos';
import { Aviso } from '../componentes/basicos';
import { descargarJSON } from '../datos/respaldo';
import { formatear } from '../matematica/numeros';
import { MATEMATICA, type Referencia } from '../misiones/matematica';

/**
 * Editor de actividades sin tocar el código.
 * Flujo: editar → registrar el cambio (versión + motivo) → vista previa en este
 * equipo → descargar actividades.json → reemplazarlo en el repositorio
 * (public/contenido/actividades.json). GitHub Pages publica la nueva versión.
 */

const clonar = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

const SECCIONES: [keyof ConfigMision, string][] = [
  ['titulo', 'Título'],
  ['moduloClassroom', 'Módulo de Classroom'],
  ['ciclo', 'Ciclo'],
  ['disponible', 'Disponibilidad'],
  ['nota', 'Nota'],
  ['situacion', 'Situación'],
  ['prediccion', 'Predicción'],
  ['video', 'Video'],
  ['exploracion', 'Exploración / GeoGebra'],
  ['problema', 'Problema contextualizado'],
  ['bloques', 'Partes de la misión'],
  ['justificacion', 'Justificación'],
  ['comprobacion', 'Comprobación'],
  ['reflexion', 'Reflexión'],
];

/** Quita líneas vacías que quedan al editar listas. */
function limpiar(m: ConfigMision): ConfigMision {
  const t = (xs: string[]) => xs.map((x) => x.trim()).filter(Boolean);
  const q = (xs: Pregunta[]) => xs.filter((x) => x.texto.trim()).map((x) => ({ ...x, texto: x.texto.trim() }));
  return {
    ...m,
    situacion: { ...m.situacion, parrafos: t(m.situacion.parrafos) },
    video: { ...m.video, alternativaTexto: t(m.video.alternativaTexto) },
    exploracion: { ...m.exploracion, instrucciones: t(m.exploracion.instrucciones), preguntasLibre: q(m.exploracion.preguntasLibre) },
    problema: m.problema ? { ...m.problema, partes: m.problema.partes.map((pt) => ({ ...pt, pistas: t(pt.pistas) })) } : null,
    justificacion: q(m.justificacion),
    comprobacion: q(m.comprobacion),
    reflexion: q(m.reflexion),
  };
}

export function camposCambiados(a: ConfigMision, b: ConfigMision): string[] {
  return SECCIONES.filter(([k]) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(([, n]) => n);
}

function Lineas({ etiqueta, valor, onCambio, ayuda }: { etiqueta: string; valor: string[]; onCambio: (v: string[]) => void; ayuda?: string }) {
  const id = `ed-${etiqueta.replace(/\W+/g, '-')}`;
  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta} <span className="ayuda">{ayuda ?? 'Una por línea.'}</span>
      </label>
      <textarea id={id} rows={Math.max(3, valor.length + 1)} value={valor.join('\n')} onChange={(e) => onCambio(e.target.value.split('\n'))} />
    </div>
  );
}

function Texto({ etiqueta, valor, onCambio, multilinea }: { etiqueta: string; valor: string; onCambio: (v: string) => void; multilinea?: boolean }) {
  const id = `ed-${etiqueta.replace(/\W+/g, '-')}`;
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      {multilinea ? (
        <textarea id={id} rows={3} value={valor} onChange={(e) => onCambio(e.target.value)} />
      ) : (
        <input id={id} type="text" value={valor} onChange={(e) => onCambio(e.target.value)} />
      )}
    </div>
  );
}

function Numero({ etiqueta, valor, onCambio }: { etiqueta: string; valor: number; onCambio: (v: number) => void }) {
  const id = `ed-${etiqueta.replace(/\W+/g, '-')}`;
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} type="text" inputMode="decimal" value={String(valor).replace('.', ',')} onChange={(e) => onCambio(Number(e.target.value.replace(',', '.')) || 0)} />
    </div>
  );
}

/** Preguntas con identificador estable (las respuestas guardadas se asocian por id). */
function aPreguntas(lineas: string[], previas: Pregunta[], prefijo: string): Pregunta[] {
  const usadas = new Set(previas.map((p) => p.id));
  let n = previas.length;
  return lineas.map((texto, i) => {
    if (previas[i]) return { id: previas[i].id, texto };
    let id = `${prefijo}${++n}`;
    while (usadas.has(id)) id = `${prefijo}${++n}`;
    usadas.add(id);
    return { id, texto };
  });
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      {children}
    </fieldset>
  );
}

export function EditorActividades() {
  const { publicadas, activarVistaPrevia, vistaPrevia } = useContenido();
  const base = useMemo<ArchivoActividades | null>(() => leerBorrador() ?? (publicadas ? clonar(publicadas) : null), [publicadas]);
  const [registrado, setRegistrado] = useState<ArchivoActividades | null>(base);
  const [trabajo, setTrabajo] = useState<ArchivoActividades | null>(base ? clonar(base) : null);
  const [sel, setSel] = useState<IdMision>('pitagoras');
  const [evidencia, setEvidencia] = useState('');
  const [modificacion, setModificacion] = useState('');
  const [justificacion, setJustificacion] = useState('');
  const [cicloCambio, setCicloCambio] = useState<1 | 2>(1);
  const [msg, setMsg] = useState<{ t: 'ok' | 'error' | 'info'; m: string } | null>(null);

  if (!trabajo || !registrado) return <Aviso tipo="error">No hay actividades cargadas.</Aviso>;

  const m = trabajo.misiones.find((x) => x.id === sel)!;
  const mReg = registrado.misiones.find((x) => x.id === sel)!;
  const cambios = camposCambiados(mReg, m);
  const cambioUrl = trabajo.urlClassroom !== registrado.urlClassroom;
  const hayCambios = cambios.length > 0 || cambioUrl;
  const problemas = validarMision(m);
  const graves = problemas.filter((p) => p.grave);

  let refs: Referencia[] | null = null;
  let fallasDiag: string[] = [];
  if (m.problema) {
    try {
      refs = MATEMATICA[m.id].referencias(m.problema.datos);
      if (refs.some((r) => !Number.isFinite(r.valor))) refs = null;
      fallasDiag = MATEMATICA[m.id].autocomprobar(m.problema.datos, m.problema.partes);
    } catch {
      refs = null;
    }
  }

  const setM = (f: (x: ConfigMision) => ConfigMision) =>
    setTrabajo((t) => (t ? { ...t, misiones: t.misiones.map((x) => (x.id === sel ? f(clonar(x)) : x)) } : t));

  function registrar() {
    if (!trabajo || !registrado) return;
    if (graves.length || fallasDiag.length) {
      setMsg({ t: 'error', m: 'Corrige los problemas señalados antes de registrar el cambio.' });
      return;
    }
    if (!evidencia.trim() || !justificacion.trim()) {
      setMsg({ t: 'error', m: 'Escribe la evidencia que motivó el cambio y su justificación.' });
      return;
    }
    const nuevo = clonar(trabajo);
    nuevo.misiones = nuevo.misiones.map(limpiar);
    const historial: CambioActividad[] = [...nuevo.historial];
    if (cambios.length) {
      const mm = nuevo.misiones.find((x) => x.id === sel)!;
      const anterior = mReg.version;
      mm.version = siguienteVersion(anterior);
      historial.push({
        fecha: new Date().toISOString(),
        mision: sel,
        ciclo: cicloCambio,
        versionAnterior: anterior,
        versionNueva: mm.version,
        campos: cambios,
        evidencia: evidencia.trim(),
        modificacion: modificacion.trim() || `Cambios en: ${cambios.join(', ')}`,
        justificacion: justificacion.trim(),
      });
    }
    if (cambioUrl) {
      historial.push({
        fecha: new Date().toISOString(),
        mision: 'general',
        ciclo: cicloCambio,
        versionAnterior: '—',
        versionNueva: '—',
        campos: ['Enlace del curso en Classroom'],
        evidencia: evidencia.trim(),
        modificacion: 'Se actualizó el enlace de retorno a Classroom.',
        justificacion: justificacion.trim(),
      });
    }
    nuevo.historial = historial;
    guardarBorrador(nuevo);
    setRegistrado(nuevo);
    setTrabajo(clonar(nuevo));
    setEvidencia('');
    setModificacion('');
    setJustificacion('');
    setMsg({ t: 'ok', m: 'Cambio registrado en el borrador de este equipo. Usa la vista previa para revisarlo y luego descarga el archivo para publicarlo.' });
  }

  return (
    <div className="editor">
      <Aviso tipo="info">
        Los cambios se guardan como <strong>borrador en este equipo</strong>. Para que los vean los estudiantes, descarga{' '}
        <code>actividades.json</code> y reemplaza el archivo <code>public/contenido/actividades.json</code> en el repositorio (desde la
        página de GitHub, con «Add file → Upload files»). No hace falta tocar el código.
      </Aviso>

      <div className="fila">
        <div className="campo">
          <label htmlFor="sel-mision">Misión</label>
          <select id="sel-mision" value={sel} onChange={(e) => setSel(e.target.value as IdMision)}>
            {trabajo.misiones.map((x) => (
              <option key={x.id} value={x.id}>
                {x.numero}. {x.titulo} · v{x.version}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="url-classroom">Enlace del curso en Classroom (para «Volver a Classroom»)</label>
          <input
            id="url-classroom"
            type="text"
            placeholder="https://classroom.google.com/c/…"
            value={trabajo.urlClassroom}
            onChange={(e) => setTrabajo({ ...trabajo, urlClassroom: e.target.value })}
          />
        </div>
      </div>

      <Bloque titulo="General">
        <Texto etiqueta="Título" valor={m.titulo} onCambio={(v) => setM((x) => ({ ...x, titulo: v }))} />
        <div className="fila">
          <Texto etiqueta="Módulo de Classroom" valor={m.moduloClassroom} onCambio={(v) => setM((x) => ({ ...x, moduloClassroom: v }))} />
          <div className="campo">
            <label htmlFor="ed-ciclo">Ciclo IBD</label>
            <select id="ed-ciclo" value={m.ciclo} onChange={(e) => setM((x) => ({ ...x, ciclo: Number(e.target.value) as 1 | 2 }))}>
              <option value={1}>Ciclo 1</option>
              <option value={2}>Ciclo 2</option>
            </select>
          </div>
        </div>
        <label className="opcion">
          <input type="checkbox" checked={m.disponible} onChange={(e) => setM((x) => ({ ...x, disponible: e.target.checked }))} />
          Disponible para los estudiantes
        </label>
      </Bloque>

      <Bloque titulo="Video">
        <Texto etiqueta="Enlace de YouTube" valor={m.video.url ?? ''} onCambio={(v) => setM((x) => ({ ...x, video: { ...x.video, url: v.trim() || null } }))} />
        {m.video.url && (
          <p className="texto-suave" style={{ fontSize: '0.88rem' }}>
            {idYouTube(m.video.url) ? `Video reconocido (ID ${idYouTube(m.video.url)}).` : 'No se reconoce como enlace de YouTube.'}
          </p>
        )}
        <Texto etiqueta="Título del video" valor={m.video.titulo} onCambio={(v) => setM((x) => ({ ...x, video: { ...x.video, titulo: v } }))} />
        <Texto etiqueta="Pregunta de curiosidad (antes del video)" multilinea valor={m.video.preguntaCuriosidad} onCambio={(v) => setM((x) => ({ ...x, video: { ...x.video, preguntaCuriosidad: v } }))} />
        {m.video.fuente && (
          <div className="tarjeta" style={{ padding: 12 }}>
            <p style={{ marginBottom: 6 }}>
              <strong>Procedencia:</strong> «{m.video.fuente.tituloOriginal}», {m.video.fuente.canal}, publicado {m.video.fuente.publicado}.
            </p>
            <p className="texto-suave" style={{ fontSize: '0.88rem' }}>{m.video.fuente.verificacion}</p>
            <label className="opcion">
              <input
                type="checkbox"
                checked={m.video.fuente.revisadoPorDocente}
                onChange={(e) => setM((x) => ({ ...x, video: { ...x.video, fuente: x.video.fuente ? { ...x.video.fuente, revisadoPorDocente: e.target.checked } : null } }))}
              />
              Vi el video completo y confirmo que es adecuado para los estudiantes
            </label>
          </div>
        )}
        {m.video.comprension.items.map((it, k) => {
          const setItem = (f: (y: typeof it) => typeof it) =>
            setM((x) => ({ ...x, video: { ...x.video, comprension: { ...x.video.comprension, items: x.video.comprension.items.map((z, n) => (n === k ? f(z) : z)) } } }));
          return (
            <div key={it.id} className="tarjeta" style={{ padding: 12 }}>
              <Texto etiqueta={`Pregunta de comprensión ${k + 1}`} valor={it.pregunta} onCambio={(v) => setItem((y) => ({ ...y, pregunta: v }))} />
              {it.opciones.map((o, i) => (
                <div key={o.id} style={{ borderLeft: '3px solid var(--borde)', paddingLeft: 10, marginBottom: 8 }}>
                  <div className="fila">
                    <Texto etiqueta={`Pregunta ${k + 1}, opción ${i + 1}`} valor={o.texto} onCambio={(v) => setItem((y) => ({ ...y, opciones: y.opciones.map((q, j) => (j === i ? { ...q, texto: v } : q)) }))} />
                    <label className="opcion" style={{ flex: '0 0 auto' }}>
                      <input
                        type="radio"
                        name={`pertinente-${it.id}`}
                        checked={o.pertinente}
                        onChange={() => setItem((y) => ({ ...y, opciones: y.opciones.map((q, j) => ({ ...q, pertinente: j === i })) }))}
                      />
                      Pertinente
                    </label>
                  </div>
                  <Texto etiqueta={`Pregunta ${k + 1}, retroalimentación de la opción ${i + 1}`} valor={o.retro} onCambio={(v) => setItem((y) => ({ ...y, opciones: y.opciones.map((q, j) => (j === i ? { ...q, retro: v } : q)) }))} />
                </div>
              ))}
            </div>
          );
        })}
        <Texto
          etiqueta="Pregunta abierta de comprensión"
          valor={m.video.comprension.preguntaAbierta}
          onCambio={(v) => setM((x) => ({ ...x, video: { ...x.video, comprension: { ...x.video.comprension, preguntaAbierta: v } } }))}
        />
        <Lineas etiqueta="Alternativa textual del video" ayuda="Un párrafo por línea. Obligatoria." valor={m.video.alternativaTexto} onCambio={(v) => setM((x) => ({ ...x, video: { ...x.video, alternativaTexto: v } }))} />
      </Bloque>

      <Bloque titulo="Exploración con GeoGebra">
        <Texto etiqueta="ID o enlace del material GeoGebra" valor={m.exploracion.geogebra ?? ''} onCambio={(v) => setM((x) => ({ ...x, exploracion: { ...x.exploracion, geogebra: v.trim() || null } }))} />
        <Lineas etiqueta="Instrucciones" valor={m.exploracion.instrucciones} onCambio={(v) => setM((x) => ({ ...x, exploracion: { ...x.exploracion, instrucciones: v } }))} />
        <Lineas
          etiqueta="Preguntas sobre lo que ocurre al modificar la construcción"
          valor={m.exploracion.preguntasLibre.map((q) => q.texto)}
          onCambio={(v) => setM((x) => ({ ...x, exploracion: { ...x.exploracion, preguntasLibre: aPreguntas(v, x.exploracion.preguntasLibre, 'e') } }))}
        />
        <Texto etiqueta="Pregunta sobre la relación observada" multilinea valor={m.exploracion.preguntaRelacion} onCambio={(v) => setM((x) => ({ ...x, exploracion: { ...x.exploracion, preguntaRelacion: v } }))} />
        <Texto etiqueta="Pregunta de contraste con la predicción" multilinea valor={m.exploracion.preguntaContraste} onCambio={(v) => setM((x) => ({ ...x, exploracion: { ...x.exploracion, preguntaContraste: v } }))} />
      </Bloque>

      <Bloque titulo="Situación y predicción">
        <Texto etiqueta="Título de la situación" valor={m.situacion.titulo} onCambio={(v) => setM((x) => ({ ...x, situacion: { ...x.situacion, titulo: v } }))} />
        <Lineas etiqueta="Texto de la situación" ayuda="Un párrafo por línea. Debe contener los datos numéricos del problema." valor={m.situacion.parrafos} onCambio={(v) => setM((x) => ({ ...x, situacion: { ...x.situacion, parrafos: v } }))} />
        <Texto etiqueta="Pregunta central" multilinea valor={m.situacion.pregunta} onCambio={(v) => setM((x) => ({ ...x, situacion: { ...x.situacion, pregunta: v } }))} />
        <Texto etiqueta="Pregunta de predicción" multilinea valor={m.prediccion.pregunta} onCambio={(v) => setM((x) => ({ ...x, prediccion: { ...x.prediccion, pregunta: v } }))} />
      </Bloque>

      {m.problema && (
        <Bloque titulo="Problema contextualizado">
          <div className="fila">
            {Object.entries(m.problema.datos).map(([k, v]) => (
              <div key={k} style={{ flex: '1 1 150px' }}>
                <Numero etiqueta={`Dato «${k}»`} valor={v} onCambio={(x) => setM((y) => ({ ...y, problema: { ...y.problema!, datos: { ...y.problema!.datos, [k]: x } } }))} />
              </div>
            ))}
          </div>
          {refs ? (
            <Aviso tipo="info">
              <strong>Valores de referencia calculados (solo docente):</strong>
              <ul style={{ margin: '6px 0 0' }}>
                {refs.map((r) => (
                  <li key={r.parte}>
                    Parte {r.parte} · {r.etiqueta}: {r.calculo} = {formatear(r.valor, r.unidad === 'bultos' ? 0 : 4)} {r.unidad}
                  </li>
                ))}
              </ul>
              {Object.entries(MATEMATICA[m.id].decisiones(m.problema.datos)).map(([k, v]) => (
                <div key={k}>Decisión de la parte {k}: {v === 'alcanza' ? 'alcanza' : v === 'no_alcanza' ? 'no alcanza' : v}</div>
              ))}
            </Aviso>
          ) : (
            <Aviso tipo="error">Con estos datos el problema no tiene solución.</Aviso>
          )}
          {m.problema.partes.map((pt, k) => {
            const setParte = (f: (q: typeof pt) => typeof pt) =>
              setM((y) => ({ ...y, problema: { ...y.problema!, partes: y.problema!.partes.map((z, n) => (n === k ? f(z) : z)) } }));
            return (
              <div key={pt.id} className="tarjeta" style={{ padding: 12 }}>
                <Texto etiqueta={`Parte ${pt.id}: enunciado`} multilinea valor={pt.enunciado} onCambio={(v) => setParte((q) => ({ ...q, enunciado: v }))} />
                <Lineas etiqueta={`Parte ${pt.id}: pistas`} ayuda="En orden: comprensión, representación, procedimiento." valor={pt.pistas} onCambio={(v) => setParte((q) => ({ ...q, pistas: v }))} />
                <div className="fila">
                  <Numero etiqueta={`Parte ${pt.id}: tolerancia absoluta`} valor={pt.tolerancia.absoluta} onCambio={(v) => setParte((q) => ({ ...q, tolerancia: { ...q.tolerancia, absoluta: v } }))} />
                  <Numero etiqueta={`Parte ${pt.id}: tolerancia relativa`} valor={pt.tolerancia.relativa} onCambio={(v) => setParte((q) => ({ ...q, tolerancia: { ...q.tolerancia, relativa: v } }))} />
                </div>
              </div>
            );
          })}
          <Texto etiqueta="Pregunta de decisión (recomendación)" multilinea valor={m.problema.preguntaDecision} onCambio={(v) => setM((x) => ({ ...x, problema: { ...x.problema!, preguntaDecision: v } }))} />
        </Bloque>
      )}

      {m.bloques.length > 0 && (
        <Bloque titulo="Partes de la misión (sesiones cortas)">
          {m.bloques.map((b, k) => (
            <div className="fila" key={b.id}>
              <Texto etiqueta={`Parte ${k + 1}: título (pasos ${b.pasos.map((n) => n + 1).join(', ')})`} valor={b.titulo} onCambio={(v) => setM((x) => ({ ...x, bloques: x.bloques.map((z, n) => (n === k ? { ...z, titulo: v } : z)) }))} />
              <div style={{ flex: '0 1 180px' }}>
                <Texto etiqueta={`Parte ${k + 1}: minutos estimados`} valor={b.minutos} onCambio={(v) => setM((x) => ({ ...x, bloques: x.bloques.map((z, n) => (n === k ? { ...z, minutos: v } : z)) }))} />
              </div>
            </div>
          ))}
        </Bloque>
      )}

      <Bloque titulo="Justificación, comprobación y reflexión">
        <Lineas etiqueta="Preguntas de justificación" valor={m.justificacion.map((q) => q.texto)} onCambio={(v) => setM((x) => ({ ...x, justificacion: aPreguntas(v, x.justificacion, 'j') }))} />
        <Lineas etiqueta="Lista de comprobación" valor={m.comprobacion.map((q) => q.texto)} onCambio={(v) => setM((x) => ({ ...x, comprobacion: aPreguntas(v, x.comprobacion, 'c') }))} />
        <Lineas etiqueta="Preguntas de reflexión" valor={m.reflexion.map((q) => q.texto)} onCambio={(v) => setM((x) => ({ ...x, reflexion: aPreguntas(v, x.reflexion, 'r') }))} />
      </Bloque>

      <div className="tarjeta">
        <h2>Revisión antes de registrar</h2>
        {problemas.length === 0 && fallasDiag.length === 0 ? (
          <Aviso tipo="ok">Sin problemas detectados.</Aviso>
        ) : (
          <ul className="problemas">
            {problemas.map((p, i) => (
              <li key={i} className={p.grave ? 'grave' : ''}>
                {p.grave ? 'Corregir: ' : 'Aviso: '}
                {p.mensaje}
              </li>
            ))}
            {fallasDiag.map((f, i) => (
              <li key={`d${i}`} className="grave">
                Corregir: {f}
              </li>
            ))}
          </ul>
        )}
        <p>
          {hayCambios ? (
            <>
              Cambios sin registrar: <strong>{[...cambios, ...(cambioUrl ? ['Enlace de Classroom'] : [])].join(', ')}</strong>.{' '}
              {cambios.length > 0 && <>La versión pasará de {mReg.version} a {siguienteVersion(mReg.version)}.</>}
            </>
          ) : (
            'No hay cambios sin registrar.'
          )}
        </p>
        {hayCambios && (
          <>
            <div className="campo" style={{ maxWidth: 260 }}>
              <label htmlFor="ciclo-cambio">Ciclo en que se observó la evidencia</label>
              <select id="ciclo-cambio" value={cicloCambio} onChange={(e) => setCicloCambio(Number(e.target.value) as 1 | 2)}>
                <option value={1}>Ciclo 1</option>
                <option value={2}>Ciclo 2</option>
              </select>
            </div>
            <Texto etiqueta="Evidencia que motivó el cambio" multilinea valor={evidencia} onCambio={setEvidencia} />
            <Texto etiqueta="Modificación realizada (opcional: se completa con los campos cambiados)" multilinea valor={modificacion} onCambio={setModificacion} />
            <Texto etiqueta="Justificación del ajuste" multilinea valor={justificacion} onCambio={setJustificacion} />
          </>
        )}
        <div aria-live="polite">{msg && <Aviso tipo={msg.t === 'ok' ? 'ok' : msg.t === 'error' ? 'error' : 'info'}>{msg.m}</Aviso>}</div>
        <div className="acciones">
          <button type="button" className="boton" disabled={!hayCambios} onClick={registrar}>
            Registrar cambio
          </button>
          <button type="button" className="boton secundario" disabled={hayCambios} onClick={() => activarVistaPrevia(!vistaPrevia)}>
            {vistaPrevia ? 'Salir de la vista previa' : 'Vista previa en este equipo'}
          </button>
          <button
            type="button"
            className="boton secundario"
            disabled={hayCambios}
            onClick={() => descargarJSON('actividades.json', registrado)}
          >
            Descargar actividades.json
          </button>
          <button
            type="button"
            className="boton discreto"
            onClick={() => {
              guardarBorrador(null);
              activarVistaPrevia(false);
              if (publicadas) {
                setRegistrado(clonar(publicadas));
                setTrabajo(clonar(publicadas));
              }
              setMsg({ t: 'info', m: 'Borrador descartado. Se muestra la versión publicada.' });
            }}
          >
            Descartar borrador
          </button>
        </div>
        {hayCambios && <p className="texto-suave">Registra los cambios antes de la vista previa o la descarga: así ningún cambio queda sin documentar.</p>}
      </div>

      <RegistroCambios historial={registrado.historial} />
    </div>
  );
}

export function RegistroCambios({ historial }: { historial: CambioActividad[] }) {
  return (
    <div className="tarjeta">
      <h2>Registro de modificaciones entre ciclos</h2>
      {historial.length === 0 ? (
        <p className="texto-suave">Todavía no hay modificaciones registradas.</p>
      ) : (
        <div className="desplazable">
          <table className="datos">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Misión</th>
                <th>Ciclo</th>
                <th>Versión</th>
                <th>Campos</th>
                <th>Evidencia</th>
                <th>Modificación</th>
                <th>Justificación</th>
              </tr>
            </thead>
            <tbody>
              {[...historial].reverse().map((h, i) => (
                <tr key={i}>
                  <td>{new Date(h.fecha).toLocaleString('es-CO')}</td>
                  <td>{h.mision}</td>
                  <td>{h.ciclo}</td>
                  <td>
                    {h.versionAnterior} → {h.versionNueva}
                  </td>
                  <td>{h.campos.join(', ')}</td>
                  <td>{h.evidencia}</td>
                  <td>{h.modificacion}</td>
                  <td>{h.justificacion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function EnlacesClassroom() {
  const { actividades } = useContenido();
  const raiz = `${window.location.origin}${window.location.pathname}`;
  const items: [string, string][] = [
    ['Página de inicio y acceso', `${raiz}#/`],
    ['Mis misiones (tablero)', `${raiz}#/estudiante`],
    ['0. Familiarización', `${raiz}#/mision/familiarizacion`],
    ...(actividades?.misiones ?? []).map((m) => [`${m.numero}. ${m.titulo}${m.disponible ? '' : ' (en preparación)'}`, `${raiz}#/mision/${m.id}`] as [string, string]),
  ];
  return (
    <div className="tarjeta">
      <h2>Enlaces para publicar en Classroom</h2>
      <p>
        Cada actividad tiene su propio enlace. Si el estudiante no ha entrado, primero se le pide su credencial y luego llega
        directamente a la actividad.
      </p>
      {window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && (
        <Aviso tipo="revisar">Estos enlaces corresponden a la dirección actual. Usa los que aparecen al abrir el panel desde GitHub Pages.</Aviso>
      )}
      {items.map(([t, u]) => (
        <div className="campo" key={u}>
          <label htmlFor={`enl-${u}`}>{t}</label>
          <div className="enlace-copiable">
            <input id={`enl-${u}`} type="text" readOnly value={u} onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              className="boton secundario pequeno"
              onClick={async (e) => {
                const b = e.currentTarget;
                try {
                  await navigator.clipboard.writeText(u);
                  b.textContent = 'Copiado';
                } catch {
                  b.textContent = 'Selecciona y copia';
                }
              }}
            >
              Copiar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
