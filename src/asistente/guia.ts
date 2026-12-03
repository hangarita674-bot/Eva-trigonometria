/**
 * Guía Matemática en el navegador:
 *  - arma la consulta estructurada a partir de la configuración de la misión
 *    (nunca a partir del texto que escribe el estudiante);
 *  - en modo demostración responde con textos PROGRAMADOS (no es IA);
 *  - en modo real pide autorización a Supabase y genera la pista en el navegador.
 */
import type { ConfigMision } from '../contenido/tipos';
import { CALCULOS, type Ejercicio } from '../misiones/ejercicios';
import { MODO } from '../config';
import { autorizarGuia } from '../servicio/guia';
import {
  CONCEPTOS,
  validarConsulta,
  type Concepto,
  type ConsultaGuia,
  type Dificultad,
  type Paso,
  type Unidad,
} from '../../supabase/functions/_shared/consulta';

export const CONCEPTOS_POR_TEMA: Record<ConfigMision['id'], Concepto[]> = {
  pitagoras: ['hipotenusa_catetos', 'angulo_recto', 'unidades'],
  senos: ['lado_angulo_opuesto', 'suma_angulos', 'ley_senos', 'calculadora_grados'],
  cosenos: ['angulo_comprendido', 'ley_cosenos', 'calculadora_grados'],
  heron: ['semiperimetro', 'desigualdad_triangular', 'formula_heron', 'unidades'],
  integradora: ['eleccion_herramienta', 'hipotenusa_catetos', 'lado_angulo_opuesto', 'angulo_comprendido', 'formula_heron'],
};

export const PASO_GUIA: Record<number, Paso> = { 4: 'ejercicios', 5: 'problema', 6: 'justificacion', 7: 'comprobacion' };

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24) || 'dato';
const redondear = (x: number) => Math.round(x * 10000) / 10000;

/** Datos del enunciado (misión o ejercicio): nunca respuestas del estudiante. */
export function datosDelEnunciado(M: ConfigMision, ejercicio: Ejercicio | null): ConsultaGuia['datos'] {
  if (ejercicio) {
    if (ejercicio.tipo !== 'numerico') return [];
    const def = CALCULOS[ejercicio.calculo];
    return ejercicio.argumentos.map((v, i) => ({
      nombre: slug(def.argumentos[i]),
      valor: redondear(v),
      unidad: (/ángulo/.test(def.argumentos[i]) ? '°' : 'm') as Unidad,
    }));
  }
  return Object.entries(M.problema?.datos ?? {})
    .slice(0, 6)
    .map(([nombre, valor]) => ({ nombre: slug(nombre), valor: redondear(valor), unidad: '' as Unidad }));
}

export function construirConsulta(o: {
  M: ConfigMision;
  paso: number;
  dificultad: Dificultad;
  concepto: Concepto;
  nivel: 1 | 2 | 3;
  ejercicio: Ejercicio | null;
  resultado?: { valor: number; unidad: Unidad };
}): ConsultaGuia {
  return {
    version: 1,
    tema: o.M.id,
    paso: PASO_GUIA[o.paso] ?? 'problema',
    dificultad: o.dificultad,
    concepto: o.concepto,
    nivelPista: Math.min(o.nivel, o.M.asistente?.nivelMaximo ?? 3) as 1 | 2 | 3,
    datos: datosDelEnunciado(o.M, o.ejercicio),
    ...(o.dificultad === 'razonabilidad' && o.resultado ? { resultado: { valor: redondear(o.resultado.valor), unidad: o.resultado.unidad } } : {}),
  };
}

