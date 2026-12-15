import { autocomprobarEjercicio, type Ejercicio } from '../misiones/ejercicios';
/**
 * Configuración editable de las actividades (sin tocar el código).
 * Vive en public/contenido/actividades.json y se edita desde el panel docente.
 */

export type IdMision = 'pitagoras' | 'senos' | 'cosenos' | 'heron' | 'integradora';

export interface Pregunta {
  id: string;
  texto: string;
}

export interface OpcionRespuesta {
  id: string;
  texto: string;
  /** Retroalimentación formativa al elegirla (solo en misiones). */
  retro: string;
  pertinente: boolean;
}

export interface ItemComprension {
  id: string;
  pregunta: string;
  opciones: OpcionRespuesta[];
}

/** Parte de la misión pensada para una sesión corta (15–25 min). */
export interface BloqueMision {
  id: string;
  titulo: string;
  /** Índices de pasos (0 a 7), contiguos. */
  pasos: number[];
  minutos: string;
}

export interface DatoSituacion {
  id: string;
  texto: string;
}

export type Magnitud = 'longitud' | 'area' | 'angulo' | 'conteo';

export const HERRAMIENTAS = [
  { id: 'pitagoras', texto: 'Teorema de Pitágoras' },
  { id: 'senos', texto: 'Ley de senos' },
  { id: 'cosenos', texto: 'Ley de cosenos' },
  { id: 'heron', texto: 'Fórmula de Herón' },
  { id: 'otra', texto: 'Otra estrategia' },
] as const;

/** Una parte del problema contextualizado. */
export interface ParteProblema {
  id: string;
  enunciado: string;
  /** Etiqueta de la casilla del resultado. */
  etiqueta: string;
  magnitud: Magnitud;
  /** Decisión cerrada a partir del resultado (p. ej. «alcanza / no alcanza»). */
  decision?: { pregunta: string; opciones: { id: string; texto: string }[] };
  /** Misión integradora: el estudiante elige y justifica la herramienta. */
  eleccionHerramienta?: boolean;
  pistas: string[];
  /** Tolerancia: absoluta en la unidad base (m, m², °) y relativa (0,01 = 1 %). */
  tolerancia: { absoluta: number; relativa: number };
}

export interface ConfigProblema {
  /** Datos numéricos. Los resultados de referencia se CALCULAN a partir de ellos. */
  datos: Record<string, number>;
  partes: ParteProblema[];
  /** Decisión práctica abierta (recomendación argumentada). */
  preguntaDecision: string;
}

/** Estado de desarrollo visible para estudiantes, docente y director. */
export type EstadoDesarrollo = 'probada' | 'preliminar' | 'en_desarrollo';

export interface ConfigAsistente {
  activo: boolean;
  /** Nivel máximo de pista que puede dar la Guía (1, 2 o 3). */
  nivelMaximo: 1 | 2 | 3;
  /** Consultas permitidas por estudiante en esta misión. */
  limite: number;
  /** Indicaciones pedagógicas del docente (se envían al servicio; sin datos de estudiantes). */
  indicaciones: string;
}

export interface ConfigMision {
  id: IdMision;
  numero: number;
  titulo: string;
  /** Módulo del curso de Classroom del que proviene. */
  moduloClassroom: string;
  ciclo: 1 | 2;
  version: string;
  disponible: boolean;
  estadoDesarrollo: EstadoDesarrollo;
  notaEstado: string;
  nota: string;
  situacion: { titulo: string; parrafos: string[]; pregunta: string; datos: DatoSituacion[] };
  prediccion: { pregunta: string; opciones: { id: string; texto: string }[] };
  video: {
    /** URL de YouTube configurada por el docente. null = pendiente (no se inventa). */
    url: string | null;
    titulo: string;
    /** Procedencia verificable del video y estado de revisión docente. */
    fuente: {
      canal: string;
      tituloOriginal: string;
      publicado?: string;
      verificacion: string;
      revisadoPorDocente: boolean;
    } | null;
    preguntaCuriosidad: string;
    comprension: { items: ItemComprension[]; preguntaAbierta: string };
    alternativaTexto: string[];
  };
  exploracion: {
    /** ID o URL GeoGebra. null = pendiente (se usa el explorador propio). */
    geogebra: string | null;
    instrucciones: string[];
    /** Valores que el estudiante anota al explorar (vacío = sin tabla de mediciones). */
    campos: { id: string; etiqueta: string; unidad: string }[];
    preguntasLibre: Pregunta[];
    preguntaRelacion: string;
    preguntaContraste: string;
  };
  problema: ConfigProblema | null;
  /** Ejercicios progresivos (4 a 6), antes del reto. */
  ejercicios: Ejercicio[];
  /** Pregunta para interpretar el resultado del reto en la situación. */
  preguntaInterpretacion: string;
  /** Actividad de transferencia a una situación nueva (respuesta abierta). */
  transferencia: { situacion: string; pregunta: string };
  /** Configuración de Guía Matemática para esta misión. */
  asistente: ConfigAsistente;
  bloques: BloqueMision[];
  justificacion: Pregunta[];
  comprobacion: Pregunta[];
  reflexion: Pregunta[];
}

export interface CambioActividad {
  fecha?: string;
  mision: IdMision | 'general';
  ciclo: 1 | 2;
  versionAnterior: string;
  versionNueva: string;
  campos: string[];
  evidencia: string;
  modificacion: string;
  justificacion: string;
}

