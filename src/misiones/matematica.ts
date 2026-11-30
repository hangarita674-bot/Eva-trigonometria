/**
 * Matemática de cada misión: valores de referencia (siempre calculados a
 * partir de los datos), revisión formativa con diagnósticos de errores
 * frecuentes, comprobación inversa y autocomprobación.
 *
 * Ningún mensaje al estudiante revela el resultado.
 */
import type { IdMision, ParteProblema } from '../contenido/tipos';
import type { RespuestaParte } from '../datos/tipos';
import { formatear, formatearDato } from '../matematica/numeros';
import {
  cateto,
  hipotenusa,
  referencias as refPitagoras,
  revisarDecisionA as decisionPit,
  revisarParteA as parteAPit,
  revisarParteB as parteBPit,
  autocomprobarReto as autoPit,
  type DatosReto,
} from '../matematica/pitagoras';
import {
  autocomprobarDiagnosticos,
  grados,
  leerSegunMagnitud,
  rad,
  revisarValor,
  type Diagnostico,
  type Revision,
} from '../matematica/revision';

type Datos = Record<string, number>;

export interface Referencia {
  parte: string;
  etiqueta: string;
  valor: number;
  /** Texto con la expresión del cálculo (solo docente). */
  calculo: string;
  unidad: string;
}

export interface MatematicaMision {
  referencias(d: Datos): Referencia[];
  /** Opción correcta de las decisiones cerradas, por parte. */
  decisiones(d: Datos): Record<string, string>;
  diagnosticos(d: Datos, parte: string): Diagnostico[];
  /** Herramienta pertinente por parte (misión integradora). */
  herramientas?(d: Datos): Record<string, string>;
  revisar(parte: ParteProblema, r: RespuestaParte, d: Datos): Revision[];
  inversa(d: Datos, respuestas: Record<string, RespuestaParte>): string[];
  autocomprobar(d: Datos, partes: ParteProblema[]): string[];
}

const ref = (rs: Referencia[], parte: string) => rs.find((r) => r.parte === parte)!;

function revisarDecision(parte: ParteProblema, r: RespuestaParte, correcta: string | undefined, contexto: string): Revision | null {
  if (!parte.decision || !correcta) return null;
  if (!r.opcion) return { tipo: 'falta', codigo: 'sin_decision', mensaje: `Responde también: ${parte.decision.pregunta}` };
  if (r.opcion === correcta) return { tipo: 'coherente', codigo: 'decision_coherente', mensaje: `Tu decisión es coherente con ${contexto}.` };
  return { tipo: 'revisar', codigo: 'decision_incoherente', mensaje: `Revisa tu decisión: compara de nuevo ${contexto}.` };
}

/** Revisión genérica a partir de referencias y diagnósticos. */
function revisarGenerico(
  m: Pick<MatematicaMision, 'referencias' | 'diagnosticos' | 'decisiones'>,
  parte: ParteProblema,
  r: RespuestaParte,
  d: Datos,
  textos: { coherente: string; decision?: string; reglas?: ((n: number) => Revision | null)[] },
): Revision[] {
  const lectura = leerSegunMagnitud(r.valor, r.unidad, parte.magnitud);
  if ('revision' in lectura) return [lectura.revision];
  const esperado = ref(m.referencias(d), parte.id).valor;
  const rv = revisarValor(lectura.n, esperado, parte.tolerancia, textos.coherente, m.diagnosticos(d, parte.id), textos.reglas);
  const salida = [rv];
  if (rv.tipo === 'coherente') {
    const dec = revisarDecision(parte, r, m.decisiones(d)[parte.id], textos.decision ?? 'tu resultado y la situación');
    if (dec) salida.push(dec);
  }
  return salida;
}

