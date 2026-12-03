/** Cálculos descriptivos y exportación de las pruebas A y B (sin inferencia causal). */
import { DIMENSIONES, type Calificacion, type Dimension, type IntentoDocente } from '../servicio/tipos';

/**
 * Puntaje de un intento. Si hay varios evaluadores, se usa el puntaje confirmado
 * del primer evaluador que confirmó; la doble calificación se analiza aparte.
 */
export function puntajesConsolidados(intentoId: string, calif: Calificacion[]) {
  const propias = calif.filter((c) => c.intentoId === intentoId).sort((a, b) => (a.evaluador < b.evaluador ? -1 : 1));
  const porCelda = new Map<string, Calificacion>();
  for (const c of propias) {
    const k = `${c.numero}|${c.dimension}`;
    const prev = porCelda.get(k);
    if (!prev || (!prev.confirmada && c.confirmada)) porCelda.set(k, c);
  }
  return [...porCelda.values()];
}

export function totalIntento(intentoId: string, calif: Calificacion[]) {
  const celdas = puntajesConsolidados(intentoId, calif);
  return {
    total: celdas.reduce((s, c) => s + c.puntaje, 0),
    calificadas: celdas.length,
    confirmadas: celdas.filter((c) => c.confirmada).length,
  };
}

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};
const media = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

export interface ResumenComparacion {
  pares: { codigo: string; a: number; b: number; porDimension: Record<Dimension, number> }[];
  mediaA: number;
  mediaB: number;
  mediaDelta: number;
  medianaDelta: number;
  minDelta: number;
  maxDelta: number;
}

/** Δᵢ = Bᵢ − Aᵢ solo para participantes con ambas pruebas entregadas y las 16 dimensiones confirmadas en cada una. */
export function compararPrePost(intentos: IntentoDocente[], calif: Calificacion[]): ResumenComparacion {
  const completo = (i: IntentoDocente) => i.estado === 'entregado' && totalIntento(i.id, calif).confirmadas === 16;
  const pares: ResumenComparacion['pares'] = [];
  const codigos = [...new Set(intentos.map((i) => i.codigo))].sort();
  for (const codigo of codigos) {
    const a = intentos.find((i) => i.codigo === codigo && i.pruebaId === 'A');
    const b = intentos.find((i) => i.codigo === codigo && i.pruebaId === 'B');
    if (!a || !b || !completo(a) || !completo(b)) continue;
    const ca = puntajesConsolidados(a.id, calif);
    const cb = puntajesConsolidados(b.id, calif);
    const porDimension = Object.fromEntries(
      DIMENSIONES.map((d) => [
        d.id,
        cb.filter((c) => c.dimension === d.id).reduce((s, c) => s + c.puntaje, 0) - ca.filter((c) => c.dimension === d.id).reduce((s, c) => s + c.puntaje, 0),
      ]),
    ) as Record<Dimension, number>;
    pares.push({ codigo, a: totalIntento(a.id, calif).total, b: totalIntento(b.id, calif).total, porDimension });
  }
  const deltas = pares.map((p) => p.b - p.a);
  return {
    pares,
    mediaA: pares.length ? media(pares.map((p) => p.a)) : 0,
    mediaB: pares.length ? media(pares.map((p) => p.b)) : 0,
    mediaDelta: pares.length ? media(deltas) : 0,
    medianaDelta: pares.length ? mediana(deltas) : 0,
    minDelta: pares.length ? Math.min(...deltas) : 0,
    maxDelta: pares.length ? Math.max(...deltas) : 0,
  };
}

/** CSV (separador «;» y coma decimal, para abrir en Excel en español). */
export function filasExportacion(intentos: IntentoDocente[], calif: Calificacion[]): string {
  const cab = ['codigo', 'prueba', 'estado', 'inicio', 'entrega', 'minutos_efectivos'];
  for (let n = 1; n <= 4; n++) for (const d of DIMENSIONES) cab.push(`p${n}_${d.id}`);
  cab.push('total_0_48', 'dimensiones_confirmadas');
  const filas = intentos.map((i) => {
    const celdas = puntajesConsolidados(i.id, calif);
    const t = totalIntento(i.id, calif);
    const fila: (string | number)[] = [i.codigo, i.pruebaId, i.estado, i.iniciadoEn, i.entregadoEn ?? '', (i.segundosActivos / 60).toFixed(1).replace('.', ',')];
    for (let n = 1; n <= 4; n++) for (const d of DIMENSIONES) fila.push(celdas.find((c) => c.numero === n && c.dimension === d.id)?.puntaje ?? '');
    fila.push(t.total, t.confirmadas);
    return fila;
  });
  return [cab, ...filas].map((f) => f.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
}

export function descargarTexto(nombre: string, texto: string, tipo = 'text/plain') {
  const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: `${tipo};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
