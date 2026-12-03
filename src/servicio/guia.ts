import type { ConfigMision, IdMision } from '../contenido/tipos';
import { clienteEva } from './index';

export type ConfigGuia = ConfigMision['asistente'];

export async function leerConfiguracionGuia(id?: IdMision) {
  const eva = (await clienteEva()).schema('eva');
  const consulta = eva.from('guia_config').select('tema,activo,nivel_maximo,limite,indicaciones');
  const { data, error } = await (id ? consulta.eq('tema', id) : consulta);
  if (error) throw new Error('No se pudo leer la configuración de la Guía.');
  return new Map<IdMision, ConfigGuia>(data.map((f) => [f.tema, {
    activo: f.activo, nivelMaximo: f.nivel_maximo, limite: f.limite, indicaciones: f.indicaciones,
  }]));
}

export async function actualizarConfiguracionGuia(misiones: ConfigMision[]) {
  const { error } = await (await clienteEva()).schema('eva').rpc('configurar_guia', {
    p_config: misiones.map(({ id, asistente }) => ({
      tema: id, activo: asistente.activo, nivel_maximo: asistente.nivelMaximo,
      limite: asistente.limite, indicaciones: asistente.indicaciones,
    })),
  });
  if (error) throw new Error('No se pudo guardar la configuración de la Guía.');
}

const MOTIVOS: Record<string, string> = {
  no_participante: 'tu cuenta requiere acceso de participante',
  en_prueba: 'tienes una prueba en curso',
  desactivada: 'la Guía está desactivada en esta misión',
  nivel: 'este nivel ya no está habilitado',
  limite: 'alcanzaste el límite de consultas de esta misión',
};

export async function autorizarGuia(id: IdMision, nivel: number) {
  const { data, error } = await (await clienteEva()).schema('eva').rpc('usar_guia', { p_tema: id, p_nivel: nivel });
  if (error) return 'no se pudo conectar con Supabase';
  return data === 'ok' ? null : MOTIVOS[data] ?? 'la Guía está temporalmente indisponible';
}