export interface ArchivoActividades {
  formato: 'EVA-actividades-v1';
  /** Enlace al curso en Classroom para «Volver a Classroom». Vacío = página general de Classroom. */
  urlClassroom: string;
  misiones: ConfigMision[];
  historial: CambioActividad[];
}

export const URL_CLASSROOM_GENERAL = 'https://classroom.google.com/';

/* ---------- Validación (se usa en el panel antes de publicar) ---------- */

export interface Problema {
  campo: string;
  mensaje: string;
  grave: boolean;
}

export function idYouTube(url: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  const m =
    t.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/(?:embed|shorts|live)\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/) ??
    t.match(/^([A-Za-z0-9_-]{11})$/);
  return m ? m[1] : null;
}

function numeroEnTexto(n: number, texto: string): boolean {
  const variantes = [String(n), String(n).replace('.', ',')];
  return variantes.some((v) => new RegExp(`(^|[^\\d,.])${v.replace('.', '\\.')}(?![\\d])`).test(texto));
}

export function validarMision(m: ConfigMision): Problema[] {
  const p: Problema[] = [];
  if (!/^\d+\.\d+$/.test(m.version)) p.push({ campo: 'version', mensaje: 'La versión debe tener la forma 1.0, 1.1…', grave: true });
  if (m.video.url && !idYouTube(m.video.url)) {
    p.push({ campo: 'video.url', mensaje: 'El enlace de video no es un enlace de YouTube reconocible.', grave: true });
  }
  if (!m.video.url) p.push({ campo: 'video.url', mensaje: 'Sin video configurado: el estudiante verá la explicación en texto.', grave: false });
  if (m.video.alternativaTexto.filter((x) => x.trim()).length === 0) {
    p.push({ campo: 'video.alternativaTexto', mensaje: 'Falta la alternativa textual del video.', grave: true });
  }
  m.video.comprension.items.forEach((it, i) => {
    if (it.opciones.filter((o) => o.pertinente).length !== 1) {
      p.push({ campo: 'video.comprension', mensaje: `La pregunta de comprensión ${i + 1} debe tener exactamente una opción pertinente.`, grave: true });
    }
  });
  if (m.video.url && m.video.fuente && !m.video.fuente.revisadoPorDocente) {
    p.push({ campo: 'video.fuente', mensaje: 'El video aún no está marcado como revisado por el docente.', grave: false });
  }
  if (m.disponible && !m.problema) {
    p.push({ campo: 'problema', mensaje: 'Una misión disponible necesita un problema contextualizado.', grave: true });
  }
  if (m.disponible) {
    const todos = m.bloques.flatMap((b) => b.pasos).sort((a, b) => a - b);
    if (todos.join(',') !== '0,1,2,3,4,5,6,7,8') {
      p.push({ campo: 'bloques', mensaje: 'Las partes de la misión deben cubrir los 9 pasos, cada uno una sola vez.', grave: true });
    }
    const ej = m.ejercicios ?? [];
    if (ej.length < 4 || ej.length > 6) p.push({ campo: 'ejercicios', mensaje: `Debe haber entre 4 y 6 ejercicios progresivos (hay ${ej.length}).`, grave: true });
    if (ej.filter((e) => e.tipo === 'numerico').length < 2) {
      p.push({ campo: 'ejercicios', mensaje: 'Incluye al menos dos ejercicios numéricos con errores frecuentes diagnosticados.', grave: true });
    }
    for (let i = 1; i < ej.length; i++) {
      if (ej[i].nivel < ej[i - 1].nivel) p.push({ campo: 'ejercicios', mensaje: 'Los ejercicios deben ir de menor a mayor nivel.', grave: false });
    }
    for (const e of ej) for (const x of autocomprobarEjercicio(e)) p.push({ campo: `ejercicios.${e.id}`, mensaje: x, grave: true });
    if (!m.preguntaInterpretacion?.trim()) p.push({ campo: 'preguntaInterpretacion', mensaje: 'Falta la pregunta de interpretación del resultado.', grave: true });
    if (!m.transferencia?.situacion?.trim() || !m.transferencia?.pregunta?.trim()) {
      p.push({ campo: 'transferencia', mensaje: 'Falta la actividad de transferencia a una situación nueva.', grave: true });
    }
  }
  if (!m.exploracion.geogebra) p.push({ campo: 'exploracion.geogebra', mensaje: 'Sin GeoGebra configurado: se usa el explorador propio.', grave: false });
  if (m.problema) {
    const textoSituacion = m.situacion.parrafos.join(' ');
    for (const [nombre, valor] of Object.entries(m.problema.datos)) {
      if (!(valor > 0)) p.push({ campo: `problema.datos.${nombre}`, mensaje: `El dato «${nombre}» debe ser positivo.`, grave: true });
      if (!numeroEnTexto(valor, textoSituacion)) {
        p.push({
          campo: `problema.datos.${nombre}`,
          mensaje: `El valor ${String(valor).replace('.', ',')} no aparece en el texto de la situación. Revisa que texto y datos coincidan.`,
          grave: true,
        });
      }
    }
    m.problema.partes.forEach((pt) => {
      if (pt.pistas.length === 0) p.push({ campo: `problema.${pt.id}.pistas`, mensaje: `La parte ${pt.id} no tiene pistas.`, grave: false });
    });
  }
  return p;
}

/** Sube la versión menor: 1.0 → 1.1 */
export function siguienteVersion(v: string): string {
  const [a, b] = v.split('.').map(Number);
  return `${a}.${(b || 0) + 1}`;
}