const PREGUNTAS: Record<Dificultad, string[]> = {
  identificar_datos: [
    '¿Qué se pregunta exactamente? Escríbelo con tus palabras antes de mirar los números.',
    'Haz una lista: ¿qué datos describen lados?, ¿cuáles describen ángulos?, ¿hay alguno que no tenga que ver con el triángulo?',
  ],
  elegir_procedimiento: [
    '¿Hay un ángulo recto en la situación? ¿Conoces un lado y el ángulo que tiene enfrente? ¿Conoces dos lados y el ángulo entre ellos? ¿Solo los tres lados?',
    'Cada herramienta necesita ciertos datos. ¿Cuáles tienes y qué buscas: un lado, un ángulo o una superficie?',
  ],
  entender_concepto: ['Vamos por partes. Lee esta idea y luego intenta explicarla con un ejemplo tuyo.'],
  representar: [
    'Dibuja primero los puntos de la situación y únelos. Luego escribe cada dato junto al lado o ángulo que le corresponde.',
    '¿Dónde está el ángulo que conoces? ¿Entre qué lados queda?',
  ],
  razonabilidad: [
    'Compara tu resultado con los datos: ¿debería ser mayor o menor que alguno de los lados? ¿Por qué?',
    'Revisa la unidad: ¿buscas una longitud (m) o una superficie (m²)?',
  ],
  pista: ['Aquí va una pista.'],
  otra_explicacion: ['Probemos con otra imagen de la misma idea.'],
};

/** Respuesta PROGRAMADA del modo demostración (no es inteligencia artificial). */
export function responderDemo(M: ConfigMision, c: ConsultaGuia, ejercicio: Ejercicio | null): string {
  const partes: string[] = [];
  const pistasMision = M.problema?.partes[0]?.pistas ?? [];
  const pistaEj = ejercicio?.tipo === 'numerico' ? ejercicio.pista : '';
  switch (c.dificultad) {
    case 'pista':
      partes.push(
        c.nivelPista === 1
          ? '¿Qué relación conecta los datos que tienes con lo que buscas? Escríbela antes de calcular.'
          : c.paso === 'ejercicios' && pistaEj
            ? pistaEj
            : (pistasMision[c.nivelPista - 1] ?? pistasMision[pistasMision.length - 1] ?? PREGUNTAS.elegir_procedimiento[0]),
      );
      break;
    case 'entender_concepto':
    case 'otra_explicacion': {
      const alt = M.video.alternativaTexto;
      const i = c.dificultad === 'otra_explicacion' ? Math.min(2, alt.length - 1) : 0;
      partes.push(PREGUNTAS[c.dificultad][0], alt[i] ?? '', `Concepto: ${CONCEPTOS[c.concepto]}.`);
      break;
    }
    case 'razonabilidad':
      partes.push(...PREGUNTAS.razonabilidad.slice(0, c.nivelPista >= 2 ? 2 : 1));
      if (c.resultado) partes.push(`Tu resultado: ${String(c.resultado.valor).replace('.', ',')} ${c.resultado.unidad}. La Guía no te dice si es correcto: usa la comprobación por otro camino del paso 8.`);
      break;
    default:
      partes.push(...PREGUNTAS[c.dificultad].slice(0, c.nivelPista >= 2 ? 2 : 1));
  }
  partes.push('¿Por qué crees que esa idea sirve aquí? Escríbelo en tu justificación.');
  return partes.filter(Boolean).join(' ');
}

export type ResultadoGuia = { ok: true; texto: string; origen: 'simulacion' | 'programada' | 'ia' } | { ok: false; motivo: string };

/** Envía (o simula) la consulta. Valida SIEMPRE antes de cualquier envío. */
export async function consultarGuia(M: ConfigMision, c: ConsultaGuia, ejercicio: Ejercicio | null): Promise<ResultadoGuia> {
  const v = validarConsulta(c);
  if (!v.ok) return { ok: false, motivo: v.motivo };
  if (MODO === 'real') {
    const motivo = await autorizarGuia(v.consulta.tema, v.consulta.nivelPista);
    if (motivo) return { ok: false, motivo };
  }
  return {
    ok: true, texto: responderDemo(M, v.consulta, ejercicio),
    origen: MODO === 'real' ? 'programada' : 'simulacion',
  };
}
