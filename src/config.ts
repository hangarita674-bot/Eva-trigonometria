/** Versión del entorno virtual (se registra con cada respuesta). */
export const VERSION_EVA = '0.4.0 · Prototipo funcional en desarrollo';

/**
 * Modo de funcionamiento.
 * 'demo' → datos ficticios generados en el navegador; nada sale del equipo.
 * 'real' → BLOQUEADO: requiere el servidor validado (permisos, autenticación,
 *          control de acceso, cifrado y manejo de errores).
 */
export type Modo = 'demo' | 'real';
export const MODO: Modo = 'demo';

/** Interruptores de funciones. */
export const FUNCIONES = {
  /** Envío a Google Apps Script. Desactivado: pendiente de revisión de seguridad. */
  envioServidor: false,
  /** Adjuntar foto del cuaderno. Preparado pero desactivado por decisión de la investigadora. */
  fotoCuaderno: false,
  /** Guía Matemática conectada a un proveedor de IA real (servidor). Desactivada: modo demostración. */
  guiaIA: false,
} as const;
