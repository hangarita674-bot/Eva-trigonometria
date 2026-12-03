import { openDB, type IDBPDatabase } from 'idb';
import {
  cifrarJSON,
  cifrarParaInvestigador,
  descifrarJSON,
  type ClavePublicaInvestigador,
  type SobreAES,
  type SobreInvestigador,
} from '../seguridad/cripto';
import type { EstadoParticipante } from './tipos';

/**
 * Almacenamiento local en IndexedDB.
 * Cada registro guarda DOS copias cifradas del mismo estado:
 *  - paraEstudiante: AES-GCM con clave derivada de su credencial (para retomar).
 *  - paraInvestigador: cifrado con la clave pública del investigador (para recolectar).
 * Nada se guarda en claro. Nada se envía fuera del equipo.
 */

const NOMBRE_BD = 'eva-trigonometria';
const VERSION_BD = 3;
const ALMACEN_REAL = 'estados-reales';
const ALMACEN = 'estados';
/** Datos del modo demostración generados en este navegador (participantes ficticios y clave de prueba). */
export const ALMACEN_DEMO = 'demo';

export interface RegistroLocal {
  codigo: string;
  modo: string;
  actualizado: string;
  paraEstudiante: SobreAES;
  paraInvestigador: SobreInvestigador;
}

export interface ControlCopia {
  cuenta: string;
  revision: number;
  envio: string;
  sincronizado: boolean;
  envioIntentado?: string;
}

export type RegistroSincronizable = RegistroLocal & ControlCopia;

export async function leerRegistroReal(cuenta: string): Promise<RegistroSincronizable | undefined> {
  return (await abrir()).get(ALMACEN_REAL, cuenta);
}

export async function guardarRegistroReal(registro: RegistroSincronizable) {
  await (await abrir()).put(ALMACEN_REAL, registro);
}

export async function actualizarControlReal(cuenta: string, actualizar: (r: RegistroSincronizable) => RegistroSincronizable) {
  const tx = (await abrir()).transaction(ALMACEN_REAL, 'readwrite');
  const registro = await tx.store.get(cuenta) as RegistroSincronizable | undefined;
  if (registro) await tx.store.put(actualizar(registro));
  await tx.done;
}

let bd: Promise<IDBPDatabase> | null = null;

export function abrir(): Promise<IDBPDatabase> {
  if (!bd) {
    bd = openDB(NOMBRE_BD, VERSION_BD, {
      // Las actualizaciones de versión SOLO agregan almacenes: nunca borran respuestas.
      upgrade(db) {
        if (!db.objectStoreNames.contains(ALMACEN)) {
          db.createObjectStore(ALMACEN, { keyPath: 'codigo' });
        }
        if (!db.objectStoreNames.contains(ALMACEN_REAL)) {
          db.createObjectStore(ALMACEN_REAL, { keyPath: 'cuenta' });
        }
        if (!db.objectStoreNames.contains(ALMACEN_DEMO)) {
          db.createObjectStore(ALMACEN_DEMO, { keyPath: 'id' });
        }
      },
    });
  }
  return bd;
}

/** Solo para pruebas automatizadas. */
export function _reiniciarConexion() {
  bd = null;
}

export async function guardarEstado(
  estado: EstadoParticipante,
  claveEstudiante: CryptoKey,
  publica: ClavePublicaInvestigador,
  controlar?: () => ControlCopia,
): Promise<RegistroLocal> {
  const registro: RegistroLocal = {
    codigo: estado.codigo,
    modo: estado.modo,
    actualizado: estado.actualizado,
    paraEstudiante: await cifrarJSON(claveEstudiante, estado),
    paraInvestigador: await cifrarParaInvestigador(publica, estado),
  };
  if (controlar) {
    const sincronizable = { ...registro, ...controlar() };
    await guardarRegistroReal(sincronizable);
    return sincronizable;
  }
  const db = await abrir();
  await db.put(ALMACEN, registro);
  // Verificación de escritura: se relee para confirmar que quedó guardado.
  const leido = (await db.get(ALMACEN, estado.codigo)) as RegistroLocal | undefined;
  if (!leido || leido.actualizado !== registro.actualizado) {
    throw new Error('No se pudo confirmar el guardado en este equipo.');
  }
  return registro;
}

export async function leerEstado(
  codigo: string,
  claveEstudiante: CryptoKey,
): Promise<EstadoParticipante | null> {
  const db = await abrir();
  const r = (await db.get(ALMACEN, codigo)) as RegistroLocal | undefined;
  if (!r) return null;
  return descifrarJSON<EstadoParticipante>(claveEstudiante, r.paraEstudiante);
}

export async function leerRegistro(codigo: string): Promise<RegistroLocal | null> {
  const db = await abrir();
  return ((await db.get(ALMACEN, codigo)) as RegistroLocal | undefined) ?? null;
}

export async function listarRegistros(): Promise<RegistroLocal[]> {
  const db = await abrir();
  return (await db.getAll(ALMACEN)) as RegistroLocal[];
}

/** Pide al navegador que no borre el almacenamiento por falta de espacio. */
export async function solicitarPersistencia(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* sin soporte */
  }
  return false;
}
