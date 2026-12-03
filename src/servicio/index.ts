/** Servicio de evaluación y cliente único de Supabase para el modo real. */
import { MODO, SUPABASE } from '../config';
import { ServicioPruebasDemo } from './demo';
import type { ServicioPruebas } from './tipos';

export { SUPABASE };
export const servidorConfigurado = () => MODO === 'real' && Boolean(SUPABASE.url && SUPABASE.clavePublica);

let cliente: Promise<import('@supabase/supabase-js').SupabaseClient> | undefined;
export function clienteEva(): Promise<import('@supabase/supabase-js').SupabaseClient> {
  if (cerrando) return cerrando.then(clienteEva);
  if (!servidorConfigurado()) throw new Error('Falta configurar la conexión de EVA con Supabase.');
  return cliente ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE.url, SUPABASE.clavePublica, {
      auth: { persistSession: false, detectSessionInUrl: false, storageKey: 'eva-auth' },
      global: { fetch: (url, opciones) => {
        const limite = AbortSignal.timeout(15000);
        return fetch(url, {
          ...opciones, cache: 'no-store',
          signal: opciones?.signal ? AbortSignal.any([opciones.signal, limite]) : limite,
        });
      } },
    }),
  );
}

let codigoDemo: string | null = null;
/** El modo demostración usa la sesión de la plataforma (participante DEMO-0n). */
export function fijarParticipanteDemo(codigo: string | null) {
  codigoDemo = codigo;
}

let instancia: Promise<ServicioPruebas> | null = null;
let cerrando: Promise<void> | undefined;

export async function terminarSesionEva() {
  if (cerrando) return cerrando;
  const anterior = cliente;
  if (!anterior) return;
  cerrando = (async () => {
    const sb = await anterior;
    try {
      await sb.auth.signOut({ scope: 'local' });
    } finally {
      await sb.auth.dispose();
    }
  })().finally(() => {
    cliente = undefined;
    instancia = null;
    cerrando = undefined;
  });
  await cerrando;
}

export function servicioPruebas(): Promise<ServicioPruebas> {
  if (cerrando) return cerrando.then(servicioPruebas);
  if (!instancia) {
    instancia = MODO === 'real'
      ? Promise.all([clienteEva(), import('./supabase')]).then(([sb, { ServicioPruebasSupabase }]) => new ServicioPruebasSupabase(sb))
      : Promise.resolve(new ServicioPruebasDemo(() => codigoDemo));
  }
  return instancia;
}