function autocomprobarGenerico(m: MatematicaMision, d: Datos, partes: ParteProblema[]): string[] {
  const fallas: string[] = [];
  for (const p of partes) {
    const esperado = ref(m.referencias(d), p.id)?.valor;
    if (esperado === undefined || !Number.isFinite(esperado)) {
      fallas.push(`Parte ${p.id}: con estos datos no hay un resultado válido.`);
      continue;
    }
    const unidadBase = { longitud: 'm', area: 'm²', angulo: '°', conteo: '' }[p.magnitud];
    fallas.push(
      ...autocomprobarDiagnosticos(p.id, esperado, p.tolerancia, m.diagnosticos(d, p.id), (n) => {
        const correcta = m.decisiones(d)[p.id];
        return m.revisar(p, { valor: n.toFixed(4).replace('.', ','), unidad: unidadBase, opcion: correcta ?? '', herramienta: '' }, d)[0];
      }),
    );
  }
  return fallas;
}

const leer = (r: RespuestaParte | undefined) => {
  if (!r) return null;
  const n = Number(r.valor.replace(/\s/g, '').replace(',', '.'));
  return r.valor.trim() && Number.isFinite(n) ? n : null;
};

/* ======================= Misión 1: Pitágoras ======================= */
const aReto = (d: Datos): DatosReto => ({
  hipotenusa: d.hipotenusa,
  catetoConocido: d.catetoConocido,
  alturaObjetivo: d.alturaObjetivo,
  distractor: d.distractor,
});

const pitagoras: MatematicaMision = {
  referencias(d) {
    const r = refPitagoras(aReto(d));
    return [
      { parte: 'A', etiqueta: 'Altura alcanzada', valor: r.alturaA, calculo: `√(${formatearDato(d.hipotenusa)}² − ${formatearDato(d.catetoConocido)}²)`, unidad: 'm' },
      { parte: 'B', etiqueta: 'Distancia máxima de la base', valor: r.baseB, calculo: `√(${formatearDato(d.hipotenusa)}² − ${formatearDato(d.alturaObjetivo)}²)`, unidad: 'm' },
    ];
  },
  decisiones(d) {
    return { A: refPitagoras(aReto(d)).alcanza ? 'alcanza' : 'no_alcanza' };
  },
  diagnosticos(d, parte) {
    const h = d.hipotenusa;
    if (parte === 'A') {
      const b = d.catetoConocido;
      return [
        { valor: hipotenusa(h, b), codigo: 'sumo_cuadrados', mensaje: '' },
        { valor: h - b, codigo: 'resto_longitudes', mensaje: '' },
        { valor: h * h - b * b, codigo: 'sin_raiz', mensaje: '', margen: 0.5 },
      ];
    }
    const t = d.alturaObjetivo;
    return [
      { valor: hipotenusa(h, t), codigo: 'sumo_cuadrados', mensaje: '' },
      { valor: h * h - t * t, codigo: 'sin_raiz', mensaje: '', margen: 0.1 },
      { valor: d.catetoConocido, codigo: 'repite_dato', mensaje: '', margen: 0.01 },
    ];
  },
  revisar(parte, r, d) {
    const D = aReto(d);
    if (parte.id === 'A') {
      const rv = parteAPit(r.valor, r.unidad, D, parte.tolerancia);
      return rv.tipo === 'coherente' ? [rv, decisionPit((r.opcion || '') as '' | 'alcanza' | 'no_alcanza', D)] : [rv];
    }
    return [parteBPit(r.valor, r.unidad, D, parte.tolerancia)];
  },
  inversa(d, rs) {
    const h = leer(rs.A);
    const b = leer(rs.B);
    const L = d.hipotenusa;
    const l: string[] = [];
    if (h !== null) l.push(`Parte A: ${formatearDato(d.catetoConocido)}² + ${formatear(h, 2)}² = ${formatear(d.catetoConocido ** 2 + h * h, 2)}; escalera: ${formatearDato(L)}² = ${formatear(L * L, 2)}`);
    if (b !== null) l.push(`Parte B: ${formatear(b, 2)}² + ${formatearDato(d.alturaObjetivo)}² = ${formatear(b * b + d.alturaObjetivo ** 2, 2)}; escalera: ${formatearDato(L)}² = ${formatear(L * L, 2)}`);
    return l;
  },
  autocomprobar(d, partes) {
    const a = partes.find((p) => p.id === 'A')!;
    const b = partes.find((p) => p.id === 'B')!;
    return autoPit(aReto(d), a.tolerancia, b.tolerancia);
  },
};

