import { fijarParticipanteDemo, servicioPruebas } from '../servicio';
import type { InfoPrueba } from '../servicio/tipos';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { MODO } from '../config';
import { crearParticipanteDemo } from '../demo/demo';
import { Aviso, IndicadorGuardado } from '../componentes/basicos';
import { crearRespaldo, descargarJSON, nombreRespaldo } from '../datos/respaldo';
import { useContenido } from '../contenido/ContenidoContext';
import { URL_CLASSROOM_GENERAL, type ConfigMision } from '../contenido/tipos';
import { Familiarizacion } from './Familiarizacion';
import { MisionGenerica, parteDePaso, partesDe } from './Mision';
import { ETIQUETA_ESTADO } from '../contenido/estado';
import type { ArchivoRespaldo } from '../datos/respaldo';
import type { ArchivoRecuperacion } from '../datos/recuperacion';
import type { EstadoParticipante } from '../datos/tipos';
import { PASOS_MISION } from '../datos/tipos';
import { useSesion, useSesionGlobal } from './SesionContext';

export function Bienvenida() {
  return (
    <main className="estrecho" id="contenido">
      <div className="tarjeta">
        <h1>Trigonometría aplicada: resolver, representar y comprobar</h1>
        <p>
          Este entorno te acompaña a resolver problemas con triángulos que aparecen en situaciones reales: distancias, alturas y
          superficies.
        </p>
        <h2>Cómo funciona</h2>
        <ul>
          <li>Cada misión es corta y avanza paso a paso. Puedes volver atrás sin perder lo escrito.</li>
          <li>Lo importante no es la rapidez: es entender, representar, explicar y comprobar.</li>
          <li>Si te equivocas, el sistema te ayuda a revisar. Las pistas son opcionales.</li>
          <li>Tu trabajo se guarda automáticamente y cifrado en este equipo.</li>
        </ul>
        <p className="texto-suave">
          No se te pedirá tu nombre, documento ni fecha de nacimiento. Entras con la credencial individual que te entregó tu
          docente.
        </p>
        <div className="acciones">
          <Link className="boton" to="/acceso">
            Entrar con mi credencial
          </Link>
        </div>
      </div>
      <p className="texto-suave" style={{ fontSize: '0.85rem', textAlign: 'center' }}>
        <Link to="/presentacion">Presentación del proyecto</Link> · ¿Eres el docente-investigador? <Link to="/docente">Panel docente</Link>
      </p>
    </main>
  );
}

