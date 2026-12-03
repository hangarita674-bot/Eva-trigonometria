import type { Modo } from '../config';
import type { IdMision } from '../contenido/tipos';

export type Dispositivo = 'computador' | 'tableta' | 'telefono';

export interface Sesion {
  inicio: string; // ISO
  ultimaActividad: string; // ISO
  dispositivo: Dispositivo;
  versionEva: string;
}

/** Registro de proceso: contexto para el análisis de diseño, NO puntaje. */
export interface EventoProceso {
  t: string;
  modulo: string;
  paso: string;
  tipo: 'pista' | 'revision' | 'paso_completado' | 'entrada' | 'ejercicio' | 'guia';
  detalle: Record<string, unknown>;
}

export interface Medicion {
  a: number;
  b: number;
  c: number;
}

export interface RespuestaNumerica {
  valor: string;
  unidad: string;
}

export interface RespuestaParte {
  valor: string;
  unidad: string;
  /** Opción de la decisión cerrada (si la parte la tiene). */
  opcion: string;
  /** Herramienta elegida (misión integradora). */
  herramienta: string;
}

export interface EstadoMision {
  pasoActual: number;
  completados: boolean[];
  /** Versiones de la actividad con las que trabajó (para el análisis entre ciclos). */
  versionesActividad: string[];
  situacion: {
    incognita: string;
    datos: Record<string, '' | 'necesario' | 'no_necesario'>;
    porqueNoNecesario: string;
  };
  prediccion: { opcion: string; porque: string };
  video: {
    curiosidad: string;
    medio: '' | 'video' | 'texto' | 'ambos';
    comprension: Record<string, string>;
    intentos: Record<string, string[]>;
    respuestaAbierta: string;
  };
  exploracion: {
    mediciones: Record<string, number>[];
    respuestas: Record<string, string>;
    relacion: string;
    contraste: string;
  };
  problema: {
    esquemaTexto: string;
    dibujo: string | null;
    respuestas: Record<string, RespuestaParte>;
    decision: string;
  };
  /** Ejercicios progresivos: respuesta, intentos y último resultado de la revisión. */
  ejercicios: Record<string, { valor: string; unidad: string; opcion: string; intentos: string[]; resultado: string }>;
  /** Interpretación del resultado del reto y actividad de transferencia. */
  interpretacion: string;
  transferencia: string;
  /** Modalidad de ayuda disponible y contadores de uso (sin conversaciones ni texto del estudiante). */
  ayuda: RegistroAyuda;
  justificacion: Record<string, string>;
  comprobacion: { marcas: Record<string, boolean>; nota: string; simulacion: string };
  reflexion: Record<string, string>;
  /** Inicio y cierre de cada parte (evidencia de tiempos para el pilotaje). */
  partes: Record<string, { inicio: string | null; fin: string | null }>;
}

/** @deprecated forma de la versión 2.2, solo para migrar respaldos y datos locales */
type EstadoPitagorasV22 = Omit<EstadoMision, 'problema' | 'exploracion'> & {
  exploracion: EstadoMision['exploracion'];
  reto?: {
    esquemaTexto: string;
    dibujo: string | null;
    parteA: { valor: string; unidad: string; decision: string };
    parteB: { valor: string; unidad: string };
    decision?: string;
  };
};

export interface EstadoFamiliarizacion {
  completada: boolean;
  valor: RespuestaNumerica;
  dibujo: string | null;
  texto: string;
  usoPista: boolean;
}

export interface EstadoParticipante {
  formato: 'EVA-estado-v1';
  codigo: string;
  modo: Modo;
  versionEva: string;
  creado: string;
  actualizado: string;
  sesiones: Sesion[];
  eventos: EventoProceso[];
  familiarizacion: EstadoFamiliarizacion;
  misiones: Partial<Record<IdMision, EstadoMision>>;
}

/** Ruta de cada misión (ajuste aprobado tras la revisión del curso de Classroom). */
export const PASOS_MISION = [
  'Situación',
  'Predicción',
  'Video',
  'Exploración',
  'Ejercicios',
  'Problema',
  'Justificación',
  'Comprobación',
  'Reflexión',
] as const;

export type ModalidadAyuda = 'pistas_y_guia_programada' | 'pistas_programadas' | 'pistas_y_guia_simulada' | 'pistas_y_guia_ia';
export interface RegistroAyuda {
  /** Modalidades que estuvieron disponibles durante la misión. */
  modalidades: ModalidadAyuda[];
  /** Consultas a la Guía por tipo de dificultad (solo contadores). */
  consultas: Record<string, number>;
  /** Nivel de pista solicitado a la Guía: [nivel 1, nivel 2, nivel 3]. */
  niveles: [number, number, number];
  /** Veces que eligió «Continuar sin la Guía». */
  sinGuia: number;
  /** Consultas bloqueadas por el control de datos. */
  bloqueadas: number;
}
export const ayudaInicial = (): RegistroAyuda => ({ modalidades: [], consultas: {}, niveles: [0, 0, 0], sinGuia: 0, bloqueadas: 0 });

export function estadoMisionInicial(): EstadoMision {
  return {
    pasoActual: 0,
    completados: PASOS_MISION.map(() => false),
    versionesActividad: [],
    situacion: { incognita: '', datos: {}, porqueNoNecesario: '' },
    prediccion: { opcion: '', porque: '' },
    video: { curiosidad: '', medio: '', comprension: {}, intentos: {}, respuestaAbierta: '' },
    exploracion: { mediciones: [], respuestas: {}, relacion: '', contraste: '' },
    problema: { esquemaTexto: '', dibujo: null, respuestas: {}, decision: '' },
    ejercicios: {},
    interpretacion: '',
    transferencia: '',
    ayuda: ayudaInicial(),
    justificacion: {},
    comprobacion: { marcas: {}, nota: '', simulacion: '' },
    reflexion: {},
    partes: {},
  };
}

