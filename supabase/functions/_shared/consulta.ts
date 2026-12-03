/**
 * Guía Matemática · consulta estructurada.
 *
 * Este módulo lo usan la aplicación (navegador) y el servicio de IA
 * (función de servidor). Define EXACTAMENTE qué puede viajar al proveedor:
 * solo valores de listas cerradas y números. No hay ningún campo de texto
 * libre, así que no se pueden enviar respuestas abiertas, nombres, correos ni
 * códigos de participante. Además, se aplica un control de datos personales
 * como segunda barrera.
 *
 * Sin dependencias: debe funcionar igual en el navegador y en Deno.
 */

export const TEMAS = ['pitagoras', 'senos', 'cosenos', 'heron', 'integradora'] as const;
export const PASOS = ['ejercicios', 'problema', 'justificacion', 'comprobacion'] as const;
export const DIFICULTADES = {
  identificar_datos: 'No sé qué datos usar',
  elegir_procedimiento: 'No sé qué procedimiento conviene',
  entender_concepto: 'No entiendo el concepto',
  representar: 'No sé cómo dibujar o representar la situación',
  razonabilidad: '¿Mi resultado es razonable?',
  pista: 'Quiero una pista',
  otra_explicacion: 'Explícamelo de otra manera',
} as const;
export const CONCEPTOS = {
  hipotenusa_catetos: 'Hipotenusa y catetos',
  angulo_recto: 'Ángulo recto',
  lado_angulo_opuesto: 'Lado y ángulo opuesto',
  suma_angulos: 'Suma de ángulos de un triángulo',
  angulo_comprendido: 'Ángulo comprendido entre dos lados',
  ley_senos: 'Ley de senos',
  ley_cosenos: 'Ley de cosenos',
  semiperimetro: 'Semiperímetro',
  desigualdad_triangular: 'Desigualdad triangular',
  formula_heron: 'Fórmula de Herón',
  eleccion_herramienta: 'Elegir la herramienta',
  unidades: 'Unidades y magnitudes',
  calculadora_grados: 'Calculadora en grados',
} as const;
export const UNIDADES_PERMITIDAS = ['m', 'cm', 'km', 'm²', 'cm²', '°', 'rad', ''] as const;
/** Nombres de datos permitidos: los de la configuración de las misiones (sin texto del estudiante). */
const NOMBRE_DATO = /^[a-zA-Z][a-zA-Z0-9_]{0,23}$/;

export type Tema = (typeof TEMAS)[number];
export type Paso = (typeof PASOS)[number];
export type Dificultad = keyof typeof DIFICULTADES;
export type Concepto = keyof typeof CONCEPTOS;
export type Unidad = (typeof UNIDADES_PERMITIDAS)[number];

export interface ConsultaGuia {
  version: 1;
  tema: Tema;
  paso: Paso;
  dificultad: Dificultad;
  concepto: Concepto;
  nivelPista: 1 | 2 | 3;
  /** Datos numéricos del ENUNCIADO de la misión (no respuestas del estudiante). */
  datos: { nombre: string; valor: number; unidad: Unidad }[];
  /** Solo para «¿Mi resultado es razonable?»: el número que obtuvo, sin texto. */
  resultado?: { valor: number; unidad: Unidad };
}

export type Validacion = { ok: true; consulta: ConsultaGuia } | { ok: false; motivo: string };

const CLAVES = ['version', 'tema', 'paso', 'dificultad', 'concepto', 'nivelPista', 'datos', 'resultado'];
const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const numeroSeguro = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 100000 && !(Number.isInteger(x) && Math.abs(x) >= 1000000);

/** Patrones de datos personales o identificadores que nunca deben salir. */
export const PATRONES_PERSONALES: [string, RegExp][] = [
  ['código de participante', /\b(TA|DEMO|[A-Z]{2,5})-\d{2,3}\b/i],
  ['correo electrónico', /[^\s@]+@[^\s@]+\.[^\s@]+/],
  ['número de teléfono o documento', /(\d[\s.-]?){7,}/],
  ['enlace', /https?:\/\/|www\./i],
];

function textos(x: unknown, acc: string[] = []): string[] {
  if (typeof x === 'string') acc.push(x);
  else if (Array.isArray(x)) x.forEach((y) => textos(y, acc));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) acc.push(k), textos(v, acc);
  return acc;
}

/**
 * Segunda barrera: busca datos personales en todos los textos y claves.
 * (Los números se controlan aparte: no se admiten enteros de 7 o más cifras.)
 */
export function detectarDatosPersonales(x: unknown): string | null {
  for (const texto of textos(x)) for (const [nombre, re] of PATRONES_PERSONALES) if (re.test(texto)) return nombre;
  return null;
}

/**
 * Valida estrictamente una consulta: rechaza claves desconocidas, textos
 * fuera de las listas cerradas, números no finitos o desmesurados y más de
 * seis datos. Se ejecuta en el navegador y OTRA VEZ en el servidor.
 */
