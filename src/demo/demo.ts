/**
 * Modo demostración sin secretos en el código.
 *
 * El repositorio público NO contiene participantes, credenciales ni claves.
 * Todo se genera en el navegador de quien prueba la plataforma:
 *  - Participantes ficticios DEMO-01, DEMO-02…: su credencial se muestra una
 *    sola vez; en el navegador queda solo el hash (PBKDF2).
 *  - Par de claves del investigador de demostración: la clave privada se
 *    guarda en este navegador como clave no exportable.
 * Nada de esto sale del equipo.
 */
import { abrir, ALMACEN_DEMO } from '../datos/almacen';
import {
  aBase64,
  bytesAleatorios,
  generarParDeClaves,
  hashCredencial,
  huellaClave,
  importarClavePrivada,
  PBKDF2_ITERACIONES,
  type ClavePublicaInvestigador,
} from '../seguridad/cripto';
import { formatearCredencial, generarCredencial, type RegistroParticipante } from '../seguridad/credenciales';

interface ClaveGuardada {
  id: 'clave';
  idClave: string;
  publica: JsonWebKey;
  /** CryptoKey no exportable si el navegador lo permite; si no, JWK. */
  privada: CryptoKey | JsonWebKey;
}

interface RegistroGuardado {
  id: 'registro';
  participantes: RegistroParticipante[];
}

let clavePromesa: Promise<{ publica: ClavePublicaInvestigador; privada: CryptoKey }> | null = null;

async function crearClave(): Promise<{ publica: ClavePublicaInvestigador; privada: CryptoKey }> {
  const db = await abrir();
  const guardada = (await db.get(ALMACEN_DEMO, 'clave')) as ClaveGuardada | undefined;
  if (guardada) {
    const privada = guardada.privada instanceof CryptoKey ? guardada.privada : await importarClavePrivada(guardada.privada);
    return { publica: { idClave: guardada.idClave, demo: true, jwk: guardada.publica }, privada };
  }
  const par = await generarParDeClaves();
  const idClave = `DEMO-${await huellaClave(par.publica)}`;
  const privada = await importarClavePrivada(par.privada); // no exportable
  try {
    await db.put(ALMACEN_DEMO, { id: 'clave', idClave, publica: par.publica, privada } satisfies ClaveGuardada);
  } catch {
    // Algunos entornos no pueden guardar CryptoKey: se guarda como JWK, solo en este navegador.
    await db.put(ALMACEN_DEMO, { id: 'clave', idClave, publica: par.publica, privada: par.privada } satisfies ClaveGuardada);
  }
  return { publica: { idClave, demo: true, jwk: par.publica }, privada };
}

/** Clave del investigador de demostración de ESTE navegador (se crea la primera vez). */
export function claveDemo() {
  if (!clavePromesa) {
    clavePromesa = crearClave().catch((e) => {
      clavePromesa = null;
      throw e;
    });
  }
  return clavePromesa;
}

export async function participantesDemo(): Promise<RegistroParticipante[]> {
  const db = await abrir();
  const r = (await db.get(ALMACEN_DEMO, 'registro')) as RegistroGuardado | undefined;
  return r?.participantes ?? [];
}

async function guardarParticipantes(lista: RegistroParticipante[]) {
  const db = await abrir();
  await db.put(ALMACEN_DEMO, { id: 'registro', participantes: lista } satisfies RegistroGuardado);
}

/** Crea un participante ficticio. La credencial se devuelve UNA vez y no se guarda. */
export async function crearParticipanteDemo(iteraciones = PBKDF2_ITERACIONES): Promise<{ codigo: string; credencial: string }> {
  const lista = await participantesDemo();
  const numeros = lista.map((p) => Number(p.codigo.replace(/\D/g, ''))).filter(Number.isFinite);
  const codigo = `DEMO-${String((numeros.length ? Math.max(...numeros) : 0) + 1).padStart(2, '0')}`;
  const credencial = generarCredencial();
  const sal = aBase64(bytesAleatorios(16));
  const registro: RegistroParticipante = {
    codigo,
    tipo: 'participante',
    sal,
    hash: await hashCredencial(credencial, sal, iteraciones),
    salDatos: aBase64(bytesAleatorios(16)),
    iteraciones,
  };
  await guardarParticipantes([...lista, registro]);
  return { codigo, credencial: formatearCredencial(credencial) };
}

/**
 * Agrega el registro que viene dentro de un respaldo (para continuar en otro
 * computador). El registro no contiene la credencial: solo su hash.
 */
export async function importarRegistroDemo(r: RegistroParticipante): Promise<'agregado' | 'ya_existia' | 'conflicto'> {
  const lista = await participantesDemo();
  const igual = lista.find((p) => p.codigo === r.codigo);
  if (igual) return igual.hash === r.hash && igual.sal === r.sal ? 'ya_existia' : 'conflicto';
  await guardarParticipantes([...lista, r]);
  return 'agregado';
}
