/**
 * Registro del service worker (PWA) con actualización POR AVISO.
 * Nunca se recarga la página automáticamente: el aviso aparece y la persona
 * decide cuándo actualizar, después de guardar. Las actualizaciones no tocan
 * IndexedDB, donde están las respuestas.
 */
type Oyente = (hay: boolean) => void;
let aplicar: ((recargar?: boolean) => Promise<void>) | null = null;
let hayActualizacion = false;
const oyentes = new Set<Oyente>();

export function suscribirActualizacion(f: Oyente): () => void {
  oyentes.add(f);
  f(hayActualizacion);
  return () => oyentes.delete(f);
}

export async function aplicarActualizacion() {
  if (aplicar) await aplicar(true);
}

export async function registrarPWA() {
  try {
    if (!('serviceWorker' in navigator)) return;
    if (window.self !== window.top) return; // dentro de un marco (vista previa): sin service worker
    if (!import.meta.env.PROD) return;
    const { registerSW } = await import('virtual:pwa-register');
    aplicar = registerSW({
      immediate: true,
      onRegisteredSW(_url, registro) {
        if (!registro) return;
        // Buscar versiones nuevas al volver a la pestaña y cada 30 minutos.
        const buscar = () => void registro.update().catch(() => undefined);
        setInterval(buscar, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') buscar();
        });
      },
      onRegisterError(error) {
        console.warn('[EVA] No se pudo registrar el service worker:', error);
      },
      onNeedRefresh() {
        hayActualizacion = true;
        oyentes.forEach((f) => f(true));
      },
    });
  } catch {
    /* Sin PWA: la aplicación sigue funcionando en línea. */
  }
}