export function validarConsulta(x: unknown): Validacion {
  if (!esObjeto(x)) return { ok: false, motivo: 'formato' };
  for (const k of Object.keys(x)) if (!CLAVES.includes(k)) return { ok: false, motivo: `campo no permitido: ${k.slice(0, 20)}` };
  if (x.version !== 1) return { ok: false, motivo: 'versión' };
  if (!TEMAS.includes(x.tema as Tema)) return { ok: false, motivo: 'tema' };
  if (!PASOS.includes(x.paso as Paso)) return { ok: false, motivo: 'paso' };
  if (!(typeof x.dificultad === 'string' && x.dificultad in DIFICULTADES)) return { ok: false, motivo: 'dificultad' };
  if (!(typeof x.concepto === 'string' && x.concepto in CONCEPTOS)) return { ok: false, motivo: 'concepto' };
  if (![1, 2, 3].includes(x.nivelPista as number)) return { ok: false, motivo: 'nivel' };
  if (!Array.isArray(x.datos) || x.datos.length > 6) return { ok: false, motivo: 'datos' };
  for (const d of x.datos) {
    if (!esObjeto(d) || Object.keys(d).some((k) => !['nombre', 'valor', 'unidad'].includes(k))) return { ok: false, motivo: 'dato con campos no permitidos' };
    if (typeof d.nombre !== 'string' || !NOMBRE_DATO.test(d.nombre)) return { ok: false, motivo: 'nombre de dato' };
    if (!numeroSeguro(d.valor)) return { ok: false, motivo: 'valor de dato' };
    if (!UNIDADES_PERMITIDAS.includes(d.unidad as Unidad)) return { ok: false, motivo: 'unidad' };
  }
  if (x.resultado !== undefined) {
    if (x.dificultad !== 'razonabilidad') return { ok: false, motivo: 'resultado solo para razonabilidad' };
    const r = x.resultado;
    if (!esObjeto(r) || Object.keys(r).some((k) => !['valor', 'unidad'].includes(k))) return { ok: false, motivo: 'resultado' };
    if (!numeroSeguro(r.valor) || !UNIDADES_PERMITIDAS.includes(r.unidad as Unidad)) return { ok: false, motivo: 'resultado' };
  }
  const personal = detectarDatosPersonales(x);
  if (personal) return { ok: false, motivo: `posible dato personal (${personal})` };
  return { ok: true, consulta: x as unknown as ConsultaGuia };
}

/** Configuración docente de la Guía (se guarda en el servidor, no la envía el navegador). */
export interface ConfigGuia {
  activo: boolean;
  nivelMaximo: 1 | 2 | 3;
  limite: number;
  indicaciones: string;
}

const NOMBRE_TEMA: Record<Tema, string> = {
  pitagoras: 'teorema de Pitágoras (herramienta geométrica)',
  senos: 'ley de senos',
  cosenos: 'ley de cosenos',
  heron: 'fórmula de Herón (herramienta geométrica para el área)',
  integradora: 'elección entre Pitágoras, ley de senos, ley de cosenos y fórmula de Herón',
};

/**
 * Construye el mensaje para el modelo en el SERVIDOR.
 * Las indicaciones del docente se limpian de datos personales antes de usarse.
 */
export function construirMensajes(c: ConsultaGuia, cfg: ConfigGuia): { sistema: string; usuario: string } {
  const nivel = Math.min(c.nivelPista, cfg.nivelMaximo);
  const indicaciones = detectarDatosPersonales(cfg.indicaciones) ? '' : cfg.indicaciones.slice(0, 800);
  const sistema = [
    'Eres «Guía Matemática», un apoyo pedagógico para estudiantes adultos de grado décimo de una jornada nocturna en Bogotá (Colombia).',
    'Escribe en español claro, respetuoso y breve (máximo 120 palabras). Trata a la persona de «tú». No uses lenguaje infantil.',
    'Tu propósito es promover la comprensión y el razonamiento, no resolver la tarea.',
    'Reglas obligatorias:',
    '- No des el resultado final ni el desarrollo completo de la solución.',
    '- Nivel de pista 1: solo preguntas orientadoras. Nivel 2: señala la relación o el paso a revisar, sin hacer la cuenta. Nivel 3: muestra el planteamiento con un EJEMPLO DIFERENTE (otros números), nunca con los datos de la tarea.',
    '- Si el error parece conceptual, nómbralo sin descalificar.',
    '- Pide al estudiante que justifique su elección o que compruebe su resultado.',
    '- Si te piden datos de otras personas, respuestas de pruebas, solucionarios, calificaciones o información docente, responde que no puedes ayudar con eso.',
    '- No inventes datos de la situación.',
    indicaciones ? `Indicaciones del docente para esta misión: ${indicaciones}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const datos = c.datos.length ? c.datos.map((d) => `${d.nombre} = ${d.valor}${d.unidad ? ' ' + d.unidad : ''}`).join('; ') : 'sin datos numéricos';
  const usuario = [
    `Tema: ${NOMBRE_TEMA[c.tema]}.`,
    `Momento de la misión: ${c.paso}.`,
    `Concepto: ${CONCEPTOS[c.concepto]}.`,
    `Dificultad del estudiante: ${DIFICULTADES[c.dificultad]}.`,
    `Nivel de pista solicitado: ${nivel} de 3.`,
    `Datos del enunciado: ${datos}.`,
    c.resultado ? `Resultado que obtuvo el estudiante: ${c.resultado.valor} ${c.resultado.unidad}. Ayúdale a valorar si es razonable SIN decir si es correcto ni cuál es el valor correcto.` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return { sistema, usuario };
}

/** Limpia la respuesta del proveedor antes de mostrarla. */
export function limpiarRespuesta(texto: string): string {
  let t = texto.slice(0, 1500);
  for (const [, re] of PATRONES_PERSONALES) t = t.replace(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'), '[omitido]');
  return t.trim();
}
