import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ArchivoActividades, ConfigMision, IdMision } from './tipos';

/**
 * Carga la configuración de actividades publicada (public/contenido/actividades.json).
 * En un equipo donde el docente activó la «vista previa», usa su borrador local.
 * El borrador nunca se envía a ningún lugar: para publicarlo, el docente
 * descarga el archivo y lo reemplaza en el repositorio.
 */

const CLAVE_BORRADOR = 'eva-actividades-borrador';
const CLAVE_VISTA_PREVIA = 'eva-vista-previa';

function leerLocal(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribirLocal(clave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch {
    /* almacenamiento no disponible */
  }
}

export function leerBorrador(): ArchivoActividades | null {
  const t = leerLocal(CLAVE_BORRADOR);
  if (!t) return null;
  try {
    const j = JSON.parse(t);
    return j.formato === 'EVA-actividades-v1' ? j : null;
  } catch {
    return null;
  }
}

export function guardarBorrador(a: ArchivoActividades | null) {
  escribirLocal(CLAVE_BORRADOR, a ? JSON.stringify(a) : null);
}

interface Ctx {
  estado: 'cargando' | 'listo' | 'error';
  error: string;
  actividades: ArchivoActividades | null;
  publicadas: ArchivoActividades | null;
  vistaPrevia: boolean;
  activarVistaPrevia: (v: boolean) => void;
  mision: (id: IdMision) => ConfigMision | undefined;
}

const Contexto = createContext<Ctx | null>(null);

export function ProveedorContenido({ children }: { children: ReactNode }) {
  const [publicadas, setPublicadas] = useState<ArchivoActividades | null>(null);
  const [estado, setEstado] = useState<Ctx['estado']>('cargando');
  const [error, setError] = useState('');
  const [vistaPrevia, setVistaPrevia] = useState(leerLocal(CLAVE_VISTA_PREVIA) === '1');
  const [borrador, setBorrador] = useState<ArchivoActividades | null>(leerBorrador());

  useEffect(() => {
    let vivo = true;
    fetch(`${import.meta.env.BASE_URL}contenido/actividades.json`, { cache: 'no-cache' })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = (await r.json()) as ArchivoActividades;
        if (j.formato !== 'EVA-actividades-v1') throw new Error('formato no reconocido');
        if (vivo) {
          setPublicadas(j);
          setEstado('listo');
        }
      })
      .catch((e) => {
        if (vivo) {
          setError(e instanceof Error ? e.message : String(e));
          setEstado('error');
        }
      });
    return () => {
      vivo = false;
    };
  }, []);

  const activarVistaPrevia = useCallback((v: boolean) => {
    escribirLocal(CLAVE_VISTA_PREVIA, v ? '1' : null);
    setBorrador(leerBorrador());
    setVistaPrevia(v);
  }, []);

  const actividades = vistaPrevia && borrador ? borrador : publicadas;
  const mision = useCallback((id: IdMision) => actividades?.misiones.find((m) => m.id === id), [actividades]);

  return (
    <Contexto.Provider value={{ estado, error, actividades, publicadas, vistaPrevia: vistaPrevia && !!borrador, activarVistaPrevia, mision }}>
      {children}
    </Contexto.Provider>
  );
}

export function useContenido(): Ctx {
  const c = useContext(Contexto);
  if (!c) throw new Error('Falta ProveedorContenido');
  return c;
}

export function EsperarContenido({ children }: { children: ReactNode }) {
  const { estado, error } = useContenido();
  if (estado === 'cargando') {
    return (
      <main className="estrecho" id="contenido">
        <p role="status">Cargando las actividades…</p>
      </main>
    );
  }
  if (estado === 'error') {
    return (
      <main className="estrecho" id="contenido">
        <div className="aviso error">
          No se pudieron cargar las actividades ({error}). Revisa la conexión y vuelve a abrir el enlace. Tu trabajo guardado no se
          ha perdido.
        </div>
      </main>
    );
  }
  return <>{children}</>;
}
