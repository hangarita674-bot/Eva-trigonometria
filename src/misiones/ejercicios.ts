/**
 * Ejercicios progresivos de las misiones.
 * Las respuestas NUNCA se escriben a mano en el contenido: cada ejercicio
 * numérico declara un cálculo y sus argumentos, y aquí se calculan la
 * respuesta de referencia y los resultados de los errores frecuentes.
 * Así, si el docente cambia un dato, el solucionario se recalcula.
 */
import { leerSegunMagnitud } from '../matematica/revision';
import type { Magnitud } from '../contenido/tipos';

const rad = (g: number) => (g * Math.PI) / 180;
const grados = (r: number) => (r * 180) / Math.PI;

export interface DefCalculo {
  nombre: string;
  argumentos: string[];
  magnitud: Magnitud;
  unidad: string;
  calcular: (a: number[]) => number;
  /** Expresión legible para el solucionario docente. */
  expresion: (a: number[]) => string;
  errores: Record<string, { calcular: (a: number[]) => number; mensaje: string }>;
}

const f = (x: number) => (Math.round(x * 100) / 100).toString().replace('.', ',');
const heronArea = (a: number, b: number, c: number) => {
  const s = (a + b + c) / 2;
  return Math.sqrt(s * (s - a) * (s - b) * (s - c));
};

