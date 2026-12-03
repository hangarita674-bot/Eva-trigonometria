/**
 * Secciones nuevas del panel docente: panel principal, bitácora IBD,
 * Guía Matemática, solucionario formativo y configuración.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Aviso } from '../componentes/basicos';
import { guardarBorrador, leerBorrador, useContenido } from '../contenido/ContenidoContext';
import { siguienteVersion, type ConfigMision } from '../contenido/tipos';
import { PASOS_MISION, type EstadoParticipante } from '../datos/tipos';
import { FUNCIONES, MODO, VERSION_EVA } from '../config';
import { MATEMATICA } from '../misiones/matematica';
import { NIVELES, referenciaEjercicio, CALCULOS } from '../misiones/ejercicios';
import { formatear } from '../matematica/numeros';
import { servicioPruebas, servidorConfigurado } from '../servicio';
import { actualizarConfiguracionGuia, leerConfiguracionGuia } from '../servicio/guia';
import { CICLOS, type CicloIBD, type EntradaBitacora, type TipoBitacora } from '../servicio/tipos';
import { descargarTexto, totalIntento } from '../evaluacion/resultados';
import type { useDatosEvaluacion } from '../evaluacion/EvaluacionDocente';
import { DIFICULTADES } from '../../supabase/functions/_shared/consulta';

type DatosEval = ReturnType<typeof useDatosEvaluacion>;

function Indicador({ titulo, valor, detalle }: { titulo: string; valor: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="indicador">
      <span className="texto-suave">{titulo}</span>
      <strong>{valor}</strong>
      {detalle && <small className="texto-suave">{detalle}</small>}
    </div>
  );
}

function Barra({ etiqueta, valor, total }: { etiqueta: string; valor: number; total: number }) {
  const pct = total ? Math.round((valor / total) * 100) : 0;
  return (
    <div className="barra-fila">
      <span>{etiqueta}</span>
      <div className="barra" role="img" aria-label={`${etiqueta}: ${valor} de ${total}`}>
        <div style={{ width: `${pct}%` }} />
      </div>
      <span className="mono">
        {valor}/{total}
      </span>
    </div>
  );
}

export function PanelPrincipal({ estados, evaluacion, irA }: { estados: EstadoParticipante[]; evaluacion: DatosEval; irA: (s: string) => void }) {
  const { actividades } = useContenido();
  const misiones = actividades?.misiones ?? [];
  const [persistente, setPersistente] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersistente).catch(() => setPersistente(null));
  }, []);
  const pendientes = evaluacion.intentos.filter((i) => i.estado === 'entregado' && totalIntento(i.id, evaluacion.calif).confirmadas < 16);
  const alertas: { tipo: 'revisar' | 'info'; texto: string; accion?: [string, string] }[] = [];
  for (const m of misiones) {
    if (m.video.url && m.video.fuente && !m.video.fuente.revisadoPorDocente) alertas.push({ tipo: 'revisar', texto: `Video de «${m.titulo}» pendiente de revisión docente.`, accion: ['contenidos', 'Revisar'] });
    if (!m.video.url) alertas.push({ tipo: 'info', texto: `«${m.titulo}» no tiene video: se muestra la explicación en texto.` });
  }
  if (!servidorConfigurado()) alertas.push({ tipo: 'info', texto: 'Servidor protegido sin configurar: pruebas y Guía funcionan en modo demostración.', accion: ['configuracion', 'Ver estado'] });
  if (persistente === false) alertas.push({ tipo: 'revisar', texto: 'El navegador puede borrar el almacenamiento local si falta espacio. Pide a los estudiantes descargar su respaldo.' });
  const habilitadas = misiones.filter((m) => m.disponible).length;

  return (
    <>
      <div className="indicadores">
        <Indicador titulo="Participantes con datos leídos" valor={estados.length} detalle="en este navegador o importados" />
        <Indicador titulo="Misiones habilitadas" valor={`${habilitadas} de ${misiones.length}`} />
        <Indicador titulo="Pruebas pendientes de calificar" valor={pendientes.length} detalle={<button type="button" className="boton discreto pequeno" onClick={() => irA('evaluacion')}>Abrir evaluación</button>} />
        <Indicador titulo="Pruebas habilitadas ahora" valor={evaluacion.pruebas.filter((p) => p.estado === 'habilitada').map((p) => p.id).join(', ') || 'ninguna'} />
      </div>
      <section className="tarjeta" aria-labelledby="avance">
        <h2 id="avance">Avance por misión</h2>
        {estados.length === 0 ? (
          <p className="texto-suave">Reúne las respuestas en «Participantes» para ver el avance.</p>
        ) : (
          misiones.map((m) => (
            <Barra
              key={m.id}
              etiqueta={`${m.numero}. ${m.titulo}`}
              valor={estados.filter((e) => (e.misiones[m.id]?.completados.filter(Boolean).length ?? 0) === PASOS_MISION.length).length}
              total={estados.length}
            />
          ))
        )}
        <p className="texto-suave" style={{ fontSize: '0.85rem' }}>Barra: participantes con los {PASOS_MISION.length} pasos completos.</p>
      </section>
      <section className="tarjeta" aria-labelledby="alertas">
        <h2 id="alertas">Alertas técnicas y pendientes</h2>
        {alertas.length === 0 ? <p>Sin alertas.</p> : alertas.map((a, i) => (
          <Aviso key={i} tipo={a.tipo}>
            {a.texto}{' '}
            {a.accion && (
              <button type="button" className="boton discreto pequeno" onClick={() => irA(a.accion![0])}>
                {a.accion[1]}
              </button>
            )}
          </Aviso>
        ))}
      </section>
      <section className="tarjeta" aria-labelledby="almac">
        <h2 id="almac">Almacenamiento</h2>
        <ul>
          <li>Respuestas formativas: cifradas en el navegador de cada estudiante (IndexedDB), con respaldo descargable.</li>
          <li>Almacenamiento persistente del navegador: {persistente === null ? 'no informado' : persistente ? 'concedido' : 'no concedido'}.</li>
          <li>Pruebas A y B: {servidorConfigurado() ? 'servidor protegido (Supabase)' : 'modo demostración en este navegador'}.</li>
        </ul>
      </section>
    </>
  );
}

const TIPOS: Record<TipoBitacora, string> = { incidencia: 'Incidencia observada', ajuste: 'Ajuste realizado', observacion: 'Observación', decision: 'Decisión de diseño' };

export function Bitacora() {
  const { actividades } = useContenido();
  const [lista, setLista] = useState<EntradaBitacora[]>([]);
  const [filtro, setFiltro] = useState<'todos' | CicloIBD>('todos');
  const [msg, setMsg] = useState<string | null>(null);
  const vacia = { ciclo: 'ciclo1' as CicloIBD, tipo: 'incidencia' as TipoBitacora, mision: '', descripcion: '', evidencia: '', justificacion: '', versionAnterior: '', versionNueva: '' };
  const [f, setF] = useState(vacia);
  const cargar = async () => setLista(await (await servicioPruebas()).listarBitacora());
  useEffect(() => {
    void cargar();
  }, []);
  const agregar = async () => {
    try {
      await (await servicioPruebas()).agregarBitacora(f);
      setF({ ...vacia, ciclo: f.ciclo });
      await cargar();
      setMsg('Entrada registrada.');
    } catch (e) {
      setMsg(String((e as Error).message));
    }
  };
  const visibles = lista.filter((x) => filtro === 'todos' || x.ciclo === filtro);
  const campo = (id: keyof typeof f, etiqueta: string, filas = 2) => (
    <div className="campo">
      <label htmlFor={`bit-${id}`}>{etiqueta}</label>
      <textarea id={`bit-${id}`} rows={filas} value={f[id]} onChange={(e) => setF({ ...f, [id]: e.target.value })} />
    </div>
  );
  return (
    <>
      <section className="tarjeta" aria-labelledby="bit-nueva">
        <h2 id="bit-nueva">Nueva entrada de la bitácora de diseño</h2>
        <Aviso tipo="info">
          Registra solo lo que efectivamente ocurrió. Las pruebas técnicas del equipo de desarrollo no son evidencia de campo ni validación de expertos.
        </Aviso>
        <div className="rejilla-guia">
          <div className="campo">
            <label htmlFor="bit-ciclo">Momento</label>
            <select id="bit-ciclo" value={f.ciclo} onChange={(e) => setF({ ...f, ciclo: e.target.value as CicloIBD })}>
              {Object.entries(CICLOS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="bit-tipo">Tipo</label>
            <select id="bit-tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoBitacora })}>
              {Object.entries(TIPOS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="bit-mision">Misión</label>
            <select id="bit-mision" value={f.mision} onChange={(e) => setF({ ...f, mision: e.target.value })}>
              <option value="">General</option>
              {(actividades?.misiones ?? []).map((m) => (
                <option key={m.id} value={m.id}>{m.titulo}</option>
              ))}
            </select>
          </div>
        </div>
        {campo('descripcion', 'Qué ocurrió o qué se decidió')}
        {campo('evidencia', 'Evidencia que lo sustenta (registro, producción, observación)')}
        {campo('justificacion', 'Justificación pedagógica')}
        <div className="rejilla-guia">
          {campo('versionAnterior', 'Versión anterior', 1)}
          {campo('versionNueva', 'Versión nueva', 1)}
        </div>
        <button type="button" className="boton" disabled={!f.descripcion.trim()} onClick={agregar}>
          Registrar en la bitácora
        </button>
        {msg && <p role="status">{msg}</p>}
      </section>
      <section className="tarjeta" aria-labelledby="bit-lista">
        <h2 id="bit-lista">Bitácora</h2>
        <div className="acciones">
          <div className="campo" style={{ margin: 0 }}>
            <label htmlFor="bit-filtro">Mostrar</label>
            <select id="bit-filtro" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
              <option value="todos">Todos los momentos</option>
              {Object.entries(CICLOS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <button type="button" className="boton secundario" disabled={!lista.length}
            onClick={() => descargarTexto(`bitacora-ibd-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ formato: 'EVA-bitacora-v1', modo: MODO, entradas: lista }, null, 2), 'application/json')}>
            Exportar bitácora
          </button>
        </div>
        {visibles.length === 0 ? <p className="texto-suave">Sin entradas.</p> : (
          <div className="desplazable">
            <table className="datos">
              <thead><tr><th>Fecha</th><th>Momento</th><th>Tipo</th><th>Misión</th><th>Descripción</th><th>Evidencia y justificación</th><th>Versiones</th></tr></thead>
              <tbody>
                {visibles.map((x) => (
                  <tr key={x.id}>
                    <td>{new Date(x.creadoEn).toLocaleDateString('es-CO')}</td>
                    <td>{CICLOS[x.ciclo]}</td>
                    <td>{TIPOS[x.tipo]}</td>
                    <td>{x.mision || 'General'}</td>
                    <td>{x.descripcion}</td>
                    <td>{x.evidencia}{x.justificacion && <><br /><em>{x.justificacion}</em></>}</td>
                    <td>{x.versionAnterior || '—'} → {x.versionNueva || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/** Configuración de Guía Matemática por misión (se guarda como borrador de actividades). */