export function Acceso() {
  const { entrar, sesion, respaldoDeRecuperacion } = useSesionGlobal();
  const ubicacion = useLocation();
  const desde = (ubicacion.state as { desde?: string } | null)?.desde;
  const [codigo, setCodigo] = useState('');
  const [cred, setCred] = useState('');
  const [archivo, setArchivo] = useState<ArchivoRecuperacion | null>(null);
  const [codigoTransferencia, setCodigoTransferencia] = useState('');
  const [errorArchivo, setErrorArchivo] = useState('');
  const [estado, setEstado] = useState<'inicio' | 'verificando' | 'invalida' | 'error'>('inicio');
  const [mensajeError, setMensajeError] = useState('');

  if (sesion) return <Navigate to={desde ?? '/estudiante'} replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEstado('verificando');
    try {
      const recuperacion = archivo && codigoTransferencia ? { archivo, codigoTransferencia } : undefined;
      const r = await entrar(cred, codigo.trim().toUpperCase(), recuperacion);
      // Con la sesión abierta, <Navigate> lleva a la actividad pedida (una sola navegación).
      if (r !== 'ok') setEstado('invalida');
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : 'Error desconocido');
      setEstado('error');
    }
  }

  return (
    <main className="estrecho" id="contenido">
      <form className="tarjeta" onSubmit={enviar} noValidate>
        <h1>Entrar</h1>
        {desde && desde !== '/estudiante' && (
          <p className="texto-suave">Después de entrar irás directamente a la actividad que abriste desde Classroom.</p>
        )}
        {MODO === 'real' && (
          <div className="campo">
            <label htmlFor="codigo">Código de participante</label>
            <input id="codigo" autoComplete="username" autoCapitalize="characters" spellCheck={false} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          </div>
        )}
        <div className="campo">
          <label htmlFor="credencial">
            Credencial de acceso {MODO === 'demo' && <span className="ayuda">12 letras y números, como aparece en tu tarjeta</span>}
          </label>
          <input
            id="credencial"
            type="password"
            className="mono"
            autoComplete={MODO === 'real' ? 'current-password' : 'off'}
            autoCapitalize="characters"
            spellCheck={false}
            value={cred}
            onChange={(e) => {
              setCred(e.target.value);
              if (estado === 'invalida') setEstado('inicio');
            }}
            aria-invalid={estado === 'invalida'}
            aria-describedby="credencial-estado"
          />
        </div>
        {MODO === 'real' && <details className="campo">
          <summary>Recuperar mi trabajo tras cambiar la credencial</summary>
          <p>Escribe arriba tu nueva credencial. Aquí carga el archivo y el código que te entregó el docente.</p>
          <label htmlFor="recuperacion-archivo">Archivo de recuperación</label>
          <input id="recuperacion-archivo" type="file" accept=".json,application/json" onChange={async (e) => {
            const f = e.target.files?.[0];
            setArchivo(null);
            setErrorArchivo('');
            if (!f) return;
            try {
              if (f.size > 4_000_000) throw new Error();
              setArchivo(JSON.parse(await f.text()));
            } catch {
              setErrorArchivo('No se pudo leer el archivo de recuperación.');
            }
          }} />
          <label htmlFor="recuperacion-codigo">Código de recuperación</label>
          <input id="recuperacion-codigo" type="password" autoComplete="off" value={codigoTransferencia}
            onChange={(e) => setCodigoTransferencia(e.target.value)} />
          {errorArchivo && <Aviso tipo="error">{errorArchivo}</Aviso>}
        </details>}
        {respaldoDeRecuperacion && <button type="button" className="boton secundario" onClick={() =>
          descargarJSON(nombreRespaldo(respaldoDeRecuperacion.codigo, 'real'), respaldoDeRecuperacion)
        }>Descargar la copia cifrada de este equipo</button>}
        <div id="credencial-estado" aria-live="polite">
          {estado === 'verificando' && <Aviso tipo="info">Verificando la credencial. Puede tardar unos segundos…</Aviso>}
          {estado === 'invalida' && (
            <Aviso tipo="revisar">
              {MODO === 'real' ? 'Revisa el código y la credencial de participante, o pide ayuda a tu docente.' :
                'La credencial no corresponde a ningún participante. Revisa letra por letra (no se usan la O, la I, la L, el 0 ni el 1) o pide ayuda a tu docente.'}
            </Aviso>
          )}
          {estado === 'error' && <Aviso tipo="error">No se pudo verificar: {mensajeError}</Aviso>}
        </div>
        <div className="acciones">
          <button className="boton" type="submit" disabled={estado === 'verificando' || (MODO === 'real' ? !codigo.trim() || !cred || Boolean(archivo) !== Boolean(codigoTransferencia.trim()) || Boolean(errorArchivo) : cred.trim().length < 12)}>
            Entrar
          </button>
          <Link className="boton discreto" to="/">
            Volver
          </Link>
        </div>
        <p className="texto-suave" style={{ fontSize: '0.85rem', marginTop: 16 }}>
          Tu credencial es personal. No la compartas: con ella se abre tu trabajo guardado.
        </p>
      </form>

      {MODO === 'demo' && <AccesoDemostracion alCrear={(c) => setCred(c)} />}
    </main>
  );
}