export const CALCULOS: Record<string, DefCalculo> = {
  hipotenusa: {
    nombre: 'Hipotenusa con dos catetos',
    argumentos: ['cateto 1', 'cateto 2'],
    magnitud: 'longitud',
    unidad: 'm',
    calcular: ([a, b]) => Math.hypot(a, b),
    expresion: ([a, b]) => `√(${f(a)}² + ${f(b)}²)`,
    errores: {
      suma: { calcular: ([a, b]) => a + b, mensaje: 'Parece que sumaste los catetos. En un triángulo rectángulo se suman sus cuadrados, no sus longitudes.' },
      sin_raiz: { calcular: ([a, b]) => a * a + b * b, mensaje: 'Ese número es la suma de los cuadrados. Falta un último paso para volver a una longitud.' },
    },
  },
  cateto: {
    nombre: 'Cateto con hipotenusa y otro cateto',
    argumentos: ['hipotenusa', 'cateto conocido'],
    magnitud: 'longitud',
    unidad: 'm',
    calcular: ([c, a]) => Math.sqrt(c * c - a * a),
    expresion: ([c, a]) => `√(${f(c)}² − ${f(a)}²)`,
    errores: {
      suma_cuadrados: { calcular: ([c, a]) => Math.hypot(c, a), mensaje: 'Tu resultado es mayor que la hipotenusa. ¿Sumaste los cuadrados cuando debías restarlos?' },
      sin_raiz: { calcular: ([c, a]) => c * c - a * a, mensaje: 'Ese número es una diferencia de cuadrados. Falta un paso para obtener la longitud.' },
    },
  },
  tercer_angulo: {
    nombre: 'Tercer ángulo de un triángulo',
    argumentos: ['ángulo 1', 'ángulo 2'],
    magnitud: 'angulo',
    unidad: '°',
    calcular: ([a, b]) => 180 - a - b,
    expresion: ([a, b]) => `180° − ${f(a)}° − ${f(b)}°`,
    errores: {
      suma: { calcular: ([a, b]) => a + b, mensaje: 'Sumaste los dos ángulos conocidos. ¿Cuánto deben sumar los tres ángulos del triángulo?' },
      vuelta: { calcular: ([a, b]) => 360 - a - b, mensaje: 'Restaste de 360°. Los ángulos interiores de un triángulo suman la mitad de una vuelta.' },
    },
  },
  senos_lado: {
    nombre: 'Lado por ley de senos',
    argumentos: ['lado conocido', 'ángulo opuesto al lado conocido', 'ángulo opuesto al lado buscado'],
    magnitud: 'longitud',
    unidad: 'm',
    calcular: ([l, A, B]) => (l * Math.sin(rad(B))) / Math.sin(rad(A)),
    expresion: ([l, A, B]) => `${f(l)} · sen ${f(B)}° / sen ${f(A)}°`,
    errores: {
      invertida: { calcular: ([l, A, B]) => (l * Math.sin(rad(A))) / Math.sin(rad(B)), mensaje: 'La proporción parece invertida. Revisa que cada lado quede con el seno de SU ángulo opuesto.' },
      radianes: { calcular: ([l, A, B]) => (l * Math.sin(B)) / Math.sin(A), mensaje: 'Ese resultado aparece cuando la calculadora está en radianes. Cámbiala a grados (DEG).' },
    },
  },
  cosenos_lado: {
    nombre: 'Lado por ley de cosenos',
    argumentos: ['lado 1', 'lado 2', 'ángulo comprendido'],
    magnitud: 'longitud',
    unidad: 'm',
    calcular: ([a, b, t]) => Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(rad(t))),
    expresion: ([a, b, t]) => `√(${f(a)}² + ${f(b)}² − 2·${f(a)}·${f(b)}·cos ${f(t)}°)`,
    errores: {
      signo: { calcular: ([a, b, t]) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(rad(t))), mensaje: 'Revisa el signo del término 2ab·cos θ: en la ley de cosenos se resta.' },
      pitagoras: { calcular: ([a, b]) => Math.hypot(a, b), mensaje: 'Ese es el resultado de Pitágoras, que solo vale si el ángulo es recto. Aquí el ángulo no es de 90°.' },
      sin_raiz: { calcular: ([a, b, t]) => a * a + b * b - 2 * a * b * Math.cos(rad(t)), mensaje: 'Ese número es c². Falta un paso para obtener la longitud c.' },
    },
  },
  cosenos_angulo: {
    nombre: 'Ángulo por ley de cosenos',
    argumentos: ['lado 1', 'lado 2', 'lado opuesto al ángulo'],
    magnitud: 'angulo',
    unidad: '°',
    calcular: ([a, b, c]) => grados(Math.acos((a * a + b * b - c * c) / (2 * a * b))),
    expresion: ([a, b, c]) => `cos⁻¹((${f(a)}² + ${f(b)}² − ${f(c)}²) / (2·${f(a)}·${f(b)}))`,
    errores: {
      radianes: { calcular: ([a, b, c]) => Math.acos((a * a + b * b - c * c) / (2 * a * b)), mensaje: 'Ese ángulo está en radianes. Cambia la calculadora a grados (DEG) antes de usar cos⁻¹.' },
      coseno: { calcular: ([a, b, c]) => (a * a + b * b - c * c) / (2 * a * b), mensaje: 'Ese número es el coseno del ángulo, no el ángulo. Falta usar la tecla cos⁻¹.' },
    },
  },
  semiperimetro: {
    nombre: 'Semiperímetro',
    argumentos: ['lado 1', 'lado 2', 'lado 3'],
    magnitud: 'longitud',
    unidad: 'm',
    calcular: ([a, b, c]) => (a + b + c) / 2,
    expresion: ([a, b, c]) => `(${f(a)} + ${f(b)} + ${f(c)}) / 2`,
    errores: {
      perimetro: { calcular: ([a, b, c]) => a + b + c, mensaje: 'Ese es el perímetro completo. El semiperímetro es la mitad.' },
    },
  },
  heron: {
    nombre: 'Área por la fórmula de Herón',
    argumentos: ['lado 1', 'lado 2', 'lado 3'],
    magnitud: 'area',
    unidad: 'm²',
    calcular: ([a, b, c]) => heronArea(a, b, c),
    expresion: ([a, b, c]) => {
      const s = (a + b + c) / 2;
      return `s = ${f(s)}; √(${f(s)}·${f(s - a)}·${f(s - b)}·${f(s - c)})`;
    },
    errores: {
      sin_raiz: { calcular: ([a, b, c]) => heronArea(a, b, c) ** 2, mensaje: 'Ese número es el producto s(s − a)(s − b)(s − c). Falta un paso para obtener el área.' },
      perimetro: { calcular: ([a, b, c]) => a + b + c, mensaje: 'Ese valor es el perímetro: mide el borde, no la superficie.' },
    },
  },
  area_lal: {
    nombre: 'Área con dos lados y el ángulo comprendido',
    argumentos: ['lado 1', 'lado 2', 'ángulo comprendido'],
    magnitud: 'area',
    unidad: 'm²',
    calcular: ([a, b, t]) => 0.5 * a * b * Math.sin(rad(t)),
    expresion: ([a, b, t]) => `½ · ${f(a)} · ${f(b)} · sen ${f(t)}°`,
    errores: {
      sin_seno: { calcular: ([a, b]) => 0.5 * a * b, mensaje: 'Ese resultado sería correcto si el ángulo fuera recto. Falta tener en cuenta el seno del ángulo.' },
      sin_mitad: { calcular: ([a, b, t]) => a * b * Math.sin(rad(t)), mensaje: 'Ese valor es el doble del área: falta multiplicar por ½.' },
    },
  },
};

