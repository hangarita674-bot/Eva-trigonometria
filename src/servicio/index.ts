/** Servicio de evaluación y cliente único de Supabase para el modo real. */
import { MODO, SUPABASE } from '../config';
import { ServicioPruebasDemo } from './demo';
import type { ServicioPruebas } from './tipos';

export { SUPABASE };
export const servidorConfigurado = () => MODO === 'real' && Boolean(SUPABASE.url && SUPABASE.clavePublica);

let cliente: Promise<import('@supabase/supabase-js').SupabaseClient> | undefined;
export function clienteEva() {
  if (!servidorConfigurado()) throw new Error('Falta configurar la conexión de EVA con Supabase.');
  return cliente ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE.url, SUPABASE.clavePublica, {
      auth: { persistSession: false, detectSessionInUrl: false, storageKey: 'eva-auth' },
      global: { fetch: (url, opciones) => fetch(url, { ...opciones, cache: 'no-store' }) },
    }),
  );
}

let codigoDemo: string | null = null;
/** El modo demostración usa la sesión de la plataforma (participante DEMO-0n). */
export function fijarParticipanteDemo(codigo: string | null) {
  codigoDemo = codigo;
}

let instancia: Promise<ServicioPruebas> | null = null;
export function servicioPruebas(): Promise<ServicioPruebas> {
  if (!instancia) {
    instancia = MODO === 'real'
      ? Promise.all([clienteEva(), import('./supabase')]).then(([sb, { ServicioPruebasSupabase }]) => new ServicioPruebasSupabase(sb))
      : Promise.resolve(new ServicioPruebasDemo(() => codigoDemo));
  }
  return instancia;
}