/** Herramientas del modo demostración: nada de esto está en el código público. */
function AccesoDemostracion({ alCrear }: { alCrear: (credencial: string) => void }) {
  const { prepararRespaldo } = useSesionGlobal();
  const [creado, setCreado] = useState<{ codigo: string; credencial: string } | null>(null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'error' | 'info'; m: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  return (
    <div className="tarjeta suave">
      <h2>Probar la demostración</h2>
      <p className="texto-suave" style={{ fontSize: '0.92rem' }}>
        Esta versión pública es una demostración. No escribas datos personales reales. Crea un participante ficticio: su credencial se
        genera en este navegador y no se guarda en ningún servidor.
      </p>
      <div className="acciones">
        <button
          type="button"
          className="boton secundario"
          disabled={ocupado}
          onClick={async () => {
            setOcupado(true);
            try {
              const c = await crearParticipanteDemo();
              setCreado(c);
              alCrear(c.credencial);
              setMsg(null);
            } catch (e) {
              setMsg({ t: 'error', m: e instanceof Error ? e.message : 'No se pudo crear el participante.' });
            } finally {
              setOcupado(false);
            }
          }}
        >
          Crear participante de demostración
        </button>
        <label className="boton discreto" style={{ marginBottom: 0 }}>
          Vengo de otro computador: cargar mi respaldo
          <input
            type="file"
            accept=".json,application/json"
            className="oculto-visual"
            onChange={async (ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = '';
              if (!f) return;
              try {
                const codigo = await prepararRespaldo(JSON.parse(await f.text()));
                setMsg({ t: 'info', m: `Respaldo de ${codigo} listo. Ahora escribe tu credencial y pulsa «Entrar»: tu trabajo se cargará.` });
              } catch (e) {
                setMsg({ t: 'error', m: e instanceof Error ? e.message : 'El archivo no se pudo leer.' });
              }
            }}
          />
        </label>
      </div>
      {creado && (
        <div className="aviso ok" role="status">
          Participante <strong className="mono">{creado.codigo}</strong> creado. Credencial ficticia:{' '}
          <strong className="mono" data-credencial-demo>
            {creado.credencial}
          </strong>
          . Anótala si quieres volver a entrar: no se puede recuperar. Ya quedó escrita en la casilla de arriba.
        </div>
      )}
      <div aria-live="polite">{msg && <Aviso tipo={msg.t === 'error' ? 'error' : msg.t === 'ok' ? 'ok' : 'info'}>{msg.m}</Aviso>}</div>
    </div>
  );
}

/** Marco común de las pantallas del estudiante (protegido). */
export function MarcoEstudiante() {
  const { sesion } = useSesionGlobal();
  const { pathname } = useLocation();
  if (!sesion) return <Navigate to="/acceso" replace state={{ desde: pathname }} />;
  return <MarcoInterno />;
}

export function BotonClassroom({ clase = 'boton secundario pequeno' }: { clase?: string }) {
  const { actividades } = useContenido();
  const { sesion } = useSesionGlobal();
  const url = actividades?.urlClassroom?.trim() || URL_CLASSROOM_GENERAL;
  return (
    <a
      className={clase}
      href={url}
      rel="noopener"
      onClick={async (e) => {
        if (!sesion) return;
        e.preventDefault();
        await sesion.guardarAhora();
        window.location.assign(url);
      }}
    >
      Volver a Classroom
    </a>
  );
}

function useEnLinea() {
  const [enLinea, setEnLinea] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return enLinea;
}

function MarcoInterno() {
  const { guardado, salir, otraPestana, sincronizacion } = useSesion();
  const [error, setError] = useState('');
  const [saliendo, setSaliendo] = useState(false);
  const navegar = useNavigate();
  const enLinea = useEnLinea();
  return (
    <>
      <header className="cabecera">
        <Link to="/estudiante" className="marca">
          EVA Trigonometría aplicada
          <small>Espacio del estudiante</small>
        </Link>
        <IndicadorGuardado estado={guardado} />
        <Link className="boton discreto pequeno" to="/estudiante">
          Mis misiones
        </Link>
        <BotonClassroom />
        <button
          type="button"
          className="boton secundario pequeno"
          disabled={saliendo}
          onClick={async () => {
            setSaliendo(true);
            try {
              await salir();
              navegar('/');
            } catch (e) {
              setError(e instanceof Error ? e.message : 'No se pudo cerrar la sesión.');
            } finally {
              setSaliendo(false);
            }
          }}
        >
          {saliendo ? 'Guardando y cerrando…' : 'Guardar y salir'}
        </button>
      </header>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {sincronizacion && <div className="aviso info aviso-franja" role="status">
        {sincronizacion === 'sincronizada' ? 'Copia cifrada sincronizada.' : sincronizacion === 'conflicto'
          ? 'Hay otra versión en el servidor. Tu trabajo está en este equipo. Ve a «Mis misiones» para conservarlo y resolver la diferencia.'
          : 'La copia cifrada está pendiente de sincronización.'}
      </div>}
      {!enLinea && (
        <div className="aviso info aviso-franja" role="status">
          Sin conexión a internet. Puedes seguir trabajando: tus respuestas se guardan en este equipo. El video y GeoGebra necesitan
          conexión; el explorador alternativo y la explicación en texto funcionan sin ella.
        </div>
      )}
      {otraPestana && (
        <div className="aviso revisar aviso-franja" role="alert">
          Tienes esta sesión abierta en otra pestaña o ventana. Cierra una de las dos: si escribes en ambas, la última en guardar
          reemplaza a la otra.
        </div>
      )}
      <div inert={saliendo} style={{ display: 'contents' }}><Outlet /></div>
    </>
  );
}

function EstadoModulo({ hecho, enCurso }: { hecho: boolean; enCurso: boolean }) {
  if (hecho) return <span className="insignia ok">Terminada</span>;
  if (enCurso) return <span className="insignia">En curso</span>;
  return <span className="insignia gris">Sin iniciar</span>;
}

function TarjetaModulo({ titulo, children, accion }: { titulo: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="tarjeta modulo">
      <h3>{titulo}</h3>
      {children}
      {accion && <div className="acciones">{accion}</div>}
    </div>
  );
}

function TarjetaMision({ m }: { m: ConfigMision }) {
  const { estado } = useSesion();
  const em = estado.misiones[m.id];
  const hechos = em ? em.completados.filter(Boolean).length : 0;
  const total = PASOS_MISION.length;
  const partes = partesDe(m);
  const parteActual = em ? parteDePaso(m, em.pasoActual) : 0;
  return (
    <TarjetaModulo
      titulo={`${m.numero}. ${m.titulo}`}
      accion={
        m.disponible ? (
          <Link className="boton" to={`/mision/${m.id}`}>
            {hechos === 0 ? 'Comenzar' : hechos === total ? 'Revisar mis respuestas' : `Continuar (parte ${parteActual + 1})`}
          </Link>
        ) : undefined
      }
    >
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className="insignia gris">Classroom: {m.moduloClassroom}</span>
        <span className={`insignia ${m.estadoDesarrollo === 'probada' ? 'ok' : m.estadoDesarrollo === 'preliminar' ? '' : 'gris'}`}>{ETIQUETA_ESTADO[m.estadoDesarrollo]}</span>
      </div>
      {m.disponible ? (
        <>
          <EstadoModulo hecho={hechos === total} enCurso={hechos > 0} />
          <p className="estado">
            {hechos} de {total} pasos completos
          </p>
          {em && (
            <ul className="partes-lista" aria-label="Partes de la misión">
              {partes.map((b, k) => {
                const fin = em.partes[b.id]?.fin;
                return (
                  <li key={b.id}>
                    <span className={`insignia ${fin ? 'ok' : k === parteActual && hechos > 0 ? '' : 'gris'}`}>{fin ? 'Terminada' : k === parteActual && hechos > 0 ? 'En curso' : 'Pendiente'}</span>
                    Parte {k + 1}: {b.titulo} · {b.minutos} min
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p className="estado">En preparación. Se habilitará cuando el docente lo indique.</p>
      )}
    </TarjetaModulo>
  );
}

export function Tablero() {
  const { estado, cuenta, sincronizacion, usarCopiaServidor, guardarAhora } = useSesion();
  const { actividades } = useContenido();
  const [respaldo, setRespaldo] = useState<string>('');
  const fam = estado.familiarizacion.completada;
  const misiones = actividades?.misiones ?? [];

  return (
    <main id="contenido">
      <h1>Mis misiones</h1>
      <p className="texto-suave">
        Classroom sigue siendo tu aula. Aquí resuelves las misiones. Tu trabajo se guarda solo; al terminar, conviene descargar un
        respaldo.
      </p>

      <PruebasDisponibles />

      <section className="ciclo" aria-labelledby="c1">
        <h2 id="c1">
          Primer ciclo <small>Triángulo rectángulo y triángulos oblicuángulos</small>
        </h2>
        <div className="modulos">
          <TarjetaModulo
            titulo="0. Familiarización"
            accion={
              <Link className={`boton ${fam ? 'secundario' : ''}`} to="/mision/familiarizacion">
                {fam ? 'Repasar' : 'Comenzar'}
              </Link>
            }
          >
            <EstadoModulo hecho={fam} enCurso={false} />
            <p className="estado">Práctica breve de los controles. No tiene calificación.</p>
          </TarjetaModulo>
          {misiones.filter((m) => m.ciclo === 1).map((m) => (
            <TarjetaMision key={m.id} m={m} />
          ))}
        </div>
      </section>

      <section className="ciclo" aria-labelledby="c2">
        <h2 id="c2">
          Segundo ciclo <small>Triángulos oblicuángulos, áreas y misión integradora</small>
        </h2>
        <div className="modulos">
          {misiones.filter((m) => m.ciclo === 2).map((m) => (
            <TarjetaMision key={m.id} m={m} />
          ))}
        </div>
      </section>

      <div className="tarjeta suave">
        <h2>Pruebas de entrada y salida</h2>
        <p>
          El pretest y el postest se presentan en sesiones aparte, sin video, sin GeoGebra y sin pistas. No forman parte de las
          misiones. Tu docente te indicará cuándo.
        </p>
      </div>

      <div className="tarjeta">
        <h2>Respaldo de mi trabajo</h2>
        <p>
          El respaldo es un archivo cifrado: solo el investigador puede abrirlo. Entrégalo como indique tu docente (memoria USB o
          carpeta compartida).
        </p>
        {MODO === 'demo' && (
          <Aviso tipo="info">El envío automático al investigador está desactivado. Tu trabajo está guardado únicamente en este equipo.</Aviso>
        )}
        <div className="acciones">
          <button
            type="button"
            className="boton secundario"
            onClick={async () => {
              try {
                await guardarAhora();
                const r = await crearRespaldo(estado.codigo, cuenta, estado.actualizado);
                descargarJSON(nombreRespaldo(estado.codigo, estado.modo), r);
                setRespaldo(`Respaldo descargado a las ${new Date().toLocaleTimeString('es-CO')}. Revisa la carpeta de descargas.`);
              } catch (e) {
                setRespaldo(e instanceof Error ? e.message : 'No se pudo crear el respaldo.');
              }
            }}
          >
            Descargar respaldo cifrado
          </button>
          <BotonClassroom clase="boton discreto" />
        </div>
        {sincronizacion === 'conflicto' && <button type="button" className="boton secundario" onClick={async () => {
          try {
            await guardarAhora();
            const copia = await crearRespaldo(estado.codigo, cuenta, estado.actualizado);
            descargarJSON(nombreRespaldo(estado.codigo, estado.modo), copia);
            if (!window.confirm('Se descargó tu respaldo local. ¿Quieres continuar con la versión del servidor?')) return;
            await usarCopiaServidor();
            setRespaldo('Se cargó la versión del servidor.');
          } catch (e) {
            setRespaldo(e instanceof Error ? e.message : 'No se pudo recuperar la copia.');
          }
        }}>Respaldar este equipo y cargar la copia del servidor</button>}
        <p aria-live="polite" className="texto-suave">
          {respaldo}
        </p>
      </div>
      <ContinuarEnOtroEquipo />
    </main>
  );
}

function ContinuarEnOtroEquipo() {
  const { leerRespaldoPropio, reemplazarEstado, estado } = useSesion();
  const { respaldoPendiente, descartarRespaldo } = useSesionGlobal();
  const [propuesta, setPropuesta] = useState<{ e: EstadoParticipante; masReciente: boolean } | null>(null);
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null);
  useEffect(() => {
    if (!respaldoPendiente || respaldoPendiente.codigo !== estado.codigo) return;
    void leerRespaldoPropio(respaldoPendiente).then((r) => {
      descartarRespaldo();
      if (r.tipo === 'listo') setPropuesta({ e: r.estado, masReciente: r.masReciente });
      else setMsg({ t: 'error', m: r.mensaje });
    });
  }, [respaldoPendiente, estado.codigo, leerRespaldoPropio, descartarRespaldo]);
  return (
    <div className="tarjeta">
      <h2>¿Vienes de otro computador?</h2>
      <p>
        Tu trabajo se guarda en el computador donde lo hiciste. Para seguir aquí, carga el respaldo que descargaste allá: se abre con tu
        credencial.
      </p>
      <label className="boton secundario" style={{ marginBottom: 0 }}>
        Cargar mi respaldo
        <input
          type="file"
          accept=".json,application/json"
          className="oculto-visual"
          onChange={async (ev) => {
            const f = ev.target.files?.[0];
            ev.target.value = '';
            if (!f) return;
            setMsg(null);
            try {
              const r = await leerRespaldoPropio(JSON.parse(await f.text()) as ArchivoRespaldo);
              if (r.tipo === 'error') setMsg({ t: 'error', m: r.mensaje });
              else setPropuesta({ e: r.estado, masReciente: r.masReciente });
            } catch {
              setMsg({ t: 'error', m: 'El archivo no se pudo leer.' });
            }
          }}
        />
      </label>
      {propuesta && (
        <div className={`aviso ${propuesta.masReciente ? 'info' : 'revisar'}`} role="alert">
          <p>
            El respaldo es del {new Date(propuesta.e.actualizado).toLocaleString('es-CO')} y tiene{' '}
            {Object.values(propuesta.e.misiones).reduce((t, x) => t + (x?.completados.filter(Boolean).length ?? 0), 0)} pasos completos en sus misiones. Lo que hay
            en este equipo es del {new Date(estado.actualizado).toLocaleString('es-CO')}.
          </p>
          {!propuesta.masReciente && <p><strong>Atención:</strong> el trabajo de este equipo es más reciente que el respaldo.</p>}
          <div className="acciones">
            <button
              type="button"
              className="boton"
              onClick={async () => {
                await reemplazarEstado(propuesta.e);
                setPropuesta(null);
                setMsg({ t: 'ok', m: 'Listo: tu trabajo del respaldo quedó cargado y guardado en este equipo.' });
              }}
            >
              Usar el respaldo
            </button>
            <button type="button" className="boton secundario" onClick={() => setPropuesta(null)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      <div aria-live="polite">{msg && <Aviso tipo={msg.t === 'ok' ? 'ok' : 'error'}>{msg.m}</Aviso>}</div>
    </div>
  );
}

/** Enlace propio de cada actividad: #/mision/<id> */
export function RutaMision() {
  const { id } = useParams();
  const { mision } = useContenido();
  if (id === 'familiarizacion') return <Familiarizacion />;
  const m = id ? mision(id as ConfigMision['id']) : undefined;
  if (!m) return <Navigate to="/estudiante" replace />;
  // Control de acceso: solo se abre si el docente la habilitó (y existe su contenido).
  if (m.disponible && m.problema) return <MisionGenerica id={m.id} />;
  return (
    <main className="estrecho" id="contenido">
      <div className="tarjeta">
        <h1>
          {m.numero}. {m.titulo}
        </h1>
        <p>{m.nota}</p>
        <Aviso tipo="info">Esta misión no está habilitada todavía. Tu docente te avisará en Classroom cuando puedas abrirla.</Aviso>
        <div className="acciones">
          <Link className="boton" to="/estudiante">
            Mis misiones
          </Link>
          <BotonClassroom clase="boton secundario" />
        </div>
      </div>
    </main>
  );
}

/** Muestra las pruebas A/B solo cuando el docente las habilita (sin enunciados). */
function PruebasDisponibles() {
  const { estado } = useSesion();
  const [pruebas, setPruebas] = useState<InfoPrueba[]>([]);
  useEffect(() => {
    fijarParticipanteDemo(estado.codigo);
    servicioPruebas()
      .then((s) => s.listarPruebas())
      .then(setPruebas)
      .catch(() => setPruebas([]));
  }, [estado.codigo]);
  const habilitadas = pruebas.filter((p) => p.estado === 'habilitada');
  if (!habilitadas.length) return null;
  return (
    <section className="tarjeta" aria-labelledby="pruebas-hab" style={{ borderLeft: '6px solid var(--primario)' }}>
      <h2 id="pruebas-hab">Prueba habilitada por el docente</h2>
      {habilitadas.map((p) => (
        <p key={p.id}>
          <strong>{p.nombre}</strong> · {p.duracionMin} minutos, sin pistas ni recursos.{' '}
          <Link className="boton" to={`/prueba/${p.id}`}>
            Ir a la prueba
          </Link>
        </p>
      ))}
    </section>
  );
}