export function respuestaVacia(): RespuestaParte {
  return { valor: '', unidad: '', opcion: '', herramienta: '' };
}

/** Completa campos faltantes de una misión guardada sin borrar respuestas. */
function completarMision(x: Partial<EstadoMision> & Record<string, unknown>): EstadoMision {
  const base = estadoMisionInicial();
  const v = (x.video ?? {}) as Partial<EstadoMision['video']> & { opcionComprension?: string; intentosComprension?: string[] };
  const pred = (x.prediccion ?? {}) as Partial<EstadoMision['prediccion']> & { despuesDeObservar?: string };
  const m: EstadoMision = {
    ...base,
    ...x,
    situacion: { ...base.situacion, ...(x.situacion ?? {}) },
    prediccion: { opcion: pred.opcion ?? '', porque: pred.porque ?? '' },
    video: {
      ...base.video,
      curiosidad: v.curiosidad ?? '',
      medio: v.medio ?? '',
      respuestaAbierta: v.respuestaAbierta ?? '',
      comprension: v.comprension ?? (v.opcionComprension ? { hipotenusa: v.opcionComprension } : {}),
      intentos: v.intentos ?? (v.intentosComprension ? { hipotenusa: v.intentosComprension } : {}),
    },
    exploracion: {
      ...base.exploracion,
      ...(x.exploracion ?? {}),
      respuestas: { ...(x.exploracion?.respuestas ?? {}) },
      contraste: x.exploracion?.contraste ?? pred.despuesDeObservar ?? '',
    },
    problema: {
      ...base.problema,
      ...(x.problema ?? {}),
      respuestas: { ...(x.problema?.respuestas ?? {}) },
    },
    ejercicios: { ...(x.ejercicios ?? {}) },
    interpretacion: x.interpretacion ?? '',
    transferencia: x.transferencia ?? '',
    ayuda: { ...ayudaInicial(), ...(x.ayuda ?? {}) },
    justificacion: { ...(x.justificacion ?? {}) },
    comprobacion: { ...base.comprobacion, ...(x.comprobacion ?? {}) },
    reflexion: { ...(x.reflexion ?? {}) },
    partes: { ...(x.partes ?? {}) },
    versionesActividad: x.versionesActividad ?? [],
  };
  delete (m as unknown as Record<string, unknown>).reto;
  // Versión 0.3 (8 pasos): se insertó «Ejercicios» como paso 5. Se conserva el avance.
  if (Array.isArray(x.completados) && x.completados.length === PASOS_MISION.length - 1) {
    m.completados = [...x.completados.slice(0, 4), false, ...x.completados.slice(4)];
    m.pasoActual = (x.pasoActual ?? 0) >= 4 ? (x.pasoActual ?? 0) + 1 : (x.pasoActual ?? 0);
  } else if (!Array.isArray(x.completados) || x.completados.length !== PASOS_MISION.length) {
    m.completados = base.completados;
    m.pasoActual = 0;
  }
  return m;
}

/**
 * Adapta un estado guardado con una versión anterior de la plataforma
 * (2.0 a 2.2: un solo campo «pitagoras» con «reto»). Nunca borra respuestas.
 */
export function migrarEstado(e: EstadoParticipante): EstadoParticipante {
  const crudo = e as EstadoParticipante & { pitagoras?: EstadoPitagorasV22 };
  const misiones: EstadoParticipante['misiones'] = {};
  for (const [id, m] of Object.entries(crudo.misiones ?? {})) {
    if (m) misiones[id as IdMision] = completarMision(m as never);
  }
  if (crudo.pitagoras && !misiones.pitagoras) {
    const viejo = crudo.pitagoras;
    const r = viejo.reto;
    const problema: EstadoMision['problema'] = r
      ? {
          esquemaTexto: r.esquemaTexto ?? '',
          dibujo: r.dibujo ?? null,
          decision: r.decision ?? '',
          respuestas: {
            A: { valor: r.parteA?.valor ?? '', unidad: r.parteA?.unidad ?? '', opcion: r.parteA?.decision ?? '', herramienta: '' },
            B: { valor: r.parteB?.valor ?? '', unidad: r.parteB?.unidad ?? '', opcion: '', herramienta: '' },
          },
        }
      : estadoMisionInicial().problema;
    misiones.pitagoras = completarMision({ ...(viejo as unknown as Partial<EstadoMision>), problema } as never);
  }
  const { pitagoras: _omitir, ...resto } = crudo;
  void _omitir;
  return { ...resto, familiarizacion: { ...estadoInicial(e.codigo, e.modo, e.versionEva).familiarizacion, ...(e.familiarizacion ?? {}) }, misiones };
}

export function estadoInicial(codigo: string, modo: Modo, versionEva: string): EstadoParticipante {
  const ahora = new Date().toISOString();
  return {
    formato: 'EVA-estado-v1',
    codigo,
    modo,
    versionEva,
    creado: ahora,
    actualizado: ahora,
    sesiones: [],
    eventos: [],
    familiarizacion: {
      completada: false,
      valor: { valor: '', unidad: '' },
      dibujo: null,
      texto: '',
      usoPista: false,
    },
    misiones: {},
  };
}