/* ======================= Misión 2: Ley de senos ======================= */
// Datos: base (AB), anguloA, anguloB, rollo, amarres, distractor
const senosRef = (d: Datos) => {
  const P = 180 - d.anguloA - d.anguloB;
  const AP = (d.base * Math.sin(rad(d.anguloB))) / Math.sin(rad(P));
  const BP = (d.base * Math.sin(rad(d.anguloA))) / Math.sin(rad(P));
  return { P, AP, BP, total: AP + d.amarres };
};

const senos: MatematicaMision = {
  referencias(d) {
    const r = senosRef(d);
    return [
      { parte: 'A', etiqueta: 'Distancia de A al poste', valor: r.AP, calculo: `${formatearDato(d.base)} · sen ${formatearDato(d.anguloB)}° / sen ${formatearDato(r.P)}°`, unidad: 'm' },
      { parte: 'B', etiqueta: 'Cable necesario desde A', valor: r.total, calculo: `AP + ${formatearDato(d.amarres)}`, unidad: 'm' },
    ];
  },
  decisiones(d) {
    return { B: senosRef(d).total <= d.rollo ? 'alcanza' : 'no_alcanza' };
  },
  diagnosticos(d, parte) {
    const r = senosRef(d);
    if (parte === 'A') {
      return [
        { valor: r.BP, codigo: 'angulo_no_opuesto', mensaje: 'Usaste el ángulo que está en A. En la ley de senos cada lado se empareja con el ángulo que tiene ENFRENTE: ¿qué ángulo está frente al lado AP?' },
        { valor: (d.base * Math.sin(rad(d.anguloB))) / Math.sin(rad(d.anguloA)), codigo: 'divide_por_A', mensaje: 'Dividiste por el seno del ángulo en A. La base AB está frente al ángulo del poste (P): primero calcula ese ángulo.' },
        { valor: (d.base * Math.sin(rad(r.P))) / Math.sin(rad(d.anguloB)), codigo: 'proporcion_invertida', mensaje: 'La proporción quedó invertida. Escribe las parejas «lado / seno del ángulo opuesto» y despeja con cuidado.' },
        { valor: Math.abs((d.base * Math.sin(d.anguloB)) / Math.sin(r.P)), codigo: 'calculadora_radianes', mensaje: 'Ese valor aparece cuando la calculadora está en radianes (RAD). Ponla en grados (DEG) y repite el cálculo.' },
        { valor: r.total, codigo: 'sumo_amarres', mensaje: 'En esta parte se pide la distancia de A al poste, sin los amarres.' },
      ];
    }
    return [
      { valor: r.AP, codigo: 'sin_amarres', mensaje: 'Ese valor es la distancia al poste. ¿Qué más necesita el cable según la situación?' },
      { valor: r.BP + d.amarres, codigo: 'desde_B', mensaje: 'Calculaste el cable desde B. La situación dice que el cable sale desde A.' },
      { valor: r.BP, codigo: 'lado_equivocado', mensaje: 'Ese valor es la distancia de B al poste. Revisa qué lado del triángulo recorre el cable.' },
    ];
  },
  revisar(parte, r, d) {
    return revisarGenerico(senos, parte, r, d, {
      coherente:
        parte.id === 'A'
          ? 'Tu valor es coherente con la proporción entre cada lado y el seno de su ángulo opuesto.'
          : 'Tu valor es coherente: incluye la distancia y los amarres. ¿Alcanza el rollo?',
      decision: 'el cable necesario y la longitud del rollo',
      reglas: [(n) => (n <= 0 ? { tipo: 'revisar', codigo: 'no_positivo', mensaje: 'Una distancia debe ser positiva.' } : null)],
    });
  },
  inversa(d, rs) {
    const r = senosRef(d);
    const ap = leer(rs.A);
    const l: string[] = [`Ángulo en el poste: 180° − ${formatearDato(d.anguloA)}° − ${formatearDato(d.anguloB)}° = ${formatearDato(r.P)}°`];
    if (ap !== null) {
      l.push(`Con tu resultado: AP / sen ${formatearDato(d.anguloB)}° = ${formatear(ap / Math.sin(rad(d.anguloB)), 2)}`);
      l.push(`Con la base: ${formatearDato(d.base)} / sen ${formatearDato(r.P)}° = ${formatear(d.base / Math.sin(rad(r.P)), 2)}`);
    }
    const t = leer(rs.B);
    if (t !== null) l.push(`Cable: ${formatear(t, 2)} m frente a un rollo de ${formatearDato(d.rollo)} m`);
    return l;
  },
  autocomprobar(d, partes) {
    return autocomprobarGenerico(senos, d, partes);
  },
};

