import { clienteEva } from './index';
import type { RegistroSincronizable } from '../datos/almacen';
import type { ModalidadAyuda } from '../datos/tipos';
import type { SobreAES, SobreInvestigador } from '../seguridad/cripto';

export interface CopiaRemota {
  codigo: string;
  revision: number;
  envio: string;
  cifrado: { estudiante: SobreAES; investigador: SobreInvestigador };
}

export async function leerCopiaRemota(codigo: string) {
  const { data, error } = await (await clienteEva()).schema('eva').from('evidencias_formativas')
    .select('codigo,revision,envio,cifrado').eq('codigo', codigo).eq('mision', 'sesion').abortSignal(AbortSignal.timeout(8000)).maybeSingle();
  if (error) throw new Error('No se pudo comprobar la copia del servidor.');
  return data as CopiaRemota | null;
}

export async function enviarCopia(registro: RegistroSincronizable, version: string, modalidad: ModalidadAyuda) {
  const { data, error } = await (await clienteEva()).schema('eva').rpc('guardar_evidencia', {
    p_revision: registro.revision,
    p_envio: registro.envio,
    p_version: version,
    p_modalidad: modalidad,
    p_cifrado: { estudiante: registro.paraEstudiante, investigador: registro.paraInvestigador },
  }).abortSignal(AbortSignal.timeout(8000));
  if (error?.message === 'conflicto_evidencia') return null;
  if (error) throw new Error('No se pudo sincronizar la copia cifrada.');
  return data as number;
}

export async function listarParticipantesDocente() {
  const eva = (await clienteEva()).schema('eva');
  const { data: lista, error } = await eva.from('participantes').select('codigo,activo,user_id').order('codigo');
  if (error) throw new Error('No se pudo leer la lista de participantes.');
  return lista as { codigo: string; activo: boolean; user_id: string | null }[];
}

// Consultar páginas pequeñas para acotar la memoria aun con croquis grandes.
export async function* leerCopiasDocente() {
  const eva = (await clienteEva()).schema('eva');
  for (let desde = 0; ; desde += 5) {
    const { data, error } = await eva.from('evidencias_formativas').select('codigo,envio,cifrado')
      .eq('mision', 'sesion').order('codigo').range(desde, desde + 4);
    if (error) throw new Error('No se pudieron leer las evidencias del servidor.');
    yield* data as Pick<CopiaRemota, 'codigo' | 'envio' | 'cifrado'>[];
    if (data.length < 5) return;
  }
}

export async function cambiarParticipante(codigo: string, activo: boolean) {
  const { data, error } = await (await clienteEva()).schema('eva').from('participantes')
    .update({ activo }).eq('codigo', codigo).select('codigo').single();
  if (error || !data) throw new Error('No se pudo actualizar el acceso del participante.');
}
