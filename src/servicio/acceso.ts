import { clienteEva } from './index';
import { aBase64, derivarClaveAES } from '../seguridad/cripto';

export async function iniciarAcceso(correo: string, credencial: string) {
  const sb = await clienteEva();
  const { data, error } = await sb.auth.signInWithPassword({ email: correo, password: credencial });
  if (error || !data.user) {
    if (error?.status && error.status >= 400 && error.status < 500) return null;
    throw new Error('No se pudo conectar con el servicio de acceso.');
  }
  return data.user.id;
}

export async function cerrarAcceso() {
  const sb = await clienteEva();
  // El cliente no conserva tokens en el disco. Limpiarlos también sin conexión.
  await sb.auth.signOut({ scope: 'local' });
}

export async function verificarDocente() {
  const { data, error } = await (await clienteEva()).schema('eva').rpc('es_docente');
  if (error) throw new Error('No se pudo verificar el acceso docente.');
  return data === true;
}

export async function accesoEstudiante(codigo: string, credencial: string) {
  const id = await iniciarAcceso(`${codigo.toLowerCase()}@participantes.eva`, credencial);
  if (!id) return null;
  try {
    const { data, error } = await (await clienteEva()).schema('eva').rpc('codigo_actual');
    if (error) throw new Error('No se pudo verificar el código de participante.');
    if (data !== codigo) {
      await cerrarAcceso();
      return null;
    }
    const sal = aBase64(new TextEncoder().encode(`EVA:formativa:v1:${id}`));
    return { id, clave: await derivarClaveAES(credencial, sal, 310_000) };
  } catch (e) {
    await cerrarAcceso();
    throw e;
  }
}
