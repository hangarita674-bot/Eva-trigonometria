import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FUNCIONES } from '../config';
import { useContenido } from '../contenido/ContenidoContext';
import { HERRAMIENTAS, type BloqueMision, type ConfigMision, type IdMision, type ParteProblema } from '../contenido/tipos';
import { Aviso, CampoTexto, MensajeRevision } from '../componentes/basicos';
import { ExploradorEscalera } from '../componentes/ExploradorTriangulo';
import { LienzoDibujo } from '../componentes/LienzoDibujo';
import { PistaGraduada } from '../componentes/PistaGraduada';
import { VisorGeoGebra } from '../componentes/VisorGeoGebra';
import { VisorVideo } from '../componentes/VisorVideo';
import { estadoMisionInicial, PASOS_MISION, respuestaVacia, type EstadoMision, type RespuestaParte } from '../datos/tipos';
import { formatear, formatearDato, leerNumero } from '../matematica/numeros';
import { UNIDADES, type Revision } from '../matematica/revision';
import { MATEMATICA } from '../misiones/matematica';
import { CALCULOS, NIVELES, revisarEjercicio, type Ejercicio } from '../misiones/ejercicios';
import { GuiaMatematica } from '../asistente/GuiaMatematica';
import { UI } from '../misiones/registro';
import { useSesion } from './SesionContext';
import { BotonClassroom } from './Pantallas';

void ExploradorEscalera;

const lleno = (t: string | undefined) => (t ?? '').trim().length > 0;

/** ¿El paso tiene el contenido mínimo para considerarse completo? */
export function pasoCompleto(p: EstadoMision, i: number, M: ConfigMision): boolean {
  const ui = UI[M.id];
  switch (i) {
    case 0:
      return lleno(p.situacion.incognita) && Object.keys(p.situacion.datos).length === M.situacion.datos.length;
    case 1:
      return p.prediccion.opcion !== '' && lleno(p.prediccion.porque);
    case 2:
      return (
        lleno(p.video.curiosidad) &&
        p.video.medio !== '' &&
        M.video.comprension.items.every((it) => Boolean(p.video.comprension[it.id])) &&
        (!M.video.comprension.preguntaAbierta || lleno(p.video.respuestaAbierta))
      );
    case 3: {
      const medicionesOk = M.exploracion.campos.length === 0 || p.exploracion.mediciones.length >= 3;
      const clasificacionOk = !ui.ExploracionPropia || Object.keys(p.exploracion.respuestas).filter((k) => k.startsWith('clasif_')).length >= 5;
      return (
        medicionesOk &&
        clasificacionOk &&
        M.exploracion.preguntasLibre.every((q) => lleno(p.exploracion.respuestas[q.id])) &&
        (!M.exploracion.preguntaRelacion || lleno(p.exploracion.relacion)) &&
        (!M.exploracion.preguntaContraste || lleno(p.exploracion.contraste))
      );
    }
    case 4:
      return (M.ejercicios ?? []).every((e) => {
        const r = p.ejercicios[e.id];
        return Boolean(r && (e.tipo === 'opcion' ? r.opcion : lleno(r.valor)) && r.intentos.length > 0);
      });
    case 5: {
      const pr = M.problema;
      if (!pr) return false;
      return (
        (Boolean(p.problema.dibujo) || lleno(p.problema.esquemaTexto)) &&
        pr.partes.every((pt) => {
          const r = p.problema.respuestas[pt.id];
          return r && lleno(r.valor) && (!pt.decision || r.opcion) && (!pt.eleccionHerramienta || r.herramienta);
        }) &&
        (!pr.preguntaDecision || lleno(p.problema.decision)) &&
        (!M.preguntaInterpretacion || lleno(p.interpretacion))
      );
    }
    case 6:
      return lleno(p.justificacion[M.justificacion[0]?.id]);
    case 7:
      return (!ui.Comprobacion || lleno(p.comprobacion.simulacion)) && (Object.values(p.comprobacion.marcas).some(Boolean) || lleno(p.comprobacion.nota));
    case 8:
      return M.reflexion.every((q) => lleno(p.reflexion[q.id])) && (!M.transferencia?.pregunta || lleno(p.transferencia));
    default:
      return false;
  }
}

const REQUISITOS = [
  'escribe qué se pregunta y clasifica todos los datos.',
  'elige una opción y explica por qué.',
  'escribe tu idea inicial, indica cómo revisaste la explicación y responde las preguntas de comprensión.',
  'completa la exploración y responde todas las preguntas.',
  'responde y revisa todos los ejercicios.',
  'haz tu esquema (dibujo o palabras), responde todas las partes, interpreta el resultado y escribe tu recomendación.',
  'responde al menos la primera pregunta.',
  'revisa con la simulación (si la hay), describe lo que muestra y marca lo que revisaste.',
  'responde las preguntas de reflexión y la situación nueva.',
];

export const PARTES_POR_DEFECTO: BloqueMision[] = [
  { id: 'p1', titulo: 'La situación y una primera idea', pasos: [0, 1, 2], minutos: '15–20' },
  { id: 'p2', titulo: 'Explorar y practicar', pasos: [3, 4], minutos: '20–25' },
  { id: 'p3', titulo: 'Resolver, justificar y comprobar', pasos: [5, 6, 7, 8], minutos: '20–25' },
];

export function partesDe(M: ConfigMision): BloqueMision[] {
  return M.bloques?.length ? M.bloques : PARTES_POR_DEFECTO;
}

export function parteDePaso(M: ConfigMision, paso: number): number {
  return Math.max(0, partesDe(M).findIndex((b) => b.pasos.includes(paso)));
}

