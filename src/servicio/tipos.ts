/**
 * Contrato del servicio de pruebas A y B (y de la evaluación docente).
 * Dos implementaciones:
 *  - demo: en el navegador, con problemas FICTICIOS (nunca los instrumentos).
 *  - supabase: servidor con reglas de fila; los enunciados viven solo allí.
 */
export const DURACION_PRUEBA_MIN = 45;

export type IdPrueba = 'A' | 'B';
export type EstadoPrueba = 'cerrada' | 'habilitada' | 'finalizada';
export type Dimension = 'comprension' | 'representacion' | 'procedimiento' | 'calculo';

export const DIMENSIONES: { id: Dimension; nombre: string; niveles: [string, string, string, string] }[] = [
  { id: 'comprension', nombre: 'Comprensión', niveles: ['Sin evidencia suficiente', 'Reconoce datos aislados', 'Identifica lo esencial con omisiones', 'Identifica incógnita, datos y condiciones'] },
  { id: 'representacion', nombre: 'Representación', niveles: ['Sin representación pertinente', 'Esquema parcial o incorrecto', 'Modelo útil con omisiones', 'Relaciones y magnitudes coherentes'] },
  { id: 'procedimiento', nombre: 'Procedimiento', niveles: ['Sin estrategia pertinente', 'Relación útil sin sostenerla', 'Estrategia pertinente, explicación parcial', 'Estrategia adecuada y justificada'] },
  { id: 'calculo', nombre: 'Cálculo y comprobación', niveles: ['Sin desarrollo válido', 'Avances con errores sustantivos', 'Resultado sustancial, revisión incompleta', 'Opera, interpreta, usa unidades y verifica'] },
];

/** Los seis campos de respuesta por problema. */
export const CAMPOS_PROBLEMA = [
  { id: 'datos', etiqueta: '1. Datos conocidos e incógnita', ayuda: '¿Qué datos da el problema? ¿Qué se pregunta?' },
  { id: 'representacion', etiqueta: '2. Representación o croquis', ayuda: 'Describe tu dibujo o dibújalo en el recuadro.' },
  { id: 'procedimiento', etiqueta: '3. Procedimiento elegido y por qué', ayuda: '¿Qué relación usarás? ¿Por qué sirve en esta situación?' },
  { id: 'calculos', etiqueta: '4. Desarrollo de los cálculos', ayuda: 'Escribe los pasos.' },
  { id: 'resultado', etiqueta: '5. Resultado, unidades e interpretación', ayuda: '¿Qué significa tu resultado en la situación?' },
  { id: 'comprobacion', etiqueta: '6. Comprobación', ayuda: '¿Cómo revisaste que el resultado es razonable?' },
] as const;
export type IdCampo = (typeof CAMPOS_PROBLEMA)[number]['id'];
export type Campos = Partial<Record<IdCampo, string>>;

export interface InfoPrueba {
  id: IdPrueba;
  nombre: string;
  estado: EstadoPrueba;
  duracionMin: number;
  instrucciones: string;
}
export interface ProblemaPrueba {
  numero: number;
  titulo: string;
  enunciado: string;
}
export interface RespuestaProblema {
  numero: number;
  campos: Campos;
  croquis: string | null;
  version: number;
}
export interface PruebaAbierta {
  intentoId: string;
  iniciadoEn: string;
  segundosActivos: number;
  prueba: Omit<InfoPrueba, 'estado'>;
  problemas: ProblemaPrueba[];
  respuestas: RespuestaProblema[];
  /** true si los problemas son ejemplos ficticios del modo demostración. */
  ficticia: boolean;
}

export interface IntentoDocente {
  id: string;
  pruebaId: IdPrueba;
  codigo: string;
  iniciadoEn: string;
  entregadoEn: string | null;
  estado: 'en_curso' | 'entregado' | 'anulado';
  segundosActivos: number;
  dispositivo: string;
}
export interface Calificacion {
  intentoId: string;
  numero: number;
  dimension: Dimension;
  puntaje: 0 | 1 | 2 | 3;
  observacion: string;
  evaluador: string;
  confirmada: boolean;
  actualizadoEn: string;
}
export interface CambioCalificacion {
  intentoId: string;
  numero: number;
  dimension: Dimension;
  evaluador: string;
  puntajeAnterior: number | null;
  puntajeNuevo: number;
  observacion: string;
  confirmada: boolean;
  cambiadoEn: string;
}
export interface CambioEstado {
  pruebaId: IdPrueba;
  estadoAnterior: EstadoPrueba | null;
  estadoNuevo: EstadoPrueba;
  motivo: string;
  cambiadoEn: string;
}

