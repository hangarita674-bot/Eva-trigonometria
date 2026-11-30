/**
 * Primitivas criptográficas basadas en WebCrypto (estándar del navegador).
 *
 * - Credenciales de estudiantes: PBKDF2-SHA-256 con sal individual. Solo se
 *   guarda el hash, nunca la credencial.
 * - Datos locales del estudiante: AES-GCM 256 con una clave derivada de su
 *   credencial (otra persona en el mismo computador no puede leerlos).
 * - Copia para el investigador: cifrado híbrido RSA-OAEP-3072 + AES-GCM con la
 *   clave PÚBLICA del investigador. Solo la clave privada (que nunca está en el
 *   código ni en el servidor de la app) puede abrirla.
 * - Clave privada del investigador: se guarda en un archivo cifrado con una
 *   frase de paso (PBKDF2 + AES-GCM).
 */

export const PBKDF2_ITERACIONES = 120_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

function sutil(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) {
    throw new Error(
      'Este navegador no ofrece cifrado seguro (WebCrypto). Use una versión reciente de Chrome, Edge o Firefox, abierta desde https.',
    );
  }
  return s;
}

/** Copia a un ArrayBuffer nuevo (evita problemas de tipos con vistas compartidas). */
function buf(u: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(u.byteLength);
  new Uint8Array(out).set(u);
  return out;
}

export function aBase64(bytes: ArrayBuffer | Uint8Array): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}

export function deBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

export function bytesAleatorios(n: number): Uint8Array {
  const u = new Uint8Array(n);
  globalThis.crypto.getRandomValues(u);
  return u;
}

/** Comparación en tiempo constante de dos cadenas base64. */
export function igualSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function materialPBKDF2(secreto: string): Promise<CryptoKey> {
  return sutil().importKey('raw', buf(enc.encode(secreto)), 'PBKDF2', false, [
    'deriveBits',
    'deriveKey',
  ]);
}

/** Hash de verificación de una credencial (base64). */
export async function hashCredencial(
  credencial: string,
  salB64: string,
  iteraciones = PBKDF2_ITERACIONES,
): Promise<string> {
  const material = await materialPBKDF2(credencial);
  const bits = await sutil().deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: buf(deBase64(salB64)), iterations: iteraciones },
    material,
    256,
  );
  return aBase64(bits);
}

/** Clave AES-GCM derivada de un secreto (credencial o frase de paso). */
export async function derivarClaveAES(
  secreto: string,
  salB64: string,
  iteraciones = PBKDF2_ITERACIONES,
): Promise<CryptoKey> {
  const material = await materialPBKDF2(secreto);
  return sutil().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: buf(deBase64(salB64)), iterations: iteraciones },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface SobreAES {
  alg: 'AES-GCM';
  iv: string;
  datos: string;
}

export async function cifrarJSON(clave: CryptoKey, valor: unknown): Promise<SobreAES> {
  const iv = bytesAleatorios(12);
  const datos = await sutil().encrypt(
    { name: 'AES-GCM', iv: buf(iv) },
    clave,
    buf(enc.encode(JSON.stringify(valor))),
  );
  return { alg: 'AES-GCM', iv: aBase64(iv), datos: aBase64(datos) };
}

export async function descifrarJSON<T>(clave: CryptoKey, sobre: SobreAES): Promise<T> {
  const plano = await sutil().decrypt(
    { name: 'AES-GCM', iv: buf(deBase64(sobre.iv)) },
    clave,
    buf(deBase64(sobre.datos)),
  );
  return JSON.parse(dec.decode(plano)) as T;
}

/* ---------- Cifrado híbrido para el investigador ---------- */

export interface ClavePublicaInvestigador {
  /** Identificador corto de la clave (no secreto). */
  idClave: string;
  /** true si es la clave ficticia de demostración. */
  demo: boolean;
  jwk: JsonWebKey;
}

export interface SobreInvestigador {
  formato: 'EVA-sobre-v1';
  idClave: string;
  claveEnvuelta: string;
  iv: string;
  datos: string;
}

const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' } as const;