export function ConfigAsistente({ estados }: { estados: EstadoParticipante[] }) {
  const { actividades } = useContenido();
  const [borrador, setBorrador] = useState(() => MODO === 'demo' ? leerBorrador() ?? actividades : null);
  const [msg, setMsg] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (MODO !== 'real' || !actividades) return;
    let vigente = true;
    void leerConfiguracionGuia().then((config) => {
      if (vigente) setBorrador({
        ...actividades, misiones: actividades.misiones.map((m) => ({ ...m, asistente: config.get(m.id) ?? m.asistente })),
      });
    }).catch(() => { if (vigente) setMsg('No se pudo cargar la configuración desde Supabase.'); });
    return () => { vigente = false; };
  }, [actividades]);
  if (!borrador) return <Aviso tipo={msg ? 'error' : 'info'}>{msg ?? 'Cargando configuración de la Guía…'}</Aviso>;
  const cambiar = (id: string, cambio: Partial<ConfigMision['asistente']>) =>
    setBorrador({ ...borrador, misiones: borrador.misiones.map((m) => (m.id === id ? { ...m, asistente: { ...m.asistente, ...cambio } } : m)) });
  const guardar = async () => {
    if (MODO === 'real') {
      setGuardando(true);
      try {
        await actualizarConfiguracionGuia(borrador.misiones);
        setMsg('Configuración guardada en Supabase.');
      } catch (e) {
        setMsg(e instanceof Error ? e.message : 'No se pudo guardar la configuración.');
      } finally {
        setGuardando(false);
      }
      return;
    }
    const ahora = new Date().toISOString();
    const original = actividades!;
    const cambiadas = borrador.misiones.filter((m) => JSON.stringify(m.asistente) !== JSON.stringify(original.misiones.find((o) => o.id === m.id)?.asistente));
    const nuevo = {
      ...borrador,
      misiones: borrador.misiones.map((m) => (cambiadas.includes(m) ? { ...m, version: siguienteVersion(m.version) } : m)),
      historial: [
        ...borrador.historial,
        ...cambiadas.map((m) => ({
          fecha: ahora, mision: m.id, ciclo: m.ciclo, versionAnterior: m.version, versionNueva: siguienteVersion(m.version), campos: ['asistente'],
          evidencia: 'Configuración docente de la Guía Matemática.', modificacion: `Guía ${m.asistente.activo ? 'activada' : 'desactivada'}, nivel máximo ${m.asistente.nivelMaximo}, límite ${m.asistente.limite}.`,
          justificacion: 'Ajuste de la modalidad de ayuda disponible en la misión.',
        })),
      ],
    };
    guardarBorrador(nuevo);
    setBorrador(nuevo);
    setMsg(cambiadas.length ? `Guardado en el borrador (${cambiadas.length} misión/es, versión nueva registrada). Publícalo desde «Contenidos».` : 'No hay cambios.');
  };
  const totales = (id: string) => {
    const reg = estados.map((e) => e.misiones[id as ConfigMision['id']]?.ayuda).filter(Boolean);
    const consultas = reg.reduce((s, a) => s + Object.values(a!.consultas).reduce((x, y) => x + y, 0), 0);
    const porTipo: Record<string, number> = {};
    for (const a of reg) for (const [k, v] of Object.entries(a!.consultas)) porTipo[k] = (porTipo[k] ?? 0) + v;
    return {
      usaron: reg.filter((a) => Object.values(a!.consultas).some((v) => v > 0)).length,
      consultas,
      sinGuia: reg.reduce((s, a) => s + a!.sinGuia, 0),
      bloqueadas: reg.reduce((s, a) => s + a!.bloqueadas, 0),
      niveles: [0, 1, 2].map((i) => reg.reduce((s, a) => s + a!.niveles[i], 0)),
      porTipo,
    };
  };
  return (
    <>
      <section className="tarjeta" aria-labelledby="guia-cfg">
        <h2 id="guia-cfg">Guía Matemática</h2>
        <Aviso tipo="demo">
          {MODO === 'real'
            ? 'Guía gratuita con pistas programadas. Supabase aplica los límites por misión.'
            : 'Modo demostración: respuestas programadas, rotuladas como simulación. No se conecta con ningún proveedor de IA.'}
        </Aviso>
        <p className="texto-suave">
          La Guía nunca aparece en las pruebas A y B, no recibe texto escrito por el estudiante ni su código, y no califica. Aquí se configura por
          misión. {MODO === 'real' ? 'Los cambios se aplican al volver a abrir la actividad.' : 'El cambio queda como versión nueva en el registro de cambios.'}
        </p>
        <div className="desplazable">
          <table className="datos">
            <thead><tr><th>Misión</th><th>Activa</th><th>Nivel máximo de pista</th><th>Consultas por estudiante</th><th>Indicaciones pedagógicas</th></tr></thead>
            <tbody>
              {borrador.misiones.map((m) => (
                <tr key={m.id}>
                  <td>{m.numero}. {m.titulo}</td>
                  <td>
                    <label className="opcion">
                      <input type="checkbox" checked={m.asistente.activo} onChange={(e) => cambiar(m.id, { activo: e.target.checked })} aria-label={`Guía activa en ${m.titulo}`} />
                      {m.asistente.activo ? 'Sí' : 'No'}
                    </label>
                  </td>
                  <td>
                    <select aria-label={`Nivel máximo en ${m.titulo}`} value={m.asistente.nivelMaximo} onChange={(e) => cambiar(m.id, { nivelMaximo: Number(e.target.value) as 1 | 2 | 3 })}>
                      <option value={1}>1 · Solo preguntas</option>
                      <option value={2}>2 · Qué revisar</option>
                      <option value={3}>3 · Ejemplo con otros números</option>
                    </select>
                  </td>
                  <td>
                    <input type="number" min={1} max={100} aria-label={`Límite de consultas en ${m.titulo}`} value={m.asistente.limite} onChange={(e) => cambiar(m.id, { limite: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })} style={{ width: 80 }} />
                  </td>
                  <td>
                    <textarea aria-label={`Indicaciones en ${m.titulo}`} rows={2} maxLength={800} value={m.asistente.indicaciones} onChange={(e) => cambiar(m.id, { indicaciones: e.target.value })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button" className="boton" disabled={guardando} onClick={() => void guardar()}>Guardar configuración de la Guía</button>
        {msg && <p role="status">{msg}</p>}
      </section>
      <section className="tarjeta" aria-labelledby="guia-uso">
        <h2 id="guia-uso">Indicadores de uso (sin conversaciones)</h2>
        <p className="texto-suave">
          Contadores tomados de las respuestas reunidas en «Participantes». No se guardan los textos de la Guía ni lo que escribió el estudiante.
        </p>
        <div className="desplazable">
          <table className="datos">
            <thead><tr><th>Misión</th><th>Estudiantes que la usaron</th><th>Consultas</th><th>Por nivel (1/2/3)</th><th>«Continuar sin la Guía»</th><th>Bloqueadas por control de datos</th><th>Tipo más frecuente</th></tr></thead>
            <tbody>
              {borrador.misiones.map((m) => {
                const t = totales(m.id);
                const top = Object.entries(t.porTipo).sort((a, b) => b[1] - a[1])[0];
                return (
                  <tr key={m.id}>
                    <td>{m.titulo}</td>
                    <td>{t.usaron} de {estados.length}</td>
                    <td>{t.consultas}</td>
                    <td>{t.niveles.join(' / ')}</td>
                    <td>{t.sinGuia}</td>
                    <td>{t.bloqueadas}</td>
                    <td>{top ? `${DIFICULTADES[top[0] as keyof typeof DIFICULTADES] ?? top[0]} (${top[1]})` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
          Límite de solicitudes y errores del servicio real: se consultan en el servidor (tabla de uso agregado) cuando esté configurado.
        </p>
      </section>
    </>
  );
}

/** Solucionario de las actividades FORMATIVAS (no incluye pruebas A y B). */
export function Solucionario() {
  const { actividades } = useContenido();
  const misiones = actividades?.misiones ?? [];
  const texto = () =>
    misiones
      .map((m) => {
        const d = m.problema?.datos ?? {};
        const lineas = [`# ${m.numero}. ${m.titulo} (versión ${m.version})`, '', '## Ejercicios progresivos'];
        m.ejercicios.forEach((e, i) => {
          if (e.tipo === 'numerico') {
            const r = referenciaEjercicio(e);
            lineas.push(`${i + 1}. [${NIVELES[e.nivel]}] ${r.expresion} ≈ ${formatear(r.valor, 2)} ${r.unidad} (se acepta ± ${formatear(Math.max(e.tolerancia, r.valor * 0.005), 2)}). Errores frecuentes: ${Object.keys(CALCULOS[e.calculo].errores).join(', ')}.`);
          } else lineas.push(`${i + 1}. [${NIVELES[e.nivel]}] Opción pertinente: ${e.opciones.find((o) => o.pertinente)?.texto}`);
        });
        lineas.push('', '## Reto contextualizado');
        for (const r of MATEMATICA[m.id].referencias(d)) lineas.push(`Parte ${r.parte} · ${r.etiqueta}: ${r.calculo} ≈ ${formatear(r.valor, 2)} ${r.unidad}`);
        const dec = MATEMATICA[m.id].decisiones(d);
        if (Object.keys(dec).length) lineas.push(`Decisiones: ${Object.entries(dec).map(([k, v]) => `${k}: ${v}`).join('; ')}`);
        return lineas.join('\n');
      })
      .join('\n\n');
  return (
    <section className="tarjeta" aria-labelledby="sol">
      <h2 id="sol">Solucionario de las misiones (uso docente)</h2>
      <Aviso tipo="info">
        Calculado por la plataforma a partir de los datos publicados: si cambias un dato, se recalcula. Incluye solo actividades formativas; los
        solucionarios de las pruebas A y B están únicamente en el servidor protegido.
      </Aviso>
      <pre className="mono" style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem', maxHeight: 480, overflow: 'auto' }}>{texto()}</pre>
      <button type="button" className="boton secundario" onClick={() => descargarTexto('solucionario-misiones.md', texto(), 'text/markdown')}>
        Descargar solucionario
      </button>
    </section>
  );
}

export function Configuracion({ idClave, children }: { idClave: string; children?: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const exportarPanel = async () => {
    try {
    const s = await servicioPruebas();
    const [pruebas, intentos, calificaciones, bitacora] = await Promise.all([s.listarPruebas(), s.listarIntentos(), s.calificaciones(), s.listarBitacora()]);
    descargarTexto(`respaldo-panel-${MODO}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ formato: 'EVA-respaldo-panel-v1', modo: MODO, versionEva: VERSION_EVA, exportado: new Date().toISOString(), pruebas, intentos, calificaciones, bitacora }, null, 2), 'application/json');
    setMsg('Respaldo descargado. Guárdalo en una ubicación con acceso restringido.');
    } catch {
      setMsg('No se pudo descargar el respaldo del panel.');
    }
  };
  return (
    <>
      {children}
      <section className="tarjeta" aria-labelledby="respaldo-panel">
        <h2 id="respaldo-panel">Respaldo y exportaciones</h2>
        <ul>
          <li>Respuestas de las misiones: se reúnen en «Participantes» y se exportan en JSON.</li>
          <li>Pruebas A y B: «Evaluación → Exportar resultados (CSV)».</li>
          <li>Bitácora de diseño: «Investigación → Exportar bitácora».</li>
        </ul>
        <button type="button" className="boton secundario" onClick={exportarPanel}>
          Descargar respaldo del panel (pruebas, calificaciones y bitácora)
        </button>
        {msg && <p role="status">{msg}</p>}
        <p className="texto-suave" style={{ fontSize: '0.85rem' }}>
          Guarda las exportaciones y el archivo de clave privada cifrado en una ubicación institucional con acceso restringido.
        </p>
      </section>
      <section className="tarjeta" aria-labelledby="seguridad">
        <h2 id="seguridad">Seguridad y estado de servicios</h2>
        <table className="datos">
          <tbody>
            <tr><th>Versión del EVA</th><td>{VERSION_EVA}</td></tr>
            <tr><th>Modo</th><td>{MODO === 'demo' ? 'Demostración (datos ficticios)' : 'Aplicación real'}</td></tr>
            <tr><th>Servidor protegido (pruebas A/B, bitácora)</th><td>{servidorConfigurado() ? 'Configurado (Supabase)' : 'Sin configurar: se usa el modo demostración'}</td></tr>
            <tr><th>Guía Matemática</th><td>{MODO === 'real' ? 'Pistas programadas gratuitas' : 'Simulación programada (no es IA)'}</td></tr>
            <tr><th>Usuarios docentes</th><td>{servidorConfigurado() ? 'Se administran en Supabase (tabla eva.docentes)' : 'Demostración: el panel se abre con la clave de este navegador'}</td></tr>
            <tr><th>Envío a Apps Script / Sheets</th><td>{FUNCIONES.envioServidor ? 'Activo' : 'Desactivado'}</td></tr>
            <tr><th>Foto del cuaderno</th><td>{FUNCIONES.fotoCuaderno ? 'Activa' : 'Preparada, desactivada'}</td></tr>
            <tr><th>Clave del investigador en uso</th><td className="mono">{idClave}</td></tr>
            <tr><th>Calificación automática</th><td>No existe. Las pruebas A y B y las respuestas abiertas se califican manualmente.</td></tr>
          </tbody>
        </table>
      </section>
    </>
  );
}