/** Misión genérica: misma ruta de 9 pasos para las cinco misiones. */
export function MisionGenerica({ id }: { id: IdMision }) {
  const { mision } = useContenido();
  const M = mision(id);
  if (!M || !M.problema) {
    return (
      <main id="contenido">
        <Aviso tipo="error">La configuración de esta misión no está disponible.</Aviso>
      </main>
    );
  }
  return <Mision key={id} M={M} />;
}

function Mision({ M }: { M: ConfigMision }) {
  const { estado, actualizar, registrarEvento: registrarBase, guardarAhora } = useSesion();
  const MODULO = M.id;
  const p = estado.misiones[M.id] ?? estadoMisionInicial();
  const paso = p.pasoActual;
  const titulo = useRef<HTMLHeadingElement>(null);
  const primera = useRef(true);
  const [pausa, setPausa] = useState<number | null>(null);
  const partes = partesDe(M);
  const iParte = parteDePaso(M, paso);
  const parte = partes[iParte];

  const registrarEvento: typeof registrarBase = (ev) =>
    registrarBase({ ...ev, detalle: { ...ev.detalle, versionActividad: M.version } });

  // Registrar la versión de la actividad y el inicio de la parte actual.
  useEffect(() => {
    actualizar((e) => {
      const x = e.misiones[M.id] ?? estadoMisionInicial();
      const versiones = x.versionesActividad.at(-1) !== M.version ? [...x.versionesActividad, M.version] : x.versionesActividad;
      const partesEstado = x.partes[parte.id]?.inicio
        ? x.partes
        : { ...x.partes, [parte.id]: { inicio: new Date().toISOString(), fin: x.partes[parte.id]?.fin ?? null } };
      if (versiones === x.versionesActividad && partesEstado === x.partes && e.misiones[M.id]) return e;
      return { ...e, misiones: { ...e.misiones, [M.id]: { ...x, versionesActividad: versiones, partes: partesEstado } } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [M.version, parte.id]);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    titulo.current?.focus();
  }, [paso, pausa]);

  const cambiar = (f: (p: EstadoMision) => EstadoMision) =>
    actualizar((e) => ({ ...e, misiones: { ...e.misiones, [M.id]: f(e.misiones[M.id] ?? estadoMisionInicial()) } }));

  function irA(i: number) {
    setPausa(null);
    cambiar((x) => {
      const completados = [...x.completados];
      completados[x.pasoActual] = pasoCompleto(x, x.pasoActual, M);
      return { ...x, completados, pasoActual: i };
    });
    void guardarAhora();
    window.scrollTo({ top: 0 });
  }

  function cerrarParte(i: number) {
    const b = partes[i];
    cambiar((x) => {
      const completados = [...x.completados];
      completados[x.pasoActual] = pasoCompleto(x, x.pasoActual, M);
      const prev = x.partes[b.id] ?? { inicio: null, fin: null };
      return { ...x, completados, partes: { ...x.partes, [b.id]: { inicio: prev.inicio, fin: new Date().toISOString() } } };
    });
    registrarEvento({ modulo: MODULO, paso: `Parte ${i + 1}`, tipo: 'paso_completado', detalle: { parte: b.id, cierre: true } });
    void guardarAhora();
  }

  function continuar() {
    registrarEvento({ modulo: MODULO, paso: PASOS_MISION[paso], tipo: 'paso_completado', detalle: { completo: pasoCompleto(p, paso, M) } });
    const ultimoDeParte = parte.pasos[parte.pasos.length - 1] === paso;
    if (ultimoDeParte && iParte < partes.length - 1) {
      cerrarParte(iParte);
      setPausa(iParte);
      window.scrollTo({ top: 0 });
      return;
    }
    irA(Math.min(paso + 1, PASOS_MISION.length - 1));
  }

  const completoActual = pasoCompleto(p, paso, M);
  const ultimo = paso === PASOS_MISION.length - 1;
  const props = { p, cambiar, M, registrar: registrarEvento, modulo: MODULO };

  if (pausa !== null) {
    const siguiente = partes[pausa + 1];
    return (
      <main id="contenido">
        <div className="tarjeta pausa">
          <h1 ref={titulo} tabIndex={-1}>
            Terminaste la parte {pausa + 1} de {partes.length}
          </h1>
          <p>
            <strong>{partes[pausa].titulo}</strong>. Tus respuestas están guardadas en este equipo.
          </p>
          <p>
            Puedes seguir ahora con la parte {pausa + 2} (<em>{siguiente.titulo}</em>, unos {siguiente.minutos} minutos) o dejarla para
            la próxima sesión: al volver a entrar, continuarás exactamente aquí.
          </p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => irA(siguiente.pasos[0])}>
              Continuar con la parte {pausa + 2}
            </button>
            <Link className="boton secundario" to="/estudiante" onClick={() => irA(siguiente.pasos[0])}>
              Dejarla para después
            </Link>
            <BotonClassroom clase="boton discreto" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="contenido">
      <p className="texto-suave" style={{ marginBottom: 4 }}>
        Misión {M.numero} · {M.titulo}
      </p>
      <nav aria-label="Partes y pasos de la misión">
        <div className="rejilla-partes">
          {partes.map((b, ib) => (
            <div key={b.id} className={`grupo-parte ${ib === iParte ? 'actual' : ''}`}>
              <div className="nombre-parte">
                Parte {ib + 1}
                {p.partes[b.id]?.fin ? ' · terminada' : ''}
              </div>
              <ol className="pasos">
                {b.pasos.map((i) => (
                  <li key={i} className={i === paso ? 'actual' : p.completados[i] ? 'hecho' : ''}>
                    <button type="button" onClick={() => irA(i)} aria-current={i === paso ? 'step' : undefined}>
                      <span className="barra" aria-hidden="true" />
                      <span className="nombre">{PASOS_MISION[i]}</span>
                      <span className="oculto-visual">
                        {' '}
                        (paso {i + 1} de {PASOS_MISION.length}
                        {p.completados[i] ? ', completo' : ''})
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </nav>

      <div className="parte-encabezado">
        <span className="insignia">
          Parte {iParte + 1} de {partes.length}: {parte.titulo}
        </span>
        <span className="tiempo">Tiempo estimado: {parte.minutos} min</span>
      </div>
      <h1 ref={titulo} tabIndex={-1}>
        {paso + 1}. {PASOS_MISION[paso]}
      </h1>

      {paso === 0 && <PasoSituacion {...props} />}
      {paso === 1 && <PasoPrediccion {...props} />}
      {paso === 2 && <PasoVideo {...props} />}
      {paso === 3 && <PasoExploracion {...props} />}
      {paso === 4 && <PasoEjercicios {...props} />}
      {paso === 5 && <PasoProblema {...props} eventos={estado.eventos} />}
      {paso === 6 && <PasoPreguntas preguntas={M.justificacion} campo="justificacion" intro="Explica tu decisión con tus palabras. Esta parte la revisa tu docente: no hay corrección automática." {...props} />}
      {paso === 7 && <PasoComprobacion {...props} />}
      {paso === 8 && <PasoPreguntas preguntas={M.reflexion} campo="reflexion" intro="Tus respuestas ayudan a mejorar el entorno. No se califican." {...props} />}
      {paso === 8 && M.transferencia?.pregunta && (
        <div className="tarjeta">
          <h2>Una situación nueva</h2>
          <p>{M.transferencia.situacion}</p>
          <CampoTexto
            etiqueta={M.transferencia.pregunta}
            ayuda="No hace falta calcular: explica cómo lo resolverías y qué datos usarías."
            valor={p.transferencia}
            onCambio={(v) => cambiar((x) => ({ ...x, transferencia: v }))}
            filas={4}
          />
        </div>
      )}
      {[4, 5, 6, 7].includes(paso) && <GuiaMatematica M={M} paso={paso} p={p} cambiar={cambiar} />}

      {!completoActual && (
        <p className="texto-suave" style={{ fontSize: '0.9rem' }}>
          Para completar este paso, {REQUISITOS[paso]} Puedes continuar y volver después.
        </p>
      )}
      <div className="acciones extremos">
        <button type="button" className="boton discreto" disabled={paso === 0} onClick={() => irA(paso - 1)}>
          ← Paso anterior
        </button>
        {ultimo ? (
          <Link
            className="boton"
            to="/estudiante"
            onClick={() => {
              registrarEvento({ modulo: MODULO, paso: PASOS_MISION[paso], tipo: 'paso_completado', detalle: { completo: completoActual } });
              cerrarParte(iParte);
            }}
          >
            Terminar la misión
          </Link>
        ) : (
          <button type="button" className="boton" onClick={continuar}>
            {parte.pasos[parte.pasos.length - 1] === paso ? `Guardar y terminar la parte ${iParte + 1}` : 'Guardar y continuar →'}
          </button>
        )}
      </div>
    </main>
  );
}

type Cambiar = (f: (p: EstadoMision) => EstadoMision) => void;
type Registrar = ReturnType<typeof useSesion>['registrarEvento'];
interface PropsPaso {
  p: EstadoMision;
  cambiar: Cambiar;
  M: ConfigMision;
  registrar: Registrar;
  modulo: IdMision;
}

function Ilustracion() {
  return (
    <svg viewBox="0 0 220 160" role="img" aria-label="Escalera apoyada contra una pared">
      <rect x="40" y="10" width="16" height="140" fill="#d6dee8" />
      <rect x="62" y="22" width="44" height="16" rx="3" fill="#f0b37e" />
      <line x1="30" y1="150" x2="210" y2="150" stroke="#9fb3c8" strokeWidth="3" />
      <line x1="118" y1="150" x2="58" y2="36" stroke="#f0b37e" strokeWidth="6" strokeLinecap="round" />
      <path d="M58 136 H72 V150" fill="none" stroke="#fff" strokeWidth="2" />
      <text x="96" y="100" fill="#fff" fontSize="13">?</text>
    </svg>
  );
}

function IlustracionTriangulo() {
  return (
    <svg viewBox="0 0 220 160" role="img" aria-label="Triángulo sobre un terreno">
      <line x1="10" y1="140" x2="210" y2="140" stroke="#9fb3c8" strokeWidth="3" />
      <polygon points="30,138 190,138 120,30" fill="rgba(240,179,126,0.25)" stroke="#f0b37e" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="120" cy="30" r="6" fill="#fff" />
      <text x="104" y="110" fill="#fff" fontSize="18">?</text>
    </svg>
  );
}

function Situacion({ M }: { M: ConfigMision }) {
  return (
    <div className="tarjeta suave">
      <h2>{M.situacion.titulo}</h2>
      {M.situacion.parrafos.map((t) => (
        <p key={t}>{t}</p>
      ))}
      <p className="pregunta-clave">{M.situacion.pregunta}</p>
    </div>
  );
}

function PasoSituacion({ p, cambiar, M }: PropsPaso) {
  const s = p.situacion;
  const cs = (c: Partial<typeof s>) => cambiar((x) => ({ ...x, situacion: { ...x.situacion, ...c } }));
  return (
    <>
      <section className="portada" aria-label="Presentación de la misión">
        <div>
          <h2 style={{ color: '#fff', fontSize: '1.35rem' }}>{M.situacion.titulo}</h2>
          <p>{M.nota}</p>
          <div className="meta">
            <span className="insignia">Classroom: {M.moduloClassroom}</span>
            <span className="insignia">Ciclo {M.ciclo}</span>
            <span className="insignia">Versión {M.version}</span>
          </div>
        </div>
        {M.id === 'pitagoras' ? <Ilustracion /> : <IlustracionTriangulo />}
      </section>
      <Situacion M={M} />
      <div className="tarjeta">
        <CampoTexto etiqueta="¿Qué se pregunta? Escríbelo con tus palabras." valor={s.incognita} onCambio={(v) => cs({ incognita: v })} filas={2} />
        <fieldset>
          <legend>Clasifica cada dato</legend>
          <div className="desplazable">
            <table className="datos">
              <thead>
                <tr>
                  <th scope="col">Dato</th>
                  <th scope="col">Lo necesito</th>
                  <th scope="col">No lo necesito</th>
                </tr>
              </thead>
              <tbody>
                {M.situacion.datos.map((d) => (
                  <tr key={d.id}>
                    <th scope="row" style={{ fontWeight: 400, background: 'none' }}>
                      {d.texto}
                    </th>
                    {(['necesario', 'no_necesario'] as const).map((op) => (
                      <td key={op}>
                        <input
                          type="radio"
                          name={`dato-${d.id}`}
                          style={{ width: 22, height: 22 }}
                          aria-label={`${d.texto}: ${op === 'necesario' ? 'lo necesito' : 'no lo necesito'}`}
                          checked={s.datos[d.id] === op}
                          onChange={() => cs({ datos: { ...s.datos, [d.id]: op } })}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </fieldset>
        {Object.values(s.datos).includes('no_necesario') && (
          <CampoTexto etiqueta="¿Por qué no necesitas ese dato?" valor={s.porqueNoNecesario} onCambio={(v) => cs({ porqueNoNecesario: v })} filas={2} />
        )}
        <p className="texto-suave" style={{ fontSize: '0.9rem' }}>
          Aquí no hay calificación inmediata: tu clasificación la vas a poner a prueba cuando resuelvas el problema.
        </p>
      </div>
    </>
  );
}

function PasoPrediccion({ p, cambiar, M }: PropsPaso) {
  const pr = p.prediccion;
  const cerrada = p.completados[1] && p.pasoActual === 1 && p.video.curiosidad.trim() !== '';
  const cp = (c: Partial<typeof pr>) => cambiar((x) => ({ ...x, prediccion: { ...x.prediccion, ...c } }));
  return (
    <div className="tarjeta">
      <p>Todavía no hay que calcular. Responde con tu intuición: más adelante la vas a contrastar.</p>
      <fieldset disabled={cerrada}>
        <legend>{M.prediccion.pregunta}</legend>
        {M.prediccion.opciones.map((o) => (
          <label className="opcion" key={o.id}>
            <input type="radio" name="prediccion" checked={pr.opcion === o.id} onChange={() => cp({ opcion: o.id as typeof pr.opcion })} />
            {o.texto}
          </label>
        ))}
      </fieldset>
      <CampoTexto etiqueta="¿Por qué piensas eso?" valor={pr.porque} onCambio={(v) => cp({ porque: v })} filas={3} />
      {cerrada && <p className="texto-suave">Tu predicción quedó registrada antes de ver la explicación. Puedes ampliarla, pero no cambiar la opción.</p>}
    </div>
  );
}

function PasoVideo({ p, cambiar, M, registrar }: PropsPaso) {
  const v = p.video;
  const cv = (c: Partial<typeof v>) => cambiar((x) => ({ ...x, video: { ...x.video, ...c } }));
  const [mostrar, setMostrar] = useState(v.curiosidad.trim().length > 0 && v.medio !== '');
  return (
    <>
      <div className="tarjeta">
        <h2>Antes de revisar la explicación</h2>
        <CampoTexto etiqueta={M.video.preguntaCuriosidad} ayuda="No importa si no estás seguro: escribe tu idea." valor={v.curiosidad} onCambio={(t) => cv({ curiosidad: t })} filas={3} />
        {!mostrar && (
          <button
            type="button"
            className="boton"
            disabled={!v.curiosidad.trim()}
            onClick={() => {
              setMostrar(true);
              registrar({ modulo: M.id, paso: 'Video', tipo: 'entrada', detalle: { accion: 'abrio_explicacion', videoConfigurado: Boolean(M.video.url) } });
            }}
          >
            {M.video.url ? 'Ver el video' : 'Ver la explicación'}
          </button>
        )}
        {!mostrar && (
          <p className="texto-suave" style={{ fontSize: '0.9rem', marginTop: 8 }}>
            {v.curiosidad.trim()
              ? M.video.url
                ? 'Pulsa el botón: aparecerá el video y, debajo, la explicación en texto por si no puedes verlo.'
                : 'Pulsa el botón para leer la explicación.'
              : M.video.url
                ? 'Primero escribe tu idea en la casilla de arriba; después se activa el botón y aparece el video.'
                : 'Primero escribe tu idea en la casilla de arriba; después se activa el botón para leer la explicación.'}
          </p>
        )}
      </div>
      {mostrar && (
        <>
          <div className="tarjeta">
            <h2>{M.video.titulo}</h2>
            <VisorVideo url={M.video.url} titulo={M.video.titulo} alternativa={M.video.alternativaTexto} fuente={M.video.fuente} />
            <fieldset style={{ marginTop: 16 }}>
              <legend>¿Cómo revisaste la explicación?</legend>
              {(
                [
                  ['video', 'Vi el video'],
                  ['texto', 'Leí la explicación en texto'],
                  ['ambos', 'Las dos cosas'],
                ] as const
              ).filter(([id]) => M.video.url || id === 'texto').map(([id, t]) => (
                <label className="opcion" key={id}>
                  <input type="radio" name="medio" checked={v.medio === id} onChange={() => cv({ medio: id })} />
                  {t}
                </label>
              ))}
            </fieldset>
          </div>
          <div className="tarjeta">
            <h2>Comprueba lo que entendiste</h2>
            <p className="texto-suave">Tres preguntas cortas. Si eliges una opción que no es la adecuada, lee la explicación y vuelve a intentarlo.</p>
            {M.video.comprension.items.map((it, n) => {
              const elegida = it.opciones.find((o) => o.id === v.comprension[it.id]);
              return (
                <div key={it.id} style={{ marginBottom: 16 }}>
                  <fieldset>
                    <legend>
                      {n + 1}. {it.pregunta}
                    </legend>
                    {it.opciones.map((o) => (
                      <label className="opcion" key={o.id}>
                        <input
                          type="radio"
                          name={`comprension-${it.id}`}
                          checked={v.comprension[it.id] === o.id}
                          onChange={() => {
                            cv({
                              comprension: { ...v.comprension, [it.id]: o.id },
                              intentos: { ...v.intentos, [it.id]: [...(v.intentos[it.id] ?? []), o.id] },
                            });
                            registrar({ modulo: M.id, paso: 'Video', tipo: 'revision', detalle: { pregunta: it.id, opcion: o.id } });
                          }}
                        />
                        {o.texto}
                      </label>
                    ))}
                  </fieldset>
                  <div aria-live="polite">{elegida && <div className={`aviso ${elegida.pertinente ? 'ok' : 'revisar'}`}>{elegida.retro}</div>}</div>
                </div>
              );
            })}
            <CampoTexto etiqueta={M.video.comprension.preguntaAbierta} valor={v.respuestaAbierta} onCambio={(t) => cv({ respuestaAbierta: t })} filas={3} />
          </div>
        </>
      )}
    </>
  );
}

function RegistroMedicion({ campos, onRegistrar }: { campos: ConfigMision['exploracion']['campos']; onRegistrar: (m: Record<string, number>) => void }) {
  const [valores, setValores] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  return (
    <div>
      <p className="texto-suave" style={{ fontSize: '0.9rem', marginBottom: 6 }}>
        Escribe los valores que muestra la construcción en este momento.
      </p>
      <div className="registro-medicion" style={{ gridTemplateColumns: `repeat(${campos.length}, minmax(0, 1fr)) auto` }}>
        {campos.map((c) => (
          <div className="campo" key={c.id}>
            <label htmlFor={`med-${c.id}`}>
              {c.etiqueta}
              {c.unidad ? ` (${c.unidad})` : ''}
            </label>
            <input id={`med-${c.id}`} type="text" inputMode="decimal" value={valores[c.id] ?? ''} onChange={(e) => setValores({ ...valores, [c.id]: e.target.value })} />
          </div>
        ))}
        <button
          type="button"
          className="boton secundario"
          onClick={() => {
            const m: Record<string, number> = {};
            for (const c of campos) {
              const x = leerNumero(valores[c.id] ?? '');
              if (x === null || x <= 0) {
                setMsg('Escribe todos los valores como números positivos (puedes usar coma o punto).');
                return;
              }
              m[c.id] = x;
            }
            onRegistrar(m);
            setValores({});
            setMsg('Medición registrada.');
          }}
        >
          Registrar
        </button>
      </div>
      <p aria-live="polite" className="texto-suave" style={{ fontSize: '0.88rem' }}>
        {msg}
      </p>
    </div>
  );
}

function PasoExploracion({ p, cambiar, M, registrar }: PropsPaso) {
  const ex = p.exploracion;
  const ui = UI[M.id];
  const ce = (c: Partial<typeof ex>) => cambiar((x) => ({ ...x, exploracion: { ...x.exploracion, ...c } }));
  const agregar = (m: Record<string, number>) => cambiar((x) => ({ ...x, exploracion: { ...x.exploracion, mediciones: [...x.exploracion.mediciones, m] } }));
  const textoPrediccion = M.prediccion.opciones.find((o) => o.id === p.prediccion.opcion)?.texto;
  const ultimoContraste = useRef(0);
  const Explorador = ui.Explorador;
  const Contraste = ui.Contraste;
  const Propia = ui.ExploracionPropia;
  return (
    <>
      <div className="tarjeta suave">
        <h2>Qué hacer</h2>
        <ol>
          {M.exploracion.instrucciones.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ol>
      </div>
      <div className="tarjeta">
        {Propia ? (
          <Propia
            respuestas={ex.respuestas}
            onResponder={(id, valor) => {
              ce({ respuestas: { ...ex.respuestas, [id]: valor } });
              registrar({ modulo: M.id, paso: 'Exploración', tipo: 'revision', detalle: { situacion: id, herramienta: valor } });
            }}
          />
        ) : (
          <VisorGeoGebra
            configuracion={M.exploracion.geogebra}
            titulo={`Construcción GeoGebra: ${M.titulo}`}
            alternativa={Explorador ? <Explorador onRegistrar={agregar} /> : <p className="texto-suave">Sin explorador alternativo.</p>}
          />
        )}
      </div>
      <div className="rejilla dos">
        <div className="tarjeta">
          <h2>Lo que observo</h2>
          {M.exploracion.preguntasLibre.map((q) => (
            <CampoTexto key={q.id} etiqueta={q.texto} valor={ex.respuestas[q.id] ?? ''} onCambio={(t) => ce({ respuestas: { ...ex.respuestas, [q.id]: t } })} filas={3} />
          ))}
        </div>
        <div className="tarjeta">
          {M.exploracion.campos.length > 0 && (
            <>
              <h2>Mis mediciones</h2>
              <RegistroMedicion campos={M.exploracion.campos} onRegistrar={agregar} />
              {ex.mediciones.length === 0 ? (
                <p className="texto-suave">Aún no registras mediciones.</p>
              ) : (
                <>
                  <div className="desplazable">
                    <table className="tabla-medidas">
                      <thead>
                        <tr>
                          <th>#</th>
                          {M.exploracion.campos.map((c) => (
                            <th key={c.id}>{c.etiqueta}</th>
                          ))}
                          {(ui.columnas?.(ex.mediciones[0]) ?? []).map(([k]) => (
                            <th key={k}>{k}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {ex.mediciones.map((m, i) => (
                          <tr key={i}>
                            <td>{i + 1}</td>
                            {M.exploracion.campos.map((c) => (
                              <td key={c.id}>{formatear(m[c.id] ?? NaN, 2)}</td>
                            ))}
                            {(ui.columnas?.(m) ?? []).map(([k, v]) => (
                              <td key={k}>{v}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
                    Si dos columnas que deberían coincidir difieren en unas centésimas, piensa por qué: ¿con cuántos decimales anotaste los valores?
                  </p>
                  <button type="button" className="boton discreto pequeno" onClick={() => ce({ mediciones: ex.mediciones.slice(0, -1) })}>
                    Quitar la última
                  </button>
                </>
              )}
            </>
          )}
          {M.exploracion.preguntaRelacion && <CampoTexto etiqueta={M.exploracion.preguntaRelacion} valor={ex.relacion} onCambio={(t) => ce({ relacion: t })} />}
        </div>
      </div>
      {M.exploracion.preguntaContraste && (
        <div className="rejilla dos">
          <div className="tarjeta">
            <h2>Contrasta tu predicción</h2>
            {Contraste && M.problema ? (
              <Contraste
                d={M.problema.datos}
                onUsar={(detalle) => {
                  const ahora = Date.now();
                  if (ahora - ultimoContraste.current < 1500) return;
                  ultimoContraste.current = ahora;
                  registrar({ modulo: M.id, paso: 'Exploración', tipo: 'entrada', detalle: { simulacion: JSON.stringify(detalle) } });
                }}
              />
            ) : (
              <p className="texto-suave">Usa lo que observaste en la exploración.</p>
            )}
          </div>
          <div className="tarjeta">
            <p className="texto-suave">
              Tu predicción fue: <strong>{textoPrediccion ?? 'sin predicción registrada'}</strong>
              {p.prediccion.porque && <> — «{p.prediccion.porque}»</>}
            </p>
            <CampoTexto etiqueta={M.exploracion.preguntaContraste} valor={ex.contraste} onCambio={(t) => ce({ contraste: t })} filas={6} />
          </div>
        </div>
      )}
    </>
  );
}

function pistasVistas(eventos: ReturnType<typeof useSesion>['estado']['eventos'], modulo: string, parte: string) {
  return eventos.filter((e) => e.modulo === modulo && e.tipo === 'pista' && e.detalle.parte === parte).length;
}

function ParteDelProblema({
  parte,
  r,
  onCambio,
  datos,
  M,
  registrar,
  eventos,
}: {
  parte: ParteProblema;
  r: RespuestaParte;
  onCambio: (r: RespuestaParte) => void;
  datos: Record<string, number>;
  M: ConfigMision;
  registrar: Registrar;
  eventos: ReturnType<typeof useSesion>['estado']['eventos'];
}) {
  const [revisiones, setRevisiones] = useState<Revision[]>([]);
  const unidades = UNIDADES[parte.magnitud];
  const nombre = M.problema!.partes.length > 1 ? `Parte ${parte.id}` : 'El problema';
  return (
    <div className="rejilla explorar" style={{ marginBottom: 16 }}>
      <div className="tarjeta">
        <h2>{nombre}</h2>
        <p>{parte.enunciado}</p>
        {parte.eleccionHerramienta && (
          <div className="campo" style={{ maxWidth: 360 }}>
            <label htmlFor={`herr-${parte.id}`}>¿Qué herramienta usarás? (explícalo en la justificación)</label>
            <select id={`herr-${parte.id}`} value={r.herramienta} onChange={(e) => onCambio({ ...r, herramienta: e.target.value })}>
              <option value="">Elegir…</option>
              {HERRAMIENTAS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.texto}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="fila">
          <div className="campo">
            <label htmlFor={`val-${parte.id}`}>{parte.etiqueta}</label>
            <input id={`val-${parte.id}`} type="text" inputMode="decimal" autoComplete="off" placeholder="Ej.: 3,25" value={r.valor} onChange={(e) => onCambio({ ...r, valor: e.target.value })} />
          </div>
          {unidades.length > 0 ? (
            <div className="campo" style={{ flex: '0 1 150px' }}>
              <label htmlFor={`uni-${parte.id}`}>Unidad</label>
              <select id={`uni-${parte.id}`} value={r.unidad} onChange={(e) => onCambio({ ...r, unidad: e.target.value })}>
                <option value="">Elegir…</option>
                {unidades.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        {parte.decision && (
          <fieldset>
            <legend>{parte.decision.pregunta}</legend>
            {parte.decision.opciones.map((o) => (
              <label className="opcion" key={o.id}>
                <input type="radio" name={`decision-${parte.id}`} checked={r.opcion === o.id} onChange={() => onCambio({ ...r, opcion: o.id })} />
                {o.texto}
              </label>
            ))}
          </fieldset>
        )}
        <button
          type="button"
          className="boton secundario"
          onClick={() => {
            const rv = MATEMATICA[M.id].revisar(parte, r, datos);
            setRevisiones(rv);
            registrar({
              modulo: M.id,
              paso: 'Problema',
              tipo: 'revision',
              detalle: { parte: parte.id, valor: r.valor, unidad: r.unidad, opcion: r.opcion, herramienta: r.herramienta, codigos: rv.map((x) => x.codigo).join(',') },
            });
          }}
        >
          Revisar {nombre === 'El problema' ? 'mi resultado' : `la parte ${parte.id}`}
        </button>
        {revisiones.map((rv, i) => (
          <MensajeRevision key={i} revision={rv} />
        ))}
      </div>
      <div>
        <PistaGraduada
          titulo={`Pistas para ${nombre === 'El problema' ? 'el problema' : `la parte ${parte.id}`}`}
          pistas={parte.pistas}
          reveladasIniciales={pistasVistas(eventos, M.id, parte.id)}
          onSolicitar={(nivel) => registrar({ modulo: M.id, paso: 'Problema', tipo: 'pista', detalle: { parte: parte.id, nivel } })}
        />
      </div>
    </div>
  );
}

function PasoProblema({ p, cambiar, M, registrar, eventos }: PropsPaso & { eventos: ReturnType<typeof useSesion>['estado']['eventos'] }) {
  const pr = M.problema!;
  const prob = p.problema;
  const cp = (c: Partial<typeof prob>) => cambiar((x) => ({ ...x, problema: { ...x.problema, ...c } }));
  return (
    <>
      <Situacion M={M} />
      <div className="tarjeta">
        <h2>Tu esquema</h2>
        <p>Representa la situación con las medidas que conoces y lo que buscas. Puedes dibujar o describirlo con palabras.</p>
        <div className="rejilla dos">
          <LienzoDibujo inicial={prob.dibujo} etiqueta="Esquema de la situación" onGuardar={(png) => cp({ dibujo: png })} />
          <CampoTexto
            etiqueta="O describe tu esquema con palabras"
            ayuda="Qué datos conoces, dónde están los ángulos y qué buscas."
            valor={prob.esquemaTexto}
            onCambio={(v) => cp({ esquemaTexto: v })}
            filas={7}
          />
        </div>
        {FUNCIONES.fotoCuaderno && <p>Adjuntar foto del cuaderno.</p>}
      </div>
      {pr.partes.map((parte) => (
        <ParteDelProblema
          key={parte.id}
          parte={parte}
          r={prob.respuestas[parte.id] ?? respuestaVacia()}
          onCambio={(r) => cambiar((x) => ({ ...x, problema: { ...x.problema, respuestas: { ...x.problema.respuestas, [parte.id]: r } } }))}
          datos={pr.datos}
          M={M}
          registrar={registrar}
          eventos={eventos}
        />
      ))}
      {M.preguntaInterpretacion && (
        <div className="tarjeta">
          <h2>¿Qué significa tu resultado?</h2>
          <CampoTexto etiqueta={M.preguntaInterpretacion} valor={p.interpretacion} onCambio={(v) => cambiar((x) => ({ ...x, interpretacion: v }))} filas={3} />
        </div>
      )}
      {pr.preguntaDecision && (
        <div className="tarjeta">
          <h2>Tu recomendación</h2>
          <CampoTexto etiqueta={pr.preguntaDecision} valor={prob.decision} onCambio={(v) => cp({ decision: v })} filas={4} />
        </div>
      )}
    </>
  );
}

function PasoPreguntas({
  p,
  cambiar,
  preguntas,
  campo,
  intro,
}: PropsPaso & { preguntas: { id: string; texto: string }[]; campo: 'justificacion' | 'reflexion'; intro: string }) {
  return (
    <div className="tarjeta">
      <p>{intro}</p>
      {preguntas.map((q) => (
        <CampoTexto
          key={q.id}
          etiqueta={q.texto}
          valor={p[campo][q.id] ?? ''}
          onCambio={(v) => cambiar((x) => ({ ...x, [campo]: { ...x[campo], [q.id]: v } }))}
          filas={q.id === 'pasos' ? 6 : 3}
        />
      ))}
    </div>
  );
}

function PasoComprobacion({ p, cambiar, M, registrar }: PropsPaso) {
  const c = p.comprobacion;
  const ui = UI[M.id];
  const d = M.problema!.datos;
  const lineas = MATEMATICA[M.id].inversa(d, p.problema.respuestas);
  const ultimaSim = useRef(0);
  const Comprobacion = ui.Comprobacion;
  return (
    <>
      <div className="tarjeta suave">
        <h2>Comprobación con tus resultados</h2>
        {lineas.length ? (
          <ul>
            {lineas.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">Aún no hay resultados escritos en el paso 5.</p>
        )}
        <p className="texto-suave" style={{ fontSize: '0.9rem' }}>
          ¿Los valores que deberían coincidir se parecen? Si no, ¿qué revisarías?
        </p>
      </div>
      {Comprobacion && (
        <div className="rejilla dos">
          <div className="tarjeta">
            <h2>Simulación</h2>
            {ui.textoComprobacion && <p>{ui.textoComprobacion}</p>}
            <Comprobacion
              d={d}
              respuestas={p.problema.respuestas}
              onUsar={(detalle) => {
                const ahora = Date.now();
                if (ahora - ultimaSim.current < 1500) return;
                ultimaSim.current = ahora;
                registrar({ modulo: M.id, paso: 'Comprobación', tipo: 'entrada', detalle: { simulacion: JSON.stringify(detalle) } });
              }}
            />
          </div>
          <div className="tarjeta">
            <CampoTexto
              etiqueta="¿Qué muestra la simulación con tus resultados? ¿Confirma tu cálculo o te hace revisarlo?"
              valor={c.simulacion}
              onCambio={(v) => cambiar((x) => ({ ...x, comprobacion: { ...x.comprobacion, simulacion: v } }))}
              filas={6}
            />
          </div>
        </div>
      )}
      <div className="tarjeta">
        <fieldset>
          <legend>Marca lo que revisaste</legend>
          {M.comprobacion.map((m) => (
            <label className="opcion" key={m.id}>
              <input
                type="checkbox"
                checked={Boolean(c.marcas[m.id])}
                onChange={(e) => cambiar((x) => ({ ...x, comprobacion: { ...x.comprobacion, marcas: { ...x.comprobacion.marcas, [m.id]: e.target.checked } } }))}
              />
              {m.texto}
            </label>
          ))}
        </fieldset>
        <CampoTexto
          etiqueta="¿Encontraste algo para corregir? ¿Qué hiciste?"
          ayuda="Si corregiste, vuelve al paso 5 (Problema) con la barra de pasos."
          valor={c.nota}
          onCambio={(v) => cambiar((x) => ({ ...x, comprobacion: { ...x.comprobacion, nota: v } }))}
          filas={3}
        />
      </div>
    </>
  );
}

export { formatearDato };

function PasoEjercicios({ p, cambiar, M, registrar }: PropsPaso) {
  const ejercicios = M.ejercicios ?? [];
  return (
    <>
      <div className="tarjeta">
        <p>
          Antes del reto, practica con {ejercicios.length} ejercicios que van de menos a más exigentes. Revisa cada uno: si algo no
          cuadra, la plataforma te dice qué revisar, sin darte la respuesta.
        </p>
      </div>
      {ejercicios.map((e, i) => (
        <TarjetaEjercicio key={e.id} e={e} i={i} p={p} cambiar={cambiar} registrar={registrar} M={M} />
      ))}
    </>
  );
}

function TarjetaEjercicio({ e, i, p, cambiar, registrar, M }: { e: Ejercicio; i: number } & Omit<PropsPaso, 'modulo'>) {
  const r = p.ejercicios[e.id] ?? { valor: '', unidad: '', opcion: '', intentos: [], resultado: '' };
  const [mensaje, setMensaje] = useState<{ tipo: string; texto: string } | null>(null);
  const guardar = (cambio: Partial<typeof r>) => cambiar((x) => ({ ...x, ejercicios: { ...x.ejercicios, [e.id]: { ...r, ...x.ejercicios[e.id], ...cambio } } }));
  const titulo = `Ejercicio ${i + 1} · ${NIVELES[e.nivel]}`;
  if (e.tipo === 'opcion') {
    const elegida = e.opciones.find((o) => o.id === r.opcion);
    return (
      <fieldset className="tarjeta" data-ejercicio={e.id}>
        <legend>
          <strong>{titulo}</strong>
        </legend>
        <p>{e.enunciado}</p>
        {e.opciones.map((o) => (
          <label key={o.id} className="opcion">
            <input
              type="radio"
              name={`ej-${M.id}-${e.id}`}
              checked={r.opcion === o.id}
              onChange={() => {
                guardar({ opcion: o.id, intentos: [...r.intentos, o.id], resultado: o.pertinente ? 'coherente' : 'revisar' });
                registrar({ modulo: M.id, paso: 'Ejercicios', tipo: 'ejercicio', detalle: { ejercicio: e.id, opcion: o.id, pertinente: o.pertinente } });
              }}
            />
            {o.texto}
          </label>
        ))}
        {elegida && <Aviso tipo={elegida.pertinente ? 'ok' : 'revisar'}>{elegida.retro}</Aviso>}
      </fieldset>
    );
  }
  const def = CALCULOS[e.calculo];
  const unidades = def.magnitud === 'conteo' ? [] : UNIDADES[def.magnitud];
  return (
    <section className="tarjeta" data-ejercicio={e.id} aria-label={titulo}>
      <h3>{titulo}</h3>
      <p>{e.enunciado}</p>
      <div className="acciones" style={{ alignItems: 'flex-end' }}>
        <div className="campo" style={{ margin: 0 }}>
          <label htmlFor={`ej-${e.id}-v`}>{e.etiqueta}</label>
          <input id={`ej-${e.id}-v`} inputMode="decimal" value={r.valor} onChange={(ev) => guardar({ valor: ev.target.value })} />
        </div>
        {unidades.length > 0 && (
          <div className="campo" style={{ margin: 0 }}>
            <label htmlFor={`ej-${e.id}-u`}>Unidad</label>
            <select id={`ej-${e.id}-u`} value={r.unidad} onChange={(ev) => guardar({ unidad: ev.target.value })}>
              <option value="">Elegir…</option>
              {unidades.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="button"
          className="boton"
          onClick={() => {
            const res = revisarEjercicio(e, r.valor, r.unidad);
            setMensaje({ tipo: res.tipo, texto: res.mensaje });
            guardar({ intentos: [...r.intentos, `${r.valor} ${r.unidad}`.trim()], resultado: res.tipo === 'error_frecuente' ? `error:${res.codigo}` : res.tipo });
            registrar({ modulo: M.id, paso: 'Ejercicios', tipo: 'ejercicio', detalle: { ejercicio: e.id, resultado: res.tipo, ...(res.tipo === 'error_frecuente' ? { error: res.codigo } : {}) } });
          }}
        >
          Revisar ejercicio {i + 1}
        </button>
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo === 'coherente' ? 'ok' : mensaje.tipo === 'incompleto' ? 'info' : 'revisar'}>{mensaje.texto}</Aviso>}
      {!mensaje && r.intentos.length > 0 && <p className="texto-suave">Revisado {r.intentos.length} vez/veces.</p>}
    </section>
  );
}
