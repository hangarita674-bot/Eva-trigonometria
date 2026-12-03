import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MODO, VERSION_EVA } from '../config';
import { claveDemo } from '../demo/demo';
import { obtenerRegistros } from '../datos/proveedores';
import type { RegistroParticipante } from '../seguridad/credenciales';
import type { IdMision } from '../contenido/tipos';
import { MATEMATICA } from '../misiones/matematica';
import { useEffect } from 'react';
import { formatear } from '../matematica/numeros';
import { useContenido } from '../contenido/ContenidoContext';
import { EditorActividades, EnlacesClassroom, RegistroCambios } from './EditorActividades';
import { Aviso } from '../componentes/basicos';
import { Evaluacion, useDatosEvaluacion } from '../evaluacion/EvaluacionDocente';
import { Bitacora, ConfigAsistente, Configuracion, PanelPrincipal, Solucionario } from './Secciones';
import { listarRegistros } from '../datos/almacen';
import { descargarJSON, type ArchivoRespaldo } from '../datos/respaldo';
import { PASOS_MISION, type EstadoParticipante } from '../datos/tipos';
import {
  abrirClavePrivada,
  descifrarDeInvestigador,
  type ArchivoClavePrivada,
  type SobreInvestigador,
} from '../seguridad/cripto';

/**
 * Panel docente-investigador.
 *
 * Autenticación en esta etapa (sin servidor): el panel no contiene datos
 * propios. Las respuestas solo se pueden leer con la CLAVE PRIVADA del
 * investigador, guardada en un archivo cifrado con su frase de paso. Ni la
 * clave ni la frase están en el código. Cuando se active el servidor, se
 * añadirá el inicio de sesión institucional (Google) verificado en el servidor.
 */

interface Desbloqueo {
  clave: CryptoKey;
  idClave: string;
  demo: boolean;
}

type Origen = 'este equipo' | 'archivo importado';
interface Dato {
  estado: EstadoParticipante;
  origen: Origen;
}

type Seccion = 'inicio' | 'participantes' | 'respuestas' | 'contenidos' | 'evaluacion' | 'investigacion' | 'asistente' | 'configuracion';
const SECCIONES: [Seccion, string][] = [
  ['inicio', 'Panel principal'],
  ['participantes', 'Participantes'],
  ['respuestas', 'Respuestas de misiones'],
  ['contenidos', 'Gestión de contenidos'],
  ['evaluacion', 'Evaluación A y B'],
  ['investigacion', 'Investigación (IBD)'],
  ['asistente', 'Guía Matemática'],
  ['configuracion', 'Configuración'],
];

export function PanelDocente() {
  const [desb, setDesb] = useState<Desbloqueo | null>(null);
  return (
    <>
      <header className="cabecera">
        <Link to="/" className="marca">
          EVA Trigonometría aplicada
          <small>Panel docente-investigador</small>
        </Link>
        {desb && (
          <button type="button" className="boton secundario pequeno" onClick={() => setDesb(null)}>
            Bloquear panel
          </button>
        )}
      </header>
      {desb ? <Panel desb={desb} /> : <PantallaDesbloqueo onListo={setDesb} />}
    </>
  );
}

