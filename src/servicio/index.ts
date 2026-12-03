/**
 * Elige el servicio de pruebas según la configuración de la compilación.
 * Sin VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (y con MODO = 'demo'),
 * se usa el servicio de demostración con problemas ficticios.
 */
import { MODO } from '../config';
import { ServicioPruebasDemo } from './demo';
import type { ServicioPruebas } from './tipos';

export const SUPABASE = {
  url: (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '',
  clavePublica: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '',
};
export const servidorConfigurado = () => MODO === 'real' && Boolean(SUPABASE.url && SUPABASE.clavePublica);

let codigoDemo: string | null = null;
/** El modo demostración usa la sesión de la plataforma (participante DEMO-0n). */
export function fijarParticipanteDemo(codigo: string | null) {
  codigoDemo = codigo;
}

let instancia: Promise<ServicioPruebas> | null = null;
export function servicioPruebas(): Promise<ServicioPruebas> {
  if (!instancia) {
    instancia = servidorConfigurado()
      ? Promise.all([import('@supabase/supabase-js'), import('./supabase')]).then(
          ([{ createClient }, { ServicioPruebasSupabase }]) =>
            new ServicioPruebasSupabase(createClient(SUPABASE.url, SUPABASE.clavePublica, { auth: { persistSession: true } })),
        )
      : Promise.resolve(new ServicioPruebasDemo(() => codigoDemo));
  }
  return instancia;
}
