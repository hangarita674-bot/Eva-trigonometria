import type { Magnitud } from '../contenido/tipos';
import { dentroDeTolerancia, leerNumero, type Tolerancia } from './numeros';
import type { Revision } from './pitagoras';

export type { Revision };

/** Unidades que se ofrecen en la casilla, según la magnitud (incluye distractores). */
export const UNIDADES: Record<Magnitud, string[]> = {
  longitud: ['m', 'cm', 'km', 'm²'],
  area: ['m²', 'cm²', 'm'],
  angulo: ['°', 'rad'],
  conteo: [],
};

const NOMBRE: Record<Magnitud, string> = {
  longitud: 'una longitud',
  area: 'una superficie (área)',
  angulo: 'un ángulo',
  conteo: 'una cantidad',
};

/** Convierte la respuesta a la unidad base (m, m², grados) o devuelve qué falta. */
export function leerSegunMagnitud(valor: string, unidad: string, magnitud: Magnitud): { n: number } | { revision: Revision } {
  if (!valor.trim()) return { revision: { tipo: 'falta', codigo: 'vacio', mensaje: 'Escribe tu resultado antes de revisarlo.' } };
  const n = leerNumero(valor);
  if (n === null) {
    return {
      revision: {
        tipo: 'falta',
        codigo: 'no_numero',
        mensaje:
          magnitud === 'conteo'
            ? 'Escribe solo el número (por ejemplo 4).'
            : 'Escribe solo el número en la casilla del resultado (por ejemplo 3,25) y la unidad en su propia casilla.',
      },
    };
  }
  if (magnitud === 'conteo') return { n };
  const u = unidad.trim();
  if (!u) {
    return { revision: { tipo: 'falta', codigo: 'sin_unidad', mensaje: `¿En qué unidad está tu resultado? Buscas ${NOMBRE[magnitud]}: sin unidad no se puede interpretar.` } };
  }
  if (magnitud === 'longitud') {
    if (u === 'm²') return { revision: { tipo: 'revisar', codigo: 'unidad_area', mensaje: 'Buscas una longitud, no una superficie. Revisa la unidad: ¿m o m²?' } };
    if (u === 'm') return { n };
    if (u === 'cm') return { n: n / 100 };
    if (u === 'km') return { n: n * 1000 };
  }
  if (magnitud === 'area') {
    if (u === 'm') return { revision: { tipo: 'revisar', codigo: 'unidad_longitud', mensaje: 'Buscas una superficie: su unidad es de área (m²), no de longitud.' } };
    if (u === 'm²') return { n };
    if (u === 'cm²') return { n: n / 10000 };
  }
  if (magnitud === 'angulo') {
    if (u === 'rad') {
      return {
        revision: {
          tipo: 'revisar',
          codigo: 'radianes',
          mensaje: 'Los datos de la situación están en grados. Expresa el ángulo en grados (°) y revisa que tu calculadora esté en modo DEG.',
        },
      };
    }
    if (u === '°') return { n };
  }
  return { revision: { tipo: 'falta', codigo: 'unidad_desconocida', mensaje: 'Elige una unidad de la lista.' } };
}

export interface Diagnostico {
  /** Valor (en unidad base) que produce un error frecuente. */
  valor: number;
  codigo: string;
  mensaje: string;
  /** Margen para reconocerlo; por defecto el mayor entre 0,06 y 1 %. */
  margen?: number;
}

export function cerca(x: number, y: number, margen?: number) {
  return Math.abs(x - y) <= (margen ?? Math.max(0.06, Math.abs(y) * 0.01));
}

/**
 * Revisión formativa genérica: coherente si está dentro de la tolerancia;
 * si no, el diagnóstico del error frecuente más cercano; si no, reglas de
 * plausibilidad; si no, un mensaje general. Ningún mensaje revela el resultado.
 */
export function revisarValor(
  n: number,
  esperado: number,
  tol: Tolerancia,
  mensajeCoherente: string,
  diagnosticos: Diagnostico[],
  reglas: ((n: number) => Revision | null)[] = [],
  mensajeGeneral = 'Tu resultado no corresponde a los datos de la situación. Vuelve a tu esquema: ¿qué datos conoces y qué buscas?',
): Revision {
  if (dentroDeTolerancia(n, esperado, tol)) return { tipo: 'coherente', codigo: 'coherente', mensaje: mensajeCoherente };
  const candidatos = diagnosticos
    .filter((d) => cerca(n, d.valor, d.margen) && !dentroDeTolerancia(d.valor, esperado, tol))
    .sort((a, b) => Math.abs(n - a.valor) - Math.abs(n - b.valor));
  if (candidatos.length) return { tipo: 'revisar', codigo: candidatos[0].codigo, mensaje: candidatos[0].mensaje };
  for (const r of reglas) {
    const x = r(n);
    if (x) return x;
  }
  return { tipo: 'revisar', codigo: 'no_coincide', mensaje: mensajeGeneral };
}

/** Autocomprobación: el valor correcto es coherente y cada error recibe su propio diagnóstico. */
export function autocomprobarDiagnosticos(
  nombreParte: string,
  esperado: number,
  tol: Tolerancia,
  diagnosticos: Diagnostico[],
  revisar: (n: number) => Revision,
): string[] {
  const fallas: string[] = [];
  const r0 = revisar(esperado);
  if (r0.codigo !== 'coherente') fallas.push(`Parte ${nombreParte}: el valor de referencia ${esperado.toFixed(4)} no se reconoce como coherente.`);
  for (const d of diagnosticos) {
    if (dentroDeTolerancia(d.valor, esperado, tol)) {
      fallas.push(`Parte ${nombreParte}: el error «${d.codigo}» (${d.valor.toFixed(4)}) cae dentro de la tolerancia de la respuesta correcta.`);
      continue;
    }
    const r = revisar(d.valor);
    if (r.codigo !== d.codigo) fallas.push(`Parte ${nombreParte}: ${d.valor.toFixed(4)} debería diagnosticarse como «${d.codigo}» y se diagnostica como «${r.codigo}».`);
  }
  return fallas;
}

export const rad = (g: number) => (g * Math.PI) / 180;
export const grados = (r: number) => (r * 180) / Math.PI;
