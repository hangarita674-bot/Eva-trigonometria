import { hashCredencial, igualSeguro } from './cripto';

/**
 * La credencial de acceso es DISTINTA del código de investigación.
 * - Código de investigación (TA-01…): identificador seudónimo para el análisis.
 *   El estudiante no lo escribe y no sirve para entrar.
 * - Credencial de acceso (p. ej. KX7P-M29Q-T4WZ): secreto individual impreso en
 *   una tarjeta. Solo se guarda su hash PBKDF2.
 */

/** Alfabeto sin caracteres ambiguos (0/O, 1/I/L). 31 símbolos. */
export const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LONGITUD_CREDENCIAL = 12; // ≈ 59 bits de entropía

export interface RegistroParticipante {
  codigo: string; // TA-01, R-01…
  tipo: 'participante' | 'reserva';
  sal: string; // sal del hash de verificación
  hash: string; // PBKDF2(credencial, sal)
  salDatos: string; // sal para derivar la clave de cifrado local
  iteraciones: number;
}

export function normalizarCredencial(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/[\s\-_.]/g, '');
}

/** Formato de presentación: XXXX-XXXX-XXXX */
export function formatearCredencial(normalizada: string): string {
  return normalizada.match(/.{1,4}/g)?.join('-') ?? normalizada;
}

export function formatoValido(normalizada: string): boolean {
  if (normalizada.length !== LONGITUD_CREDENCIAL) return false;
  return [...normalizada].every((c) => ALFABETO.includes(c));
}

export function generarCredencial(): string {
  const out: string[] = [];
  const u = new Uint32Array(LONGITUD_CREDENCIAL);
  globalThis.crypto.getRandomValues(u);
  for (const x of u) out.push(ALFABETO[x % ALFABETO.length]);
  return out.join('');
}

/**
 * Busca a qué registro corresponde una credencial. Devuelve null si no
 * corresponde a ninguno. Recorre todos los registros (sin cortar al primer
 * acierto) para no revelar información por el tiempo de respuesta.
 */
export async function verificarCredencial(
  texto: string,
  registros: RegistroParticipante[],
): Promise<RegistroParticipante | null> {
  const normalizada = normalizarCredencial(texto);
  if (!formatoValido(normalizada)) return null;
  const hashes = await Promise.all(
    registros.map((r) => hashCredencial(normalizada, r.sal, r.iteraciones)),
  );
  let encontrado: RegistroParticipante | null = null;
  hashes.forEach((h, i) => {
    if (igualSeguro(h, registros[i].hash) && !encontrado) encontrado = registros[i];
  });
  return encontrado;
}