/* ======================= Misión 3: Ley de cosenos ======================= */
// Datos: lado1, lado2, angulo, disponible, distractor
const cosRef = (d: Datos) => {
  const a = d.lado1, b = d.lado2;
  const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(rad(d.angulo)));
  const cosMax = (a * a + b * b - d.disponible ** 2) / (2 * a * b);
  return { c, maximo: grados(Math.acos(cosMax)), cosMax };
};

const cosenos: MatematicaMision = {
  referencias(d) {
    const r = cosRef(d);
    return [
      { parte: 'A', etiqueta: 'Distancia entre los extremos', valor: r.c, calculo: `√(${d.lado1}² + ${d.lado2}² − 2·${d.lado1}·${d.lado2}·cos ${formatearDato(d.angulo)}°)`, unidad: 'm' },
      { parte: 'B', etiqueta: 'Ángulo máximo', valor: r.maximo, calculo: `arccos((${d.lado1}² + ${d.lado2}² − ${d.disponible}²) / (2·${d.lado1}·${d.lado2}))`, unidad: '°' },
    ];
  },
  decisiones(d) {
    return { A: cosRef(d).c <= d.disponible ? 'alcanza' : 'no_alcanza' };
  },
  diagnosticos(d, parte) {
    const a = d.lado1, b = d.lado2, s2 = a * a + b * b, p = 2 * a * b;
    const r = cosRef(d);
    if (parte === 'A') {
      return [
        { valor: Math.sqrt(s2), codigo: 'uso_pitagoras', mensaje: 'Usaste a² + b², como en Pitágoras. Eso solo vale si el ángulo entre las mangueras es de 90°. ¿Qué término corrige la relación cuando el ángulo es otro?' },
        { valor: Math.sqrt(s2 + p * Math.cos(rad(d.angulo))), codigo: 'signo_mas', mensaje: 'Revisa el signo del término 2ab·cos θ: en la ley de cosenos se resta.' },
        { valor: Math.sqrt(s2 - (p / 2) * Math.cos(rad(d.angulo))), codigo: 'falta_dos', mensaje: 'Falta un factor en el término que se resta: revisa que sea 2·a·b·cos θ.' },
        { valor: s2 - p * Math.cos(rad(d.angulo)), codigo: 'sin_raiz', mensaje: 'Ese número es c² (un área). ¿Qué operación te lleva a la longitud c?', margen: 1 },
        { valor: Math.sqrt(s2 - p * Math.cos(d.angulo)), codigo: 'calculadora_radianes', mensaje: 'Ese valor aparece cuando la calculadora está en radianes (RAD). Ponla en grados (DEG).' },
        { valor: a + b, codigo: 'suma_lados', mensaje: 'Sumaste las dos mangueras: esa sería la distancia solo si estuvieran en línea recta (ángulo de 180°).' },
      ];
    }
    return [
      { valor: r.cosMax, codigo: 'valor_coseno', mensaje: 'Ese número es el coseno del ángulo, no el ángulo. Falta un paso con la calculadora: ¿qué tecla te da el ángulo a partir de su coseno?', margen: 0.01 },
      { valor: Math.acos(r.cosMax), codigo: 'en_radianes', mensaje: 'Ese valor es el ángulo en radianes. La situación usa grados: pon la calculadora en modo DEG.', margen: 0.02 },
      { valor: 180 - r.maximo, codigo: 'signo_coseno', mensaje: 'Revisa el despeje: cos θ = (a² + b² − c²) / (2ab). Un signo invertido cambia el ángulo por su suplemento.' },
      { valor: d.angulo, codigo: 'repite_dato', mensaje: 'Ese es el ángulo de la parte A. ¿La manguera de la parte B debe abrirse más o menos para que no alcance?', margen: 0.3 },
      { valor: 90, codigo: 'supone_recto', mensaje: 'A 90° la distancia sería √(a² + b²). ¿Esa distancia es la de la manguera disponible?', margen: 0.3 },
    ];
  },
  revisar(parte, r, d) {
    return revisarGenerico(cosenos, parte, r, d, {
      coherente:
        parte.id === 'A'
          ? 'Tu valor es coherente con la relación entre dos lados, el ángulo que forman y el lado opuesto.'
          : 'Tu valor es coherente. ¿Qué significa en la huerta: el ángulo puede ser mayor o menor que ese?',
      decision: 'la distancia entre los extremos y la manguera disponible',
      reglas: [
        (n) =>
          parte.magnitud === 'angulo' && (n <= 0 || n >= 180)
            ? { tipo: 'revisar', codigo: 'angulo_imposible', mensaje: 'El ángulo entre dos mangueras debe estar entre 0° y 180°.' }
            : null,
      ],
    });
  },
  inversa(d, rs) {
    const c = leer(rs.A);
    const t = leer(rs.B);
    const a = d.lado1, b = d.lado2;
    const l: string[] = [];
    if (c !== null) {
      l.push(`Con tu resultado: c² = ${formatear(c * c, 2)}`);
      l.push(`a² + b² − 2ab·cos ${formatearDato(d.angulo)}° = ${formatear(a * a + b * b - 2 * a * b * Math.cos(rad(d.angulo)), 2)}`);
    }
    if (t !== null && t > 0 && t < 180) {
      l.push(`Con un ángulo de ${formatear(t, 1)}°, la distancia sería ${formatear(Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(rad(t))), 2)} m (manguera disponible: ${formatearDato(d.disponible)} m)`);
    }
    return l;
  },
  autocomprobar(d, partes) {
    const f = autocomprobarGenerico(cosenos, d, partes);
    if (!(Math.abs(cosRef(d).cosMax) < 1)) f.push('Con la manguera disponible no existe un ángulo máximo válido.');
    return f;
  },
};

