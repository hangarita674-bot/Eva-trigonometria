import { describe, expect, it } from 'vitest';
import { dentroDeTolerancia, leerNumero, normalizarUnidad, TOLERANCIA_POR_DEFECTO } from '../matematica/numeros';
import {
  autocomprobarReto, cateto, hipotenusa, referencias,
  revisarDecisionA, revisarParteA as rA, revisarParteB as rB, type DatosReto,
} from '../matematica/pitagoras';

const D: DatosReto = { hipotenusa: 7, catetoConocido: 2, alturaObjetivo: 6.8, distractor: 8.5 };
const TA = { absoluta: 0.05, relativa: 0.01 };
const TB = { absoluta: 0.02, relativa: 0 };
const revisarParteA = (v: string, u: string) => rA(v, u, D, TA);
const revisarParteB = (v: string, u: string) => rB(v, u, D, TB);
const { alturaA: ESPERADO_A, baseB: ESPERADO_B } = referencias(D);

describe('lectura de números escritos por estudiantes', () => {
  it('acepta coma y punto decimal', () => {
    expect(leerNumero('6,71')).toBe(6.71);
    expect(leerNumero('6.71')).toBe(6.71);
    expect(leerNumero(' 1.234,5 ')).toBe(1234.5);
    expect(leerNumero('≈ 6,7')).toBe(6.7);
  });
  it('rechaza texto no numérico', () => {
    expect(leerNumero('seis')).toBeNull();
    expect(leerNumero('6,7 m')).toBeNull();
    expect(leerNumero('')).toBeNull();
  });
  it('normaliza unidades', () => {
    expect(normalizarUnidad('metros')).toBe('m');
    expect(normalizarUnidad('m2')).toBe('m²');
    expect(normalizarUnidad('')).toBe('');
    expect(normalizarUnidad('pies')).toBe('otra');
  });
});

describe('relaciones del triángulo rectángulo', () => {
  it('hipotenusa y cateto', () => {
    expect(hipotenusa(3, 4)).toBeCloseTo(5);
    expect(cateto(5, 3)).toBeCloseTo(4);
    expect(cateto(3, 5)).toBeNull();
  });
  it('valores esperados del reto', () => {
    expect(ESPERADO_A).toBeCloseTo(Math.sqrt(45), 10); // ≈ 6,708 m
    expect(ESPERADO_B).toBeCloseTo(Math.sqrt(2.76), 10); // ≈ 1,661 m
    expect(ESPERADO_A).toBeLessThan(D.alturaObjetivo); // no alcanza
  });
  it('tolerancia por defecto = máx(1 %, 0,05)', () => {
    expect(dentroDeTolerancia(6.67, ESPERADO_A, TOLERANCIA_POR_DEFECTO)).toBe(true);
    expect(dentroDeTolerancia(6.6, ESPERADO_A, TOLERANCIA_POR_DEFECTO)).toBe(false);
    expect(dentroDeTolerancia(1.04, 1, TOLERANCIA_POR_DEFECTO)).toBe(true);
  });
});

describe('revisión formativa de la parte A', () => {
  it('reconoce un resultado coherente, también en cm', () => {
    expect(revisarParteA('6,71', 'm').tipo).toBe('coherente');
    expect(revisarParteA('6.7', 'm').tipo).toBe('coherente');
    expect(revisarParteA('670,8', 'cm').tipo).toBe('coherente');
  });
  it('pide la unidad y separa el número', () => {
    expect(revisarParteA('6,71', '').codigo).toBe('sin_unidad');
    expect(revisarParteA('6,71 m', 'm').codigo).toBe('no_numero');
    expect(revisarParteA('', 'm').codigo).toBe('vacio');
    expect(revisarParteA('6,71', 'm²').codigo).toBe('unidad_area');
  });
  it('diagnostica errores frecuentes sin dar la respuesta', () => {
    const casos: [string, string][] = [
      ['7,28', 'sumo_cuadrados'],
      ['5', 'resto_longitudes'],
      ['45', 'sin_raiz'],
      ['8', 'mayor_que_hipotenusa'],
      ['3', 'no_coincide'],
    ];
    for (const [v, codigo] of casos) {
      const r = revisarParteA(v, 'm');
      expect(r.codigo, v).toBe(codigo);
      expect(r.mensaje).not.toMatch(/6[,.]7/);
    }
  });
  it('revisa la decisión', () => {
    expect(revisarDecisionA('no_alcanza', D).tipo).toBe('coherente');
    expect(revisarDecisionA('alcanza', D).tipo).toBe('revisar');
    expect(revisarDecisionA('', D).tipo).toBe('falta');
  });
});

describe('revisión formativa de la parte B', () => {
  it('usa una tolerancia estricta (±2 cm)', () => {
    expect(revisarParteB('1,66', 'm').tipo).toBe('coherente');
    expect(revisarParteB('1,7', 'm').codigo).toBe('redondeo');
    expect(revisarParteB('2', 'm').codigo).toBe('repite_dato');
    expect(revisarParteB('2,76', 'm').codigo).toBe('sin_raiz');
    expect(revisarParteB('0,2', 'm').codigo).toBe('resto_longitudes');
    expect(revisarParteB('9,76', 'm').codigo).toBe('sumo_cuadrados');
  });
});

describe('autocomprobación de los diagnósticos', () => {
  it('los datos de la misión no generan diagnósticos ambiguos', () => {
    expect(autocomprobarReto(D, TA, TB)).toEqual([]);
  });
  it('detecta datos que harían ambiguos los diagnósticos', () => {
    // Datos casi degenerados: varios errores frecuentes dan valores casi iguales
    const raro: DatosReto = { hipotenusa: 2, catetoConocido: 1.9, alturaObjetivo: 1.95, distractor: 3 };
    expect(autocomprobarReto(raro, TA, TB).length).toBeGreaterThan(0);
  });
});
