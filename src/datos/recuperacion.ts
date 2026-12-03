import {
  aBase64, bytesAleatorios, cifrarJSON, deBase64, descifrarJSON, type SobreAES,
} from '../seguridad/cripto';
import { migrarEstado, type EstadoParticipante } from './tipos';

const FORMATO = 'EVA-recuperacion-v1';

export interface ArchivoRecuperacion {
  formato: typeof FORMATO;
  sobre: SobreAES;
}

export interface Recuperacion {
  archivo: ArchivoRecuperacion;
  codigoTransferencia: string;
}

async function claveTransferencia(codigo: string) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(codigo)) throw new Error();
  const material = new Uint8Array(deBase64(codigo));
  return crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function crearRecuperacion(estado: EstadoParticipante, cuenta: string, envio: string | null): Promise<Recuperacion> {
  const codigoTransferencia = aBase64(bytesAleatorios(32));
  const clave = await claveTransferencia(codigoTransferencia);
  return {
    archivo: { formato: FORMATO, sobre: await cifrarJSON(clave, { cuenta, envio, estado }) },
    codigoTransferencia,
  };
}

export async function abrirRecuperacion(recuperacion: Recuperacion, cuenta: string, codigo: string, envio: string | null) {
  const { archivo, codigoTransferencia } = recuperacion;
  if (archivo?.formato !== FORMATO || archivo.sobre?.alg !== 'AES-GCM') {
    throw new Error('Selecciona el archivo de recuperación generado por el docente.');
  }
  let datos: { cuenta: string; envio: string | null; estado: EstadoParticipante };
  try {
    const clave = await claveTransferencia(codigoTransferencia.trim());
    datos = await descifrarJSON(clave, archivo.sobre);
    if (datos.cuenta !== cuenta || datos.estado.codigo !== codigo || datos.estado.modo !== 'real') throw new Error();
  } catch {
    throw new Error('El archivo o el código de recuperación no corresponde a esta cuenta.');
  }
  if (datos.envio !== envio) throw new Error('La evidencia del servidor cambió. Pide al docente un archivo de recuperación actualizado.');
  return migrarEstado(datos.estado);
}

/** También sirve para guardar el sobre del investigador cuando se perdió la contraseña. */
export class ErrorRecuperacion extends Error {
  readonly tieneCopiaLocal: boolean;
  constructor(mensaje: string, tieneCopiaLocal: boolean) {
    super(mensaje);
    this.tieneCopiaLocal = tieneCopiaLocal;
  }
}