export type CodigoError =
  | 'acceso_denegado'
  | 'prueba_no_habilitada'
  | 'intento_cerrado'
  | 'conflicto_version'
  | 'otra_prueba_habilitada'
  | 'instrumento_incompleto'
  | 'sin_conexion'
  | 'desconocido';

export type CicloIBD = 'antes' | 'ciclo1' | 'rediseno' | 'ciclo2' | 'despues';
export const CICLOS: Record<CicloIBD, string> = {
  antes: 'Antes de la intervención (familiarización y pretest)',
  ciclo1: 'Ciclo 1 (Pitágoras y ley de senos)',
  rediseno: 'Rediseño',
  ciclo2: 'Ciclo 2 (cosenos, Herón e integradora)',
  despues: 'Después (postest, reflexión y entrevistas)',
};
export type TipoBitacora = 'incidencia' | 'ajuste' | 'observacion' | 'decision';
export interface EntradaBitacora {
  id: string;
  ciclo: CicloIBD;
  tipo: TipoBitacora;
  mision: string;
  descripcion: string;
  evidencia: string;
  justificacion: string;
  versionAnterior: string;
  versionNueva: string;
  creadoEn: string;
}

export class ErrorServicio extends Error {
  codigo: CodigoError;
  constructor(codigo: CodigoError, mensaje?: string) {
    super(mensaje ?? codigo);
    this.codigo = codigo;
  }
}

export const MENSAJE_ERROR: Record<CodigoError, string> = {
  acceso_denegado: 'No tienes acceso a esta prueba con la sesión actual.',
  prueba_no_habilitada: 'La prueba no está habilitada en este momento. El docente la habilita al comenzar la sesión.',
  intento_cerrado: 'Ya entregaste esta prueba. No se puede modificar.',
  conflicto_version: 'Esta prueba se modificó en otra pestaña o equipo. Recarga para continuar con la versión más reciente.',
  otra_prueba_habilitada: 'La otra prueba está habilitada. Ciérrala antes de habilitar esta.',
  instrumento_incompleto: 'Carga los cuatro problemas del instrumento reservado antes de habilitar la prueba.',
  sin_conexion: 'No hay conexión con el servidor. Tus respuestas quedan en este equipo y se enviarán al volver la conexión.',
  desconocido: 'Ocurrió un error inesperado. Avisa al docente.',
};

export interface ServicioPruebas {
  readonly tipo: 'demo' | 'supabase';
  // participante
  listarPruebas(): Promise<InfoPrueba[]>;
  abrirPrueba(id: IdPrueba, dispositivo: string): Promise<PruebaAbierta>;
  guardarRespuesta(intentoId: string, r: RespuestaProblema, segundos: number): Promise<number>;
  entregar(intentoId: string, segundos: number): Promise<void>;
  // docente
  cambiarEstado(id: IdPrueba, estado: EstadoPrueba, motivo: string): Promise<void>;
  historialEstados(): Promise<CambioEstado[]>;
  listarIntentos(): Promise<IntentoDocente[]>;
  leerIntento(intentoId: string): Promise<{ intento: IntentoDocente; problemas: ProblemaPrueba[]; respuestas: RespuestaProblema[]; referencias: Record<number, string> }>;
  calificaciones(intentoId?: string): Promise<Calificacion[]>;
  calificar(c: Omit<Calificacion, 'evaluador' | 'actualizadoEn'>): Promise<void>;
  historialCalificaciones(intentoId: string): Promise<CambioCalificacion[]>;
  // bitácora de investigación basada en diseño
  listarBitacora(): Promise<EntradaBitacora[]>;
  agregarBitacora(e: Omit<EntradaBitacora, 'id' | 'creadoEn'>): Promise<void>;
}
