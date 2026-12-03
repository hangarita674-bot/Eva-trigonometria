/** Versión del entorno virtual (se registra con cada respuesta). */
export const VERSION_EVA = '0.5.0 · Prototipo funcional en desarrollo';

/** Configuración pública de la compilación de GitHub Pages. */
export type Modo = 'demo' | 'real';
export const MODO: Modo = import.meta.env.VITE_EVA_MODO === 'real' ? 'real' : 'demo';
export const SUPABASE = {
  url: import.meta.env.VITE_SUPABASE_URL ?? '',
  clavePublica: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '',
};

/** Interruptores de funciones. */
export const FUNCIONES = {
  /** Envío a Google Apps Script. Desactivado: pendiente de revisión de seguridad. */
  envioServidor: false,
  /** Adjuntar foto del cuaderno. Preparado pero desactivado por decisión de la investigadora. */
  fotoCuaderno: false,
} as const;
