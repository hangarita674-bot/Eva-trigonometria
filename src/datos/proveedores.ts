/**
 * Origen de los participantes y de la clave pública del investigador.
 * - Modo demostración: se generan en este navegador (src/demo/demo.ts).
 * - Modo real: Supabase autentica las cuentas y el navegador importa la clave pública de la compilación.
 */
import { MODO } from '../config';
import { claveDemo, participantesDemo } from '../demo/demo';
import { huellaClave, importarClavePublica, type ClavePublicaInvestigador } from '../seguridad/cripto';
import type { RegistroParticipante } from '../seguridad/credenciales';

export async function obtenerRegistros(): Promise<RegistroParticipante[]> {
  if (MODO === 'demo') return participantesDemo();
  return [];
}

export async function obtenerClavePublica(): Promise<ClavePublicaInvestigador> {
  if (MODO === 'demo') return (await claveDemo()).publica;
  try {
    const configurada = JSON.parse(import.meta.env.VITE_EVA_CLAVE_PUBLICA ?? '{}') as JsonWebKey;
    if (configurada.kty !== 'RSA' || !configurada.n || !configurada.e || configurada.d) throw new Error();
    const jwk = { kty: 'RSA', n: configurada.n, e: configurada.e };
    await importarClavePublica(jwk);
    return { idClave: await huellaClave(jwk), demo: false, jwk };
  } catch {
    throw new Error('Falta configurar la clave pública del investigador.');
  }
}
