/**
 * Origen de los participantes y de la clave pública del investigador.
 * - Modo demostración: se generan en este navegador (src/demo/demo.ts).
 * - Modo real: vendrán del servidor validado; hoy está bloqueado.
 */
import { MODO } from '../config';
import { claveDemo, participantesDemo } from '../demo/demo';
import type { ClavePublicaInvestigador } from '../seguridad/cripto';
import type { RegistroParticipante } from '../seguridad/credenciales';

export async function obtenerRegistros(): Promise<RegistroParticipante[]> {
  if (MODO === 'demo') return participantesDemo();
  throw new Error('El modo real no está habilitado en esta versión.');
}

export async function obtenerClavePublica(): Promise<ClavePublicaInvestigador> {
  if (MODO === 'demo') return (await claveDemo()).publica;
  throw new Error('El modo real no está habilitado en esta versión.');
}