/* ======================= Misión 4: Fórmula de Herón ======================= */
// Datos: lado1, lado2, lado3, cobertura, distractor
export function heron(a: number, b: number, c: number): { s: number; producto: number; area: number | null } {
  const s = (a + b + c) / 2;
  const producto = s * (s - a) * (s - b) * (s - c);
  return { s, producto, area: a + b > c && a + c > b && b + c > a ? Math.sqrt(producto) : null };
}

const heronRef = (d: Datos) => {
  const h = heron(d.lado1, d.lado2, d.lado3);
  return { ...h, area: h.area ?? NaN, bultos: Math.ceil((h.area ?? NaN) / d.cobertura) };
};

const heronM: MatematicaMision = {
  referencias(d) {
    const r = heronRef(d);
    return [
      { parte: 'A', etiqueta: 'Área del lote', valor: r.area, calculo: `s = ${formatearDato(r.s)}; √(s(s−a)(s−b)(s−c)) = √${formatearDato(r.producto, 4)}`, unidad: 'm²' },
      { parte: 'B', etiqueta: 'Bultos de abono', valor: r.bultos, calculo: `⌈${formatear(r.area, 2)} / ${formatearDato(d.cobertura)}⌉`, unidad: 'bultos' },
    ];
  },
  decisiones() {
    return {};
  },
  diagnosticos(d, parte) {
    const r = heronRef(d);
    if (parte === 'A') {
      const p = d.lado1 + d.lado2 + d.lado3;
      return [
        { valor: r.producto, codigo: 'sin_raiz', mensaje: 'Ese número es el producto s(s−a)(s−b)(s−c). Falta un último paso para obtener el área.', margen: 1 },
        { valor: Math.sqrt(p * (p - d.lado1) * (p - d.lado2) * (p - d.lado3)), codigo: 'perimetro', mensaje: 'Usaste el perímetro completo en lugar del semiperímetro s. ¿Qué parte del perímetro es s?', margen: 2 },
        { valor: (d.lado1 * d.lado2) / 2, codigo: 'supuso_recto', mensaje: `Calculaste base × altura / 2 como si el lote fuera un triángulo rectángulo con catetos ${formatearDato(d.lado1)} y ${formatearDato(d.lado2)}. Comprueba: ¿${formatearDato(d.lado1)}² + ${formatearDato(d.lado2)}² es igual a ${formatearDato(d.lado3)}²?`, margen: 0.15 },
        { valor: r.s, codigo: 'solo_semiperimetro', mensaje: 'Ese es el semiperímetro s, un paso intermedio. ¿Qué haces con él para obtener el área?', margen: 0.05 },
        { valor: p, codigo: 'perimetro_como_area', mensaje: 'Ese es el perímetro (una longitud). Se pide la superficie del lote.', margen: 0.05 },
      ];
    }
    return [
      { valor: Math.floor(r.area / d.cobertura), codigo: 'truncado', mensaje: `Con esos bultos se cubren ${formatearDato(Math.floor(r.area / d.cobertura) * d.cobertura)} m². ¿Alcanza para todo el lote?`, margen: 0 },
      { valor: r.area / d.cobertura, codigo: 'decimal', mensaje: 'Los bultos se compran completos. ¿Cuántos bultos enteros necesitas para cubrir todo el lote?', margen: 0.05 },
    ];
  },
  revisar(parte, r, d) {
    if (parte.id === 'B') {
      const lectura = leerSegunMagnitud(r.valor, r.unidad, 'conteo');
      if ('revision' in lectura) return [lectura.revision];
      return [
        revisarValor(lectura.n, heronRef(d).bultos, parte.tolerancia, 'Tu cantidad es coherente: alcanza para todo el lote sin comprar de más. ¿Cuánto abono sobra?', heronM.diagnosticos(d, 'B'), [
          (n) => (n > heronRef(d).bultos ? { tipo: 'revisar', codigo: 'de_mas', mensaje: 'Con esa cantidad alcanza, pero sobran bultos. ¿Cuál es el mínimo que cubre el lote?' } : null),
        ]),
      ];
    }
    return revisarGenerico(heronM, parte, r, d, {
      coherente: 'Tu valor es coherente con la fórmula de Herón para los tres lados del lote.',
      reglas: [(n) => (n <= 0 ? { tipo: 'revisar', codigo: 'no_positivo', mensaje: 'Un área debe ser positiva.' } : null)],
    });
  },
  inversa(d, rs) {
    const A = leer(rs.A);
    const n = leer(rs.B);
    const a = d.lado1, b = d.lado2, c = d.lado3;
    const cosC = (a * a + b * b - c * c) / (2 * a * b);
    const C = grados(Math.acos(cosC));
    const otra = 0.5 * a * b * Math.sin(rad(C));
    const l = [`Otro camino: el ángulo entre ${formatearDato(a)} y ${formatearDato(b)} m mide ${formatear(C, 2)}° (ley de cosenos), y ½·${formatearDato(a)}·${formatearDato(b)}·sen ${formatear(C, 2)}° = ${formatear(otra, 2)} m²`];
    if (A !== null) l.push(`Tu área: ${formatear(A, 2)} m²`);
    if (n !== null) l.push(`${formatearDato(n)} bultos cubren ${formatearDato(n * d.cobertura)} m²`);
    return l;
  },
  autocomprobar(d, partes) {
    const f = autocomprobarGenerico(heronM, d, partes);
    if (heron(d.lado1, d.lado2, d.lado3).area === null) f.unshift('Los tres lados no forman un triángulo.');
    return f;
  },
};