export async function importarClavePublica(jwk: JsonWebKey): Promise<CryptoKey> {
  return sutil().importKey('jwk', jwk, RSA, false, ['encrypt']);
}

export async function importarClavePrivada(jwk: JsonWebKey): Promise<CryptoKey> {
  return sutil().importKey('jwk', jwk, RSA, false, ['decrypt']);
}

export async function cifrarParaInvestigador(
  publica: ClavePublicaInvestigador,
  valor: unknown,
): Promise<SobreInvestigador> {
  const rsa = await importarClavePublica(publica.jwk);
  const crudaAES = bytesAleatorios(32);
  const aes = await sutil().importKey('raw', buf(crudaAES), 'AES-GCM', false, ['encrypt']);
  const iv = bytesAleatorios(12);
  const datos = await sutil().encrypt(
    { name: 'AES-GCM', iv: buf(iv) },
    aes,
    buf(enc.encode(JSON.stringify(valor))),
  );
  const envuelta = await sutil().encrypt(RSA, rsa, buf(crudaAES));
  crudaAES.fill(0);
  return {
    formato: 'EVA-sobre-v1',
    idClave: publica.idClave,
    claveEnvuelta: aBase64(envuelta),
    iv: aBase64(iv),
    datos: aBase64(datos),
  };
}

export async function descifrarDeInvestigador<T>(
  privada: CryptoKey,
  sobre: SobreInvestigador,
): Promise<T> {
  if (sobre.formato !== 'EVA-sobre-v1') throw new Error('Formato de archivo no reconocido.');
  const cruda = await sutil().decrypt(RSA, privada, buf(deBase64(sobre.claveEnvuelta)));
  const aes = await sutil().importKey('raw', cruda, 'AES-GCM', false, ['decrypt']);
  const plano = await sutil().decrypt(
    { name: 'AES-GCM', iv: buf(deBase64(sobre.iv)) },
    aes,
    buf(deBase64(sobre.datos)),
  );
  return JSON.parse(dec.decode(plano)) as T;
}

/* ---------- Par de claves del investigador ---------- */

export interface ArchivoClavePrivada {
  formato: 'EVA-clave-privada-v1';
  idClave: string;
  demo: boolean;
  sal: string;
  iteraciones: number;
  sobre: SobreAES;
}

export async function generarParDeClaves(): Promise<{ publica: JsonWebKey; privada: JsonWebKey }> {
  const par = await sutil().generateKey(
    { ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['encrypt', 'decrypt'],
  );
  return {
    publica: await sutil().exportKey('jwk', par.publicKey),
    privada: await sutil().exportKey('jwk', par.privateKey),
  };
}

/** Identificador corto y estable de una clave pública (huella SHA-256). */
export async function huellaClave(jwk: JsonWebKey): Promise<string> {
  const h = await sutil().digest('SHA-256', buf(enc.encode(`${jwk.n}.${jwk.e}`)));
  return aBase64(h).replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
}

export async function protegerClavePrivada(
  privada: JsonWebKey,
  idClave: string,
  frase: string,
  demo: boolean,
): Promise<ArchivoClavePrivada> {
  const sal = aBase64(bytesAleatorios(16));
  const iteraciones = 310_000;
  const clave = await derivarClaveAES(frase, sal, iteraciones);
  return {
    formato: 'EVA-clave-privada-v1',
    idClave,
    demo,
    sal,
    iteraciones,
    sobre: await cifrarJSON(clave, privada),
  };
}

export async function abrirClavePrivada(
  archivo: ArchivoClavePrivada,
  frase: string,
): Promise<CryptoKey> {
  if (archivo.formato !== 'EVA-clave-privada-v1') {
    throw new Error('El archivo no es una clave privada de la plataforma.');
  }
  const clave = await derivarClaveAES(frase, archivo.sal, archivo.iteraciones);
  let jwk: JsonWebKey;
  try {
    jwk = await descifrarJSON<JsonWebKey>(clave, archivo.sobre);
  } catch {
    throw new Error('La frase de paso no corresponde a este archivo de clave.');
  }
  return importarClavePrivada(jwk);
}