function PantallaDesbloqueo({ onListo }: { onListo: (d: Desbloqueo) => void }) {
  const [archivo, setArchivo] = useState<ArchivoClavePrivada | null>(null);
  const [nombre, setNombre] = useState('');
  const [frase, setFrase] = useState('');
  const [msg, setMsg] = useState<{ t: 'error' | 'info'; m: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function leerArchivo(f: File) {
    try {
      const j = JSON.parse(await f.text());
      if (j.formato !== 'EVA-clave-privada-v1') throw new Error();
      setArchivo(j);
      setNombre(f.name);
      setMsg(null);
    } catch {
      setMsg({ t: 'error', m: 'Ese archivo no es una clave privada de la plataforma.' });
    }
  }

  async function usarDemo() {
    setOcupado(true);
    try {
      const c = await claveDemo();
      onListo({ clave: c.privada, idClave: c.publica.idClave, demo: true });
    } catch (e) {
      setMsg({ t: 'error', m: `No se pudo abrir la clave de demostración de este navegador (${e instanceof Error ? e.message : e}).` });
    } finally {
      setOcupado(false);
    }
  }

  async function desbloquear(e: FormEvent) {
    e.preventDefault();
    if (!archivo) return;
    setOcupado(true);
    setMsg({ t: 'info', m: 'Abriendo la clave…' });
    try {
      if (MODO === 'demo' && !archivo.demo) {
        throw new Error('En modo demostración solo se admite la clave de demostración.');
      }
      const clave = await abrirClavePrivada(archivo, frase);
      onListo({ clave, idClave: archivo.idClave, demo: archivo.demo });
    } catch (err) {
      setMsg({ t: 'error', m: err instanceof Error ? err.message : 'No se pudo abrir la clave.' });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="estrecho" id="contenido">
      <form className="tarjeta" onSubmit={desbloquear}>
        <h1>Desbloquear el panel</h1>
        <p>
          Las respuestas están cifradas. Para leerlas necesitas tu archivo de clave privada y su frase de paso. Ninguno de los dos
          está en el código de la plataforma ni se envía a ningún lugar.
        </p>
        <div className="campo">
          <label htmlFor="archivo-clave">Archivo de clave privada</label>
          <input id="archivo-clave" type="file" accept=".json,application/json" onChange={(e) => e.target.files?.[0] && void leerArchivo(e.target.files[0])} />
          {nombre && <p className="texto-suave">Cargado: {nombre}</p>}
        </div>
        <div className="campo">
          <label htmlFor="frase">Frase de paso</label>
          <input id="frase" type="password" autoComplete="off" value={frase} onChange={(e) => setFrase(e.target.value)} />
        </div>
        <div aria-live="polite">{msg && <Aviso tipo={msg.t === 'error' ? 'error' : 'info'}>{msg.m}</Aviso>}</div>
        <div className="acciones">
          <button className="boton" type="submit" disabled={!archivo || !frase || ocupado}>
            Desbloquear
          </button>
          {MODO === 'demo' && (
            <button className="boton secundario" type="button" onClick={() => void usarDemo()}>
              Abrir con la clave de demostración de este navegador
            </button>
          )}
        </div>
      </form>
      <Aviso tipo="revisar">
        <strong>Límite de esta etapa:</strong> sin servidor, cualquiera puede abrir esta página, pero sin la clave privada no ve ningún
        dato. La autenticación institucional verificada en un servidor queda pendiente de tu revisión de seguridad.
      </Aviso>
    </main>
  );
}

function Panel({ desb }: { desb: Desbloqueo }) {
  const [datos, setDatos] = useState<Record<string, Dato>>({});
  const [msgs, setMsgs] = useState<string[]>([]);
  const [pestana, setPestana] = useState<Seccion>('inicio');
  const evaluacion = useDatosEvaluacion();
  const { actividades } = useContenido();
  const [seleccion, setSeleccion] = useState<string>('');

  function incorporar(estado: EstadoParticipante, origen: Origen, acc: Record<string, Dato>) {
    const previo = acc[estado.codigo];
    if (!previo || previo.estado.actualizado < estado.actualizado) acc[estado.codigo] = { estado, origen };
  }

  async function abrirSobre(sobre: SobreInvestigador): Promise<EstadoParticipante> {
    if (sobre.idClave !== desb.idClave) {
      throw new Error(`se cifró con otra clave (${sobre.idClave})`);
    }
    return descifrarDeInvestigador<EstadoParticipante>(desb.clave, sobre);
  }

  async function recolectarEquipo() {
    const regs = await listarRegistros();
    const acc = { ...datos };
    const log: string[] = [];
    let ok = 0;
    for (const r of regs) {
      try {
        incorporar(await abrirSobre(r.paraInvestigador), 'este equipo', acc);
        ok++;
      } catch (e) {
        log.push(`${r.codigo}: ${e instanceof Error ? e.message : 'error'}`);
      }
    }
    setDatos(acc);
    setMsgs([`Este equipo: ${ok} registro(s) leído(s) de ${regs.length}.`, ...log]);
  }

  async function importar(files: FileList) {
    const acc = { ...datos };
    const log: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const j = JSON.parse(await f.text()) as ArchivoRespaldo;
        if (j.formato !== 'EVA-respaldo-v1') throw new Error('no es un respaldo de la plataforma');
        const est = await abrirSobre(j.sobre);
        if (est.codigo !== j.codigo) throw new Error('el código interno no coincide con el del archivo');
        incorporar(est, 'archivo importado', acc);
        log.push(`${f.name}: importado (${est.codigo}).`);
      } catch (e) {
        log.push(`${f.name}: no importado, ${e instanceof Error ? e.message : 'error'}.`);
      }
    }
    setDatos(acc);
    setMsgs(log);
  }

  const [registros, setRegistros] = useState<RegistroParticipante[]>([]);
  useEffect(() => {
    void obtenerRegistros().then(setRegistros).catch(() => setRegistros([]));
  }, []);
  const lista = useMemo(() => {
    const codigos = new Set([...registros.map((r) => r.codigo), ...Object.keys(datos)]);
    return [...codigos].sort().map((codigo) => ({ codigo, r: registros.find((x) => x.codigo === codigo), d: datos[codigo] }));
  }, [datos, registros]);

  const estados = Object.values(datos).map((d) => d.estado);
  const ir = (s: string) => setPestana(s as Seccion);
  return (
    <div className="panel-docente">
      <nav className="menu-panel" aria-label="Secciones del panel docente">
        {SECCIONES.map(([id, t]) => (
          <button key={id} type="button" aria-current={pestana === id ? 'page' : undefined} onClick={() => setPestana(id)}>
            {t}
          </button>
        ))}
      </nav>
      <main id="contenido">
      <h1>{SECCIONES.find(([id]) => id === pestana)?.[1]}</h1>
      {desb.demo && <Aviso tipo="demo">Clave de demostración: solo puede abrir datos ficticios.</Aviso>}

      {pestana === 'inicio' && <PanelPrincipal estados={estados} evaluacion={evaluacion} irA={ir} />}
      {pestana === 'participantes' && (
        <>
      <div className="tarjeta">
          <h2>Reunir respuestas</h2>
          <p>
            Las respuestas se leen <strong>en este navegador</strong> con tu clave privada. No se suben a ningún servidor.
          </p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => void recolectarEquipo()}>
              Leer las respuestas guardadas en este equipo
            </button>
            <label className="boton secundario" style={{ marginBottom: 0 }}>
              Importar respaldos (.json)
              <input type="file" accept=".json,application/json" multiple className="oculto-visual" onChange={(e) => e.target.files && void importar(e.target.files)} />
            </label>
            <button
              type="button"
              className="boton secundario"
              disabled={!Object.keys(datos).length}
              onClick={() =>
                descargarJSON(`actividades-formativas-${MODO === 'demo' ? 'DEMO-' : ''}${new Date().toISOString().slice(0, 10)}.json`, {
                  formato: 'EVA-exportacion-v1',
                  modo: MODO,
                  advertencia: MODO === 'demo' ? 'DATOS FICTICIOS DE DEMOSTRACIÓN. No usar como datos de investigación.' : undefined,
                  versionEva: VERSION_EVA,
                  exportado: new Date().toISOString(),
                  participantes: Object.values(datos).map((d) => d.estado),
                })
              }
            >
              Exportar JSON
            </button>
          </div>
          <div aria-live="polite">
            {msgs.length > 0 && (
              <ul className="texto-suave" style={{ fontSize: '0.9rem' }}>
                {msgs.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
  
          <div className="tarjeta" role="tabpanel">
          <h2>Participantes</h2>
          <div className="desplazable">
          <table className="datos">
            <thead>
              <tr>
                <th>Código</th>
                <th>Tipo</th>
                <th>Familiarización</th>
                <th>Pasos completos por misión</th>
                <th>Última actividad</th>
                <th>Origen</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map(({ codigo, r, d }) => {
                const resumen = d
                  ? Object.entries(d.estado.misiones)
                      .map(([id, x]) => `${id}: ${x?.completados.filter(Boolean).length ?? 0}/${PASOS_MISION.length}`)
                      .join(' · ') || 'sin misiones'
                  : null;
                return (
                  <tr key={codigo}>
                    <td className="mono">{codigo}</td>
                    <td>{r ? (r.tipo === 'reserva' ? 'Reserva' : 'Participante') : 'De un respaldo'}</td>
                    <td>{d ? (d.estado.familiarizacion.completada ? 'Hecha' : 'Pendiente') : '—'}</td>
                    <td>{resumen ?? '—'}</td>
                    <td>{d ? new Date(d.estado.actualizado).toLocaleString('es-CO') : 'Sin datos'}</td>
                    <td>{d?.origen ?? '—'}</td>
                    <td>
                      {d && (
                        <button
                          type="button"
                          className="boton discreto pequeno"
                          onClick={() => {
                            setSeleccion(codigo);
                            setPestana('respuestas');
                          }}
                        >
                          Ver
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <p className="texto-suave" style={{ fontSize: '0.88rem', marginTop: 12 }}>
            «—» significa que no hay datos leídos de este participante en este navegador, no que no haya trabajado.
          </p>
        </div>
        </>
      )}
      {pestana === 'respuestas' && (
        <div className="tarjeta" role="tabpanel">
          <h2>Respuestas por misión</h2>
          <div className="campo" style={{ maxWidth: 320 }}>
            <label htmlFor="sel-part">Participante</label>
            <select id="sel-part" value={seleccion} onChange={(e) => setSeleccion(e.target.value)}>
              <option value="">Elegir…</option>
              {Object.keys(datos)
                .sort()
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>
          {seleccion && datos[seleccion] ? <VistaRespuestas e={datos[seleccion].estado} /> : <p className="texto-suave">Primero reúne respuestas y elige un participante.</p>}
        </div>
      )}

      {pestana === 'contenidos' && (
        <>
          <EditorActividades />
          <Solucionario />
        </>
      )}
      {pestana === 'evaluacion' && <Evaluacion datos={evaluacion} />}
      {pestana === 'investigacion' && (
        <>
          <Bitacora />
          <RegistroCambios historial={actividades?.historial ?? []} />
        </>
      )}
      {pestana === 'asistente' && <ConfigAsistente estados={estados} />}
      {pestana === 'configuracion' && (
        <Configuracion idClave={desb.idClave}>
          <EnlacesClassroom />
        </Configuracion>
      )}
      </main>
    </div>
  );
}

function Respuesta({ etiqueta, valor }: { etiqueta: string; valor: string | undefined | null }) {
  const vacia = !valor || !valor.trim();
  return (
    <div>
      <div className="etiqueta" style={{ marginBottom: 0 }}>{etiqueta}</div>
      <div className={`respuesta-docente ${vacia ? 'vacia' : ''}`}>{vacia ? 'Sin respuesta' : valor}</div>
    </div>
  );
}

function VistaRespuestas({ e }: { e: EstadoParticipante }) {
  const ids = Object.keys(e.misiones) as IdMision[];
  const [id, setId] = useState<IdMision | ''>(ids[0] ?? '');
  if (!ids.length) return <p className="texto-suave">Este participante todavía no ha abierto ninguna misión.</p>;
  return (
    <div>
      <div className="campo" style={{ maxWidth: 320 }}>
        <label htmlFor="sel-mision-resp">Misión</label>
        <select id="sel-mision-resp" value={id} onChange={(ev) => setId(ev.target.value as IdMision)}>
          {ids.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
      {id && <VistaMision e={e} id={id} key={id} />}
    </div>
  );
}

function VistaMision({ e, id }: { e: EstadoParticipante; id: IdMision }) {
  const { mision } = useContenido();
  const M = mision(id);
  const p = e.misiones[id]!;
  const eventos = e.eventos.filter((x) => x.modulo === id);
  if (!M) return null;
  const etiquetaDato = (k: string) => M.situacion.datos.find((d) => d.id === k)?.texto ?? k;
  const opcion = (item: string, k: string) =>
    M.video.comprension.items.find((i) => i.id === item)?.opciones.find((o) => o.id === k)?.texto ?? k;
  const duracion = (b: { inicio: string | null; fin: string | null } | undefined) => {
    if (!b?.inicio) return 'sin iniciar';
    if (!b.fin) return `iniciada ${new Date(b.inicio).toLocaleString('es-CO')}, sin terminar`;
    const min = Math.round((Date.parse(b.fin) - Date.parse(b.inicio)) / 60000);
    return `${min} min entre inicio y cierre (${new Date(b.inicio).toLocaleString('es-CO')} → ${new Date(b.fin).toLocaleString('es-CO')})`;
  };
  const refs = M.problema ? MATEMATICA[id].referencias(M.problema.datos) : [];
  return (
    <div>
      <p className="texto-suave">
        {e.codigo} · modo {e.modo} · {e.sesiones.length} sesión(es) · versiones de la actividad usadas:{' '}
        {p.versionesActividad.length ? p.versionesActividad.join(', ') : 'sin registro'}
      </p>
      <details open>
        <summary>Tiempos por parte (evidencia para el pilotaje)</summary>
        {(M.bloques.length ? M.bloques : []).map((b, k) => (
          <Respuesta key={b.id} etiqueta={`Parte ${k + 1}: ${b.titulo} (estimado ${b.minutos} min)`} valor={duracion(p.partes[b.id])} />
        ))}
        <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
          El tiempo entre inicio y cierre incluye pausas y puede abarcar varias sesiones; es una aproximación, no un tiempo de trabajo efectivo.
        </p>
      </details>
      <details>
        <summary>1. Situación</summary>
        <Respuesta etiqueta="Qué se pregunta" valor={p.situacion.incognita} />
        <Respuesta
          etiqueta="Clasificación de datos"
          valor={Object.entries(p.situacion.datos)
            .map(([k, v]) => `${etiquetaDato(k)}: ${v === 'necesario' ? 'lo necesita' : 'no lo necesita'}`)
            .join('\n')}
        />
        <Respuesta etiqueta="Por qué no necesita un dato" valor={p.situacion.porqueNoNecesario} />
      </details>
      <details>
        <summary>2. Predicción</summary>
        <Respuesta etiqueta="Opción" valor={M.prediccion.opciones.find((o) => o.id === p.prediccion.opcion)?.texto} />
        <Respuesta etiqueta="Por qué" valor={p.prediccion.porque} />
      </details>
      <details>
        <summary>3. Video</summary>
        <Respuesta etiqueta={M.video.preguntaCuriosidad} valor={p.video.curiosidad} />
        <Respuesta etiqueta="Cómo revisó la explicación" valor={p.video.medio} />
        {M.video.comprension.items.map((it) => (
          <Respuesta key={it.id} etiqueta={`${it.pregunta} (opciones elegidas en orden)`} valor={(p.video.intentos[it.id] ?? []).map((o) => opcion(it.id, o)).join(' → ')} />
        ))}
        <Respuesta etiqueta={M.video.comprension.preguntaAbierta} valor={p.video.respuestaAbierta} />
      </details>
      <details>
        <summary>4. Exploración</summary>
        {M.exploracion.preguntasLibre.map((q) => (
          <Respuesta key={q.id} etiqueta={q.texto} valor={p.exploracion.respuestas[q.id]} />
        ))}
        <Respuesta
          etiqueta="Mediciones"
          valor={p.exploracion.mediciones
            .map((m) => (M.exploracion.campos.length ? M.exploracion.campos.map((c) => c.id) : Object.keys(m)).map((k) => `${k} = ${formatear(m[k] ?? NaN, 2)}`).join(' · '))
            .join('\n')}
        />
        <Respuesta etiqueta={M.exploracion.preguntaRelacion} valor={p.exploracion.relacion} />
        <Respuesta etiqueta={M.exploracion.preguntaContraste} valor={p.exploracion.contraste} />
      </details>
      <details>
        <summary>5. Ejercicios</summary>
        {M.ejercicios.map((ej, i) => {
          const r = p.ejercicios[ej.id];
          return (
            <Respuesta
              key={ej.id}
              etiqueta={`Ejercicio ${i + 1} (${ej.tipo === 'opcion' ? 'opción' : 'numérico'})`}
              valor={r && `${ej.tipo === 'opcion' ? `elegida: ${r.opcion}` : `${r.valor} ${r.unidad}`} · revisiones: ${r.intentos.length} · último resultado: ${r.resultado || '—'}`}
            />
          );
        })}
      </details>
      <details>
        <summary>6. Problema</summary>
        <Respuesta etiqueta="Esquema en palabras" valor={p.problema.esquemaTexto} />
        {p.problema.dibujo ? (
          <img src={p.problema.dibujo} alt={`Esquema dibujado por ${e.codigo}`} style={{ maxWidth: '100%', border: '1px solid var(--borde)', borderRadius: 8 }} />
        ) : (
          <Respuesta etiqueta="Dibujo" valor="" />
        )}
        {(M.problema?.partes ?? []).map((pt) => {
          const r = p.problema.respuestas[pt.id];
          const ref = refs.find((x) => x.parte === pt.id);
          return (
            <Respuesta
              key={pt.id}
              etiqueta={`Parte ${pt.id} (último valor escrito; referencia: ${ref ? formatear(ref.valor, ref.unidad === 'bultos' ? 0 : 2) + ' ' + ref.unidad : '—'})`}
              valor={
                r?.valor &&
                `${r.valor} ${r.unidad}${r.opcion ? ` · decisión: ${r.opcion}` : ''}${r.herramienta ? ` · herramienta: ${r.herramienta}` : ''}`
              }
            />
          );
        })}
        <Respuesta etiqueta={M.preguntaInterpretacion || 'Interpretación'} valor={p.interpretacion} />
        <Respuesta etiqueta="Recomendación" valor={p.problema.decision} />
      </details>
      <details>
        <summary>7. Justificación</summary>
        {M.justificacion.map((q) => (
          <Respuesta key={q.id} etiqueta={q.texto} valor={p.justificacion[q.id]} />
        ))}
      </details>
      <details>
        <summary>8. Comprobación</summary>
        <Respuesta etiqueta="Marcas" valor={M.comprobacion.filter((m) => p.comprobacion.marcas[m.id]).map((m) => `✓ ${m.texto}`).join('\n')} />
        <Respuesta etiqueta="Lo que mostró la simulación" valor={p.comprobacion.simulacion} />
        <Respuesta etiqueta="Nota" valor={p.comprobacion.nota} />
      </details>
      <details>
        <summary>9. Reflexión y transferencia</summary>
        {M.reflexion.map((q) => (
          <Respuesta key={q.id} etiqueta={q.texto} valor={p.reflexion[q.id]} />
        ))}
        <Respuesta etiqueta={M.transferencia?.pregunta ?? 'Transferencia'} valor={p.transferencia} />
      </details>
      <details>
        <summary>Modalidad de ayuda (registro para describir la intervención)</summary>
        <Respuesta
          etiqueta="Modalidades disponibles durante la misión"
          valor={['pistas programadas', ...(p.ayuda?.modalidades ?? []).map((m) => (m === 'pistas_y_guia_ia' ? 'Guía con IA' : m === 'pistas_y_guia_simulada' ? 'Guía simulada (demostración)' : 'pistas programadas'))].filter((v, i, a) => a.indexOf(v) === i).join(' · ')}
        />
        <Respuesta
          etiqueta="Uso de la Guía (solo contadores)"
          valor={p.ayuda && `consultas: ${Object.values(p.ayuda.consultas).reduce((s, n) => s + n, 0)} · por nivel 1/2/3: ${p.ayuda.niveles.join('/')} · «continuar sin la Guía»: ${p.ayuda.sinGuia} · bloqueadas: ${p.ayuda.bloqueadas}`}
        />
        <Respuesta etiqueta="Versiones de la actividad usadas" valor={p.versionesActividad.join(', ')} />
      </details>
      <details>
        <summary>Registro de proceso ({eventos.length} eventos)</summary>
        <Aviso tipo="info">
          Contexto para el análisis de diseño. Pistas, revisiones e intentos no son evidencia de aprendizaje ni se convierten en
          puntaje.
        </Aviso>
        <div className="desplazable">
          <table className="datos">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Paso</th>
                <th>Tipo</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {eventos.map((ev, i) => (
                <tr key={i}>
                  <td>{new Date(ev.t).toLocaleTimeString('es-CO')}</td>
                  <td>{ev.paso}</td>
                  <td>{ev.tipo}</td>
                  <td style={{ fontSize: '0.85rem', overflowWrap: 'anywhere' }}>
                    {Object.entries(ev.detalle)
                      .filter(([, v]) => v !== null && v !== '')
                      .map(([k, v]) => `${k}: ${String(v)}`)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
