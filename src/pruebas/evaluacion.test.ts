import { describe, expect, it } from 'vitest';
import { compararPrePost, filasExportacion, totalIntento } from '../evaluacion/resultados';
import { PROBLEMAS_DEMO, REFERENCIAS_DEMO, ServicioPruebasDemo } from '../servicio/demo';
import { DIMENSIONES, ErrorServicio, type Calificacion, type IntentoDocente } from '../servicio/tipos';

const rad = (g: number) => (g * Math.PI) / 180;
const heron = (a: number, b: number, c: number) => {
  const s = (a + b + c) / 2;
  return Math.sqrt(s * (s - a) * (s - b) * (s - c));
};

describe('problemas de ejemplo del modo demostración', () => {
  it('están rotulados como ficticios y sus referencias son correctas', () => {
    for (const id of ['A', 'B'] as const) for (const p of PROBLEMAS_DEMO[id]) expect(p.enunciado).toContain('Ejemplo ficticio');
    const num = (s: string) => Number(s.split('≈').pop()!.trim().split(' ')[0].replace(',', '.'));
    expect(num(REFERENCIAS_DEMO.A[1])).toBeCloseTo(Math.hypot(7, 2), 2);
    expect(num(REFERENCIAS_DEMO.A[2])).toBeCloseTo((50 * Math.sin(rad(61))) / Math.sin(rad(67)), 2);
    expect(num(REFERENCIAS_DEMO.A[3])).toBeCloseTo(Math.sqrt(16 ** 2 + 21 ** 2 - 2 * 16 * 21 * Math.cos(rad(75))), 2);
    expect(num(REFERENCIAS_DEMO.A[4])).toBeCloseTo(heron(8, 11, 15), 2);
    expect(num(REFERENCIAS_DEMO.B[1])).toBeCloseTo(Math.hypot(1.6, 0.9), 2);
    expect(num(REFERENCIAS_DEMO.B[2])).toBeCloseTo((40 * Math.sin(rad(47))) / Math.sin(rad(65)), 2);
    expect(num(REFERENCIAS_DEMO.B[3])).toBeCloseTo(Math.sqrt(12 ** 2 + 19 ** 2 - 2 * 12 * 19 * Math.cos(rad(100))), 2);
    expect(num(REFERENCIAS_DEMO.B[4])).toBeCloseTo(heron(6, 9, 11), 2);
  });
});

describe('servicio de demostración: mismas reglas que el servidor', () => {
  let codigo: string | null = 'DEMO-01';
  const s = new ServicioPruebasDemo(() => codigo);
  it('flujo completo con control de versión, cierre y calificación', async () => {
    await expect(s.abrirPrueba('A', 'x')).rejects.toMatchObject({ codigo: 'prueba_no_habilitada' });
    await s.cambiarEstado('A', 'habilitada', 'prueba');
    await expect(s.cambiarEstado('B', 'habilitada', '')).rejects.toMatchObject({ codigo: 'otra_prueba_habilitada' });
    const p = await s.abrirPrueba('A', 'Chrome');
    expect(p.ficticia).toBe(true);
    expect(p.problemas).toHaveLength(4);
    const v = await s.guardarRespuesta(p.intentoId, { numero: 1, campos: { resultado: '7,28 m' }, croquis: null, version: 0 }, 60);
    expect(v).toBe(1);
    await expect(s.guardarRespuesta(p.intentoId, { numero: 1, campos: {}, croquis: null, version: 0 }, 70)).rejects.toBeInstanceOf(ErrorServicio);
    codigo = 'DEMO-02';
    await expect(s.guardarRespuesta(p.intentoId, { numero: 1, campos: {}, croquis: null, version: 1 }, 70)).rejects.toMatchObject({ codigo: 'acceso_denegado' });
    codigo = 'DEMO-01';
    expect((await s.abrirPrueba('A', 'Chrome')).respuestas[0].campos.resultado).toBe('7,28 m');
    await s.entregar(p.intentoId, 1800);
    await expect(s.abrirPrueba('A', 'Chrome')).rejects.toMatchObject({ codigo: 'intento_cerrado' });
    await s.calificar({ intentoId: p.intentoId, numero: 1, dimension: 'calculo', puntaje: 2, observacion: '', confirmada: false });
    await s.calificar({ intentoId: p.intentoId, numero: 1, dimension: 'calculo', puntaje: 3, observacion: 'verifica', confirmada: true });
    const h = await s.historialCalificaciones(p.intentoId);
    expect(h.map((x) => [x.puntajeAnterior, x.puntajeNuevo])).toEqual([[null, 2], [2, 3]]);
    expect(await s.calificaciones(p.intentoId)).toHaveLength(1);
    expect((await s.historialEstados()).map((x) => x.estadoNuevo)).toEqual(['habilitada']);
  });
});

describe('resultados descriptivos', () => {
  const intento = (id: string, codigo: string, pruebaId: 'A' | 'B'): IntentoDocente => ({
    id, codigo, pruebaId, iniciadoEn: '2026-12-01T00:00:00Z', entregadoEn: '2026-12-01T01:00:00Z', estado: 'entregado', segundosActivos: 3000, dispositivo: '',
  });
  const llenar = (intentoId: string, p: (n: number, k: number) => number, confirmada = true): Calificacion[] =>
    [1, 2, 3, 4].flatMap((n) =>
      DIMENSIONES.map((d, k) => ({ intentoId, numero: n, dimension: d.id, puntaje: p(n, k) as 0 | 1 | 2 | 3, observacion: '', evaluador: 'e1', confirmada, actualizadoEn: '' })),
    );
  const intentos = [intento('a1', 'X-01', 'A'), intento('b1', 'X-01', 'B'), intento('a2', 'X-02', 'A'), intento('b2', 'X-02', 'B'), intento('a3', 'X-03', 'A')];
  const calif = [
    ...llenar('a1', () => 1), // 16
    ...llenar('b1', () => 2), // 32
    ...llenar('a2', (_n, k) => (k === 0 ? 3 : 0)), // 12
    ...llenar('b2', (_n, k) => (k === 0 ? 3 : 1)), // 12 + 12 = 24
    ...llenar('a3', () => 3, false), // sin confirmar
  ];
  it('el total es la suma de 16 celdas (0–48)', () => {
    expect(totalIntento('a1', calif)).toEqual({ total: 16, calificadas: 16, confirmadas: 16 });
    expect(totalIntento('b2', calif).total).toBe(24);
    expect(totalIntento('max', llenar('max', () => 3))).toEqual({ total: 48, calificadas: 16, confirmadas: 16 });
  });
  it('compara solo pares completos y confirmados', () => {
    const c = compararPrePost(intentos, calif);
    expect(c.pares.map((p) => [p.codigo, p.a, p.b])).toEqual([['X-01', 16, 32], ['X-02', 12, 24]]);
    expect(c.mediaDelta).toBe(14);
    expect(c.medianaDelta).toBe(14);
    expect(c.pares[1].porDimension).toEqual({ comprension: 0, representacion: 4, procedimiento: 4, calculo: 4 });
  });
  it('la exportación tiene una columna por problema y dimensión', () => {
    const csv = filasExportacion(intentos, calif).split('\r\n');
    expect(csv[0].split(';')).toHaveLength(6 + 16 + 2);
    expect(csv[1]).toContain('"16"');
    expect(csv).toHaveLength(6);
  });
});