/* ======================= Misión 5: integradora ======================= */
// Datos: rampaBase, rampaAltura, postes, angulo1, angulo2, sendero1, sendero2, anguloSenderos, zona1, zona2, zona3
const intRef = (d: Datos) => {
  const T = 180 - d.angulo1 - d.angulo2;
  return {
    A: Math.hypot(d.rampaBase, d.rampaAltura),
    B: (d.postes * Math.sin(rad(d.angulo2))) / Math.sin(rad(T)),
    T,
    C: Math.sqrt(d.sendero1 ** 2 + d.sendero2 ** 2 - 2 * d.sendero1 * d.sendero2 * Math.cos(rad(d.anguloSenderos))),
    D: heron(d.zona1, d.zona2, d.zona3).area ?? NaN,
  };
};

const integradora: MatematicaMision = {
  referencias(d) {
    const r = intRef(d);
    return [
      { parte: 'A', etiqueta: 'Longitud de la rampa', valor: r.A, calculo: `√(${formatearDato(d.rampaBase)}² + ${formatearDato(d.rampaAltura)}²)`, unidad: 'm' },
      { parte: 'B', etiqueta: 'Distancia del primer poste al árbol', valor: r.B, calculo: `${formatearDato(d.postes)} · sen ${formatearDato(d.angulo2)}° / sen ${formatearDato(r.T)}°`, unidad: 'm' },
      { parte: 'C', etiqueta: 'Distancia entre los extremos de los senderos', valor: r.C, calculo: `√(${d.sendero1}² + ${d.sendero2}² − 2·${d.sendero1}·${d.sendero2}·cos ${d.anguloSenderos}°)`, unidad: 'm' },
      { parte: 'D', etiqueta: 'Área de la zona de juegos', valor: r.D, calculo: `Herón con ${d.zona1}, ${d.zona2} y ${d.zona3}`, unidad: 'm²' },
    ];
  },
  decisiones() {
    return {};
  },
  herramientas() {
    return { A: 'pitagoras', B: 'senos', C: 'cosenos', D: 'heron' };
  },
  diagnosticos(d, parte) {
    const r = intRef(d);
    switch (parte) {
      case 'A':
        return [
          { valor: d.rampaBase + d.rampaAltura, codigo: 'suma_lados', mensaje: 'Sumaste la base y la altura. La rampa es el lado inclinado: ¿qué relación cumplen los tres lados cuando hay un ángulo recto?' },
          { valor: Math.sqrt(d.rampaBase ** 2 - d.rampaAltura ** 2), codigo: 'resta_cuadrados', mensaje: 'Restaste los cuadrados. La rampa, ¿es el lado mayor o uno de los menores?' },
          { valor: d.rampaBase ** 2 + d.rampaAltura ** 2, codigo: 'sin_raiz', mensaje: 'Ese número es un área. Falta volver a una longitud.', margen: 0.3 },
        ];
      case 'B':
        return [
          { valor: (d.postes * Math.sin(rad(d.angulo1))) / Math.sin(rad(r.T)), codigo: 'angulo_no_opuesto', mensaje: 'Usaste el ángulo del primer poste. El lado que buscas está frente a otro ángulo: ¿cuál?' },
          { valor: Math.abs((d.postes * Math.sin(d.angulo2)) / Math.sin(r.T)), codigo: 'calculadora_radianes', mensaje: 'Ese valor aparece con la calculadora en radianes. Ponla en grados (DEG).' },
        ];
      case 'C':
        return [
          { valor: Math.hypot(d.sendero1, d.sendero2), codigo: 'uso_pitagoras', mensaje: 'Ese valor supone un ángulo recto entre los senderos, pero el ángulo es otro. ¿Qué herramienta considera el ángulo entre dos lados?' },
          { valor: Math.sqrt(d.sendero1 ** 2 + d.sendero2 ** 2 + 2 * d.sendero1 * d.sendero2 * Math.cos(rad(d.anguloSenderos))), codigo: 'signo', mensaje: 'Revisa el signo: con un ángulo mayor de 90°, su coseno es negativo y la distancia debe ser MAYOR que con un ángulo recto.' },
        ];
      default:
        return [
          { valor: (d.zona1 * d.zona2) / 2, codigo: 'supuso_recto', mensaje: 'Calculaste base × altura / 2 como si hubiera un ángulo recto. ¿Lo hay? Compruébalo con los tres lados.', margen: 0.3 },
          { valor: heron(d.zona1, d.zona2, d.zona3).producto, codigo: 'sin_raiz', mensaje: 'Ese número es el producto dentro de la raíz. Falta un paso.', margen: 2 },
        ];
    }
  },
  revisar(parte, r, d) {
    const salida = revisarGenerico(integradora, parte, r, d, {
      coherente: 'Tu valor es coherente con los datos. Revisa en tu justificación por qué esa herramienta era la adecuada.',
    });
    if (parte.eleccionHerramienta && !r.herramienta) {
      salida.push({ tipo: 'falta', codigo: 'sin_herramienta', mensaje: 'Indica también qué herramienta elegiste y explica por qué en la justificación.' });
    }
    return salida;
  },
  inversa(d, rs) {
    const l: string[] = [];
    const a = leer(rs.A), b = leer(rs.B), c = leer(rs.C), z = leer(rs.D);
    if (a !== null) l.push(`Rampa: ${formatearDato(d.rampaBase)}² + ${formatearDato(d.rampaAltura)}² = ${formatear(d.rampaBase ** 2 + d.rampaAltura ** 2, 2)}; tu rampa² = ${formatear(a * a, 2)}`);
    if (b !== null) l.push(`Árbol: ¿tu distancia es mayor que ${formatearDato(d.postes)} m? Frente al ángulo mayor va el lado mayor.`);
    if (c !== null) l.push(`Senderos: con un ángulo de ${d.anguloSenderos}°, ¿tu distancia supera √(${d.sendero1}² + ${d.sendero2}²) = ${formatear(Math.hypot(d.sendero1, d.sendero2), 2)} m?`);
    if (z !== null) l.push(`Zona de juegos: tu área ${formatear(z, 2)} m² frente a ½·${d.zona1}·${d.zona2} = ${formatear((d.zona1 * d.zona2) / 2, 2)} m² (máximo posible con esos dos lados)`);
    return l;
  },
  autocomprobar(d, partes) {
    return autocomprobarGenerico(integradora, d, partes);
  },
};

export const MATEMATICA: Record<IdMision, MatematicaMision> = {
  pitagoras,
  senos,
  cosenos,
  heron: heronM,
  integradora,
};

export { cateto, hipotenusa };
