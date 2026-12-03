/**
 * Conexión real con el servicio Guía Matemática (función de servidor).
 * Solo se carga en modo real con el servidor configurado. El navegador envía
 * la consulta estructurada y el token de sesión; la clave del proveedor de IA
 * está únicamente en el servidor.
 */
import type { ConsultaGuia } from '../../supabase/functions/_shared/consulta';
import { SUPABASE } from '../servicio';
import type { ResultadoGuia } from './guia';

export async function conexionGuia(c: ConsultaGuia): Promise<ResultadoGuia> {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(SUPABASE.url, SUPABASE.clavePublica);
  const { data, error } = await sb.functions.invoke('guia-matematica', { body: c });
  if (error) {
    const motivo = /429/.test(String(error.message)) ? 'Llegaste al límite de consultas de esta misión.' : 'La Guía no está disponible ahora. Usa las pistas de la misión.';
    return { ok: false, motivo };
  }
  return { ok: true, texto: String((data as { texto?: string }).texto ?? ''), origen: 'ia' };
}
