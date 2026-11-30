/**
 * Utilidades numéricas para respuestas escritas por estudiantes en Colombia:
 * aceptan coma o punto decimal y separadores de miles con punto o espacio.
 */

export function leerNumero(texto: string): number | null {
  if (!texto) return null;
  let t = texto.trim().replace(/\s+/g, '').replace(/[≈~]/g, '');
  if (!t) return null;
  // "6,71" → 6.71 ; "1.234,5" → 1234.5 ; "6.71" → 6.71
  if (t.includes(',') && t.includes('.')) {
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (t.includes(',')) {
    t = t.replace(',', '.');
  }
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Formato colombiano con n decimales: 6.7082 → "6,71" */
export function formatear(n: number, decimales = 2): string {
  return n.toLocaleString('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

export interface Tolerancia {
  /** Error absoluto admitido, en la unidad pedida. */
  absoluta: number;
  /** Error relativo admitido (0,01 = 1 %). */
  relativa: number;
}

/** Tolerancia por defecto: el mayor entre ±1 % y ±0,05 de la unidad. */
export const TOLERANCIA_POR_DEFECTO: Tolerancia = { absoluta: 0.05, relativa: 0.01 };

export function dentroDeTolerancia(valor: number, esperado: number, tol: Tolerancia): boolean {
  const margen = Math.max(tol.absoluta, Math.abs(esperado) * tol.relativa);
  return Math.abs(valor - esperado) <= margen + 1e-9;
}

export type Unidad = 'm' | 'cm' | 'km' | 'm²' | '';

export function normalizarUnidad(texto: string): Unidad | 'otra' {
  const t = texto.trim().toLowerCase().replace(/\s+/g, '').replace(/\.$/, '');
  if (!t) return '';
  if (['m', 'metro', 'metros', 'mts', 'mt'].includes(t)) return 'm';
  if (['cm', 'centimetro', 'centímetro', 'centimetros', 'centímetros'].includes(t)) return 'cm';
  if (['km', 'kilometro', 'kilómetro', 'kilometros', 'kilómetros'].includes(t)) return 'km';
  if (['m2', 'm²', 'm^2', 'metroscuadrados'].includes(t)) return 'm²';
  return 'otra';
}

/** Convierte a metros cuando la unidad es de longitud. */
export function aMetros(valor: number, unidad: Unidad | 'otra'): number | null {
  if (unidad === 'm') return valor;
  if (unidad === 'cm') return valor / 100;
  if (unidad === 'km') return valor * 1000;
  return null;
}

/** Formato sin ceros sobrantes: 2 → "2", 6.8 → "6,8", 1.66 → "1,66" */
export function formatearDato(n: number, maxDecimales = 2): string {
  return n.toLocaleString('es-CO', { maximumFractionDigits: maxDecimales });
}