export interface OpcionEjercicio {
  id: string;
  texto: string;
  pertinente: boolean;
  retro: string;
}

export type Ejercicio =
  | {
      id: string;
      nivel: 1 | 2 | 3;
      tipo: 'numerico';
      enunciado: string;
      etiqueta: string;
      calculo: keyof typeof CALCULOS | string;
      argumentos: number[];
      /** Tolerancia absoluta para el redondeo (p. ej. 0,05). */
      tolerancia: number;
      pista: string;
    }
  | {
      id: string;
      nivel: 1 | 2 | 3;
      tipo: 'opcion';
      enunciado: string;
      opciones: OpcionEjercicio[];
    };

export const NIVELES: Record<1 | 2 | 3, string> = { 1: 'Practicar', 2: 'Aplicar', 3: 'Decidir' };

export function referenciaEjercicio(e: Extract<Ejercicio, { tipo: 'numerico' }>) {
  const def = CALCULOS[e.calculo];
  return { valor: def.calcular(e.argumentos), unidad: def.unidad, expresion: def.expresion(e.argumentos), magnitud: def.magnitud };
}

export type ResultadoEjercicio =
  | { tipo: 'coherente'; mensaje: string }
  | { tipo: 'error_frecuente'; codigo: string; mensaje: string }
  | { tipo: 'revisar'; mensaje: string }
  | { tipo: 'incompleto'; mensaje: string };

/** Revisa un ejercicio numérico sin revelar la respuesta. */
export function revisarEjercicio(e: Extract<Ejercicio, { tipo: 'numerico' }>, valor: string, unidad: string): ResultadoEjercicio {
  const def = CALCULOS[e.calculo];
  const leido = leerSegunMagnitud(valor, unidad, def.magnitud);
  if ('revision' in leido) {
    return leido.revision.tipo === 'falta' ? { tipo: 'incompleto', mensaje: leido.revision.mensaje } : { tipo: 'revisar', mensaje: leido.revision.mensaje };
  }
  const n = leido.n;
  const ref = def.calcular(e.argumentos);
  const tol = Math.max(e.tolerancia, Math.abs(ref) * 0.005);
  if (Math.abs(n - ref) <= tol) return { tipo: 'coherente', mensaje: 'Tu resultado es coherente con los datos. Comprueba también que sea razonable en la situación.' };
  for (const [codigo, err] of Object.entries(def.errores)) {
    const v = err.calcular(e.argumentos);
    if (Math.abs(n - v) <= Math.max(e.tolerancia, Math.abs(v) * 0.005)) return { tipo: 'error_frecuente', codigo, mensaje: err.mensaje };
  }
  return { tipo: 'revisar', mensaje: `Todavía no es coherente con los datos. ${e.pista}` };
}

/** Comprueba que ningún error frecuente coincide con la respuesta (si coincidiera, el diagnóstico sería engañoso). */
export function autocomprobarEjercicio(e: Ejercicio): string[] {
  if (e.tipo === 'opcion') {
    const n = e.opciones.filter((o) => o.pertinente).length;
    return n === 1 ? [] : [`${e.id}: debe haber exactamente una opción pertinente (hay ${n})`];
  }
  const def = CALCULOS[e.calculo];
  if (!def) return [`${e.id}: cálculo desconocido «${e.calculo}»`];
  if (def.argumentos.length !== e.argumentos.length) return [`${e.id}: se esperaban ${def.argumentos.length} argumentos`];
  const ref = def.calcular(e.argumentos);
  if (!Number.isFinite(ref) || ref <= 0) return [`${e.id}: los datos no forman una situación válida`];
  const problemas: string[] = [];
  const valores: [string, number][] = [['respuesta', ref]];
  for (const [c, err] of Object.entries(def.errores)) valores.push([c, err.calcular(e.argumentos)]);
  for (let i = 0; i < valores.length; i++)
    for (let j = i + 1; j < valores.length; j++)
      if (Math.abs(valores[i][1] - valores[j][1]) <= e.tolerancia * 2) problemas.push(`${e.id}: «${valores[i][0]}» y «${valores[j][0]}» dan casi el mismo valor`);
  return problemas;
}
