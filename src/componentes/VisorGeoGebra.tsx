import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * Construcción GeoGebra de cada módulo. Admite dos formas de configuración:
 *  - Archivo .ggb propio (p. ej. «contenido/geogebra/pitagoras-catetos.ggb»):
 *    se abre con el cargador oficial de GeoGebra (deployggb.js), sin usar la
 *    API para leer ni guardar lo que hace el estudiante.
 *  - ID o enlace de un material publicado en geogebra.org: iframe básico.
 * Si GeoGebra no carga (red del colegio, sin conexión), se muestra el
 * explorador propio, que funciona sin internet.
 */

const URL_DEPLOY = (import.meta.env.VITE_GGB_DEPLOY as string | undefined) || 'https://www.geogebra.org/apps/deployggb.js';
const CODEBASE = (import.meta.env.VITE_GGB_CODEBASE as string | undefined) || null;
const ESPERA_MS = 25_000;

declare global {
  interface Window {
    GGBApplet?: new (parametros: Record<string, unknown>, html5: boolean) => {
      inject: (id: string) => void;
      setHTML5Codebase: (url: string) => void;
    };
  }
}

let cargaDeploy: Promise<void> | null = null;
function cargarDeploy(): Promise<void> {
  if (window.GGBApplet) return Promise.resolve();
  if (!cargaDeploy) {
    cargaDeploy = new Promise<void>((ok, falla) => {
      const s = document.createElement('script');
      s.src = URL_DEPLOY;
      s.async = true;
      s.onload = () => (window.GGBApplet ? ok() : falla(new Error('GeoGebra no se inicializó')));
      s.onerror = () => {
        cargaDeploy = null;
        falla(new Error('No se pudo descargar GeoGebra'));
      };
      document.head.appendChild(s);
    });
  }
  return cargaDeploy;
}

export function idDesdeEntrada(entrada: string | null): string | null {
  if (!entrada) return null;
  const t = entrada.trim();
  const m = t.match(/geogebra\.org\/(?:m|material\/(?:iframe\/id|show\/id)|calculator|classic)\/([A-Za-z0-9]+)/);
  if (m) return m[1];
  if (/^[A-Za-z0-9]{6,12}$/.test(t)) return t;
  return null;
}

export function esArchivoGgb(entrada: string | null): boolean {
  return Boolean(entrada && /\.ggb$/i.test(entrada.trim()));
}

function AppletDesdeArchivo({ ruta, titulo, alFallar }: { ruta: string; titulo: string; alFallar: () => void }) {
  const idBase = useId().replace(/[^a-zA-Z0-9]/g, '');
  const idContenedor = `ggb${idBase}`;
  const [estado, setEstado] = useState<'cargando' | 'listo'>('cargando');
  const inyectado = useRef(false);

  useEffect(() => {
    if (inyectado.current) return;
    inyectado.current = true;
    let vivo = true;
    const limite = window.setTimeout(() => {
      if (vivo && estado !== 'listo') alFallar();
    }, ESPERA_MS);
    cargarDeploy()
      .then(() => {
        if (!vivo || !window.GGBApplet) return;
        const applet = new window.GGBApplet(
          {
            id: `applet${idBase}`,
            filename: new URL(ruta, document.baseURI).href,
            width: 900,
            height: 640,
            scaleContainerClass: 'ggb-escala',
            allowUpscale: false,
            showToolBar: false,
            showAlgebraInput: false,
            showMenuBar: false,
            enableShiftDragZoom: false,
            enableRightClick: false,
            showResetIcon: true,
            language: 'es',
            appletOnLoad: () => {
              if (vivo) {
                window.clearTimeout(limite);
                setEstado('listo');
              }
            },
          },
          true,
        );
        if (CODEBASE) applet.setHTML5Codebase(CODEBASE);
        applet.inject(idContenedor);
      })
      .catch(() => {
        window.clearTimeout(limite);
        if (vivo) alFallar();
      });
    return () => {
      vivo = false;
      window.clearTimeout(limite);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="ggb-escala" role="region" aria-label={titulo} data-estado-geogebra={estado}>
      {estado === 'cargando' && <p className="texto-suave">Cargando GeoGebra…</p>}
      <div id={idContenedor} />
    </div>
  );
}

export function VisorGeoGebra({
  configuracion,
  titulo,
  alternativa,
}: {
  configuracion: string | null;
  titulo: string;
  alternativa: ReactNode;
}) {
  const [fallo, setFallo] = useState(false);
  const [verAlternativa, setVerAlternativa] = useState(false);
  // En pantallas estrechas la construcción (diseñada a 900 px) queda muy pequeña para mover los deslizadores.
  const [pantallaEstrecha] = useState(() => typeof window !== 'undefined' && window.innerWidth < 600);
  const [forzarGeoGebra, setForzarGeoGebra] = useState(false);
  const archivo = esArchivoGgb(configuracion) ? configuracion!.trim() : null;
  const id = archivo ? null : idDesdeEntrada(configuracion);

  if (!archivo && !id) {
    return (
      <div>
        <div className="aviso info">
          <strong>Construcción GeoGebra pendiente de configurar.</strong> Mientras tanto, usa este explorador, que funciona igual sin
          conexión.
        </div>
        {alternativa}
      </div>
    );
  }

  if (archivo && pantallaEstrecha && !forzarGeoGebra) {
    return (
      <div>
        <div className="aviso info">
          En pantallas pequeñas, este explorador es más fácil de manejar con el dedo. La construcción GeoGebra se ve mejor en computador
          o tableta.
        </div>
        {alternativa}
        <div className="acciones">
          <button type="button" className="boton secundario pequeno" onClick={() => setForzarGeoGebra(true)}>
            Cargar GeoGebra de todos modos
          </button>
        </div>
      </div>
    );
  }

  if (fallo) {
    return (
      <div>
        <div className="aviso revisar">
          GeoGebra no cargó en este equipo (puede ser la conexión o un bloqueo de la red). Usa este explorador, que muestra la misma
          relación y funciona sin internet.
        </div>
        {alternativa}
      </div>
    );
  }

  return (
    <div>
      {archivo ? (
        <AppletDesdeArchivo ruta={archivo} titulo={titulo} alFallar={() => setFallo(true)} />
      ) : (
        <iframe
          title={titulo}
          src={`https://www.geogebra.org/material/iframe/id/${id}`}
          width="100%"
          height="460"
          style={{ border: '1px solid var(--borde)', borderRadius: 8 }}
          allowFullScreen
          loading="lazy"
        />
      )}
      <div className="acciones">
        {id && (
          <a className="boton secundario pequeno" href={`https://www.geogebra.org/m/${id}`} target="_blank" rel="noopener noreferrer">
            Abrir GeoGebra en otra pestaña
          </a>
        )}
        <button type="button" className="boton discreto pequeno" aria-expanded={verAlternativa} onClick={() => setVerAlternativa((v) => !v)}>
          {verAlternativa ? 'Ocultar el explorador alternativo' : '¿No funciona? Usar el explorador alternativo'}
        </button>
      </div>
      {verAlternativa && alternativa}
    </div>
  );
}
