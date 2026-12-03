/**
 * Servicio de pruebas en MODO DEMOSTRACIÓN.
 * Funciona en el navegador con problemas FICTICIOS creados para probar la
 * interfaz. No son los enunciados de las pruebas A y B, que nunca están en
 * este código. Reproduce las mismas reglas que el servidor real
 * (supabase/migrations/0001_eva_pruebas.sql): prueba habilitada, intento único,
 * control de versión, cierre tras la entrega y calificación solo docente.
 */
import { abrir, ALMACEN_DEMO } from '../datos/almacen';
import {
  DURACION_PRUEBA_MIN,
  ErrorServicio,
  type Calificacion,
  type CambioCalificacion,
  type CambioEstado,
  type EntradaBitacora,
  type EstadoPrueba,
  type IdPrueba,
  type InfoPrueba,
  type IntentoDocente,
  type ProblemaPrueba,
  type PruebaAbierta,
  type RespuestaProblema,
  type ServicioPruebas,
} from './tipos';

const AVISO = 'Ejemplo ficticio para probar la plataforma: no corresponde a las pruebas A y B del estudio.';

/** Problemas de ejemplo, distintos de los instrumentos y de las misiones. */
export const PROBLEMAS_DEMO: Record<IdPrueba, ProblemaPrueba[]> = {
  A: [
    { numero: 1, titulo: 'Ejemplo 1 · Una rampa', enunciado: `${AVISO} Una rampa sube 2 m de altura y su base horizontal mide 7 m. ¿Qué longitud tiene la superficie de la rampa?` },
    { numero: 2, titulo: 'Ejemplo 2 · Un faro', enunciado: `${AVISO} Dos observadores separados 50 m ven un faro. Los ángulos entre la línea que los une y las visuales al faro miden 52° y 61°. ¿A qué distancia está el faro del primer observador?` },
    { numero: 3, titulo: 'Ejemplo 3 · Dos cercas', enunciado: `${AVISO} Dos cercas de 16 m y 21 m salen de un mismo poste y forman un ángulo de 75°. ¿Qué distancia separa sus extremos?` },
    { numero: 4, titulo: 'Ejemplo 4 · Una terraza', enunciado: `${AVISO} Una terraza triangular tiene lados de 8 m, 11 m y 15 m. ¿Cuál es su área?` },
  ],
  B: [
    { numero: 1, titulo: 'Ejemplo 1 · Una pantalla', enunciado: `${AVISO} Una pantalla rectangular mide 1,6 m de ancho y 0,9 m de alto. ¿Cuánto mide su diagonal?` },
    { numero: 2, titulo: 'Ejemplo 2 · Una antena', enunciado: `${AVISO} Desde dos puntos separados 40 m se observa una antena con ángulos de 47° y 68° respecto a la línea que los une. ¿A qué distancia está la antena del segundo punto?` },
    { numero: 3, titulo: 'Ejemplo 3 · Dos tuberías', enunciado: `${AVISO} Dos tuberías de 12 m y 19 m salen de una misma válvula con un ángulo de 100°. ¿Qué distancia separa sus extremos?` },
    { numero: 4, titulo: 'Ejemplo 4 · Una lona', enunciado: `${AVISO} Una lona triangular tiene lados de 6 m, 9 m y 11 m. ¿Cuál es su área?` },
  ],
};
/** Resultados de referencia de los EJEMPLOS ficticios (solo para el panel docente de demostración). */
export const REFERENCIAS_DEMO: Record<IdPrueba, Record<number, string>> = {
  A: { 1: '√53 ≈ 7,28 m', 2: '50·sen 61°/sen 67° ≈ 47,51 m', 3: '√(16² + 21² − 2·16·21·cos 75°) ≈ 22,87 m', 4: 's = 17; √1836 ≈ 42,85 m²' },
  B: { 1: '√3,37 ≈ 1,84 m', 2: '40·sen 47°/sen 65° ≈ 32,28 m', 3: '√(12² + 19² − 2·12·19·cos 100°) ≈ 24,17 m', 4: 's = 13; √728 ≈ 26,98 m²' },
};

interface EstadoDemo {
  pruebas: Record<IdPrueba, InfoPrueba>;
  historial: CambioEstado[];
  intentos: IntentoDocente[];
  respuestas: Record<string, RespuestaProblema[]>;
  calificaciones: Calificacion[];
  historialCalif: CambioCalificacion[];
  bitacora?: EntradaBitacora[];
}
const CLAVE = 'pruebas-demo';
const INSTRUCCIONES = 'Resuelve individualmente los cuatro problemas. Puedes usar calculadora científica básica. No hay pistas, videos ni GeoGebra.';

function inicial(): EstadoDemo {
  const p = (id: IdPrueba, nombre: string): InfoPrueba => ({ id, nombre, estado: 'cerrada', duracionMin: DURACION_PRUEBA_MIN, instrucciones: INSTRUCCIONES });
  return {
    pruebas: { A: p('A', 'Prueba inicial (forma A) · demostración'), B: p('B', 'Prueba final (forma B) · demostración') },
    historial: [],
    intentos: [],
    respuestas: {},
    calificaciones: [],
    historialCalif: [],
  };
}

export class ServicioPruebasDemo implements ServicioPruebas {
  readonly tipo = 'demo' as const;
  /** @param codigoActual código del participante con sesión abierta (o null si es el docente). */
  private codigoActual: () => string | null;
  private evaluador: string;
  constructor(codigoActual: () => string | null, evaluador = 'docente-demo') {
    this.codigoActual = codigoActual;
    this.evaluador = evaluador;
  }

  private async leer(): Promise<EstadoDemo> {
    const db = await abrir();
    return ((await db.get(ALMACEN_DEMO, CLAVE)) as { datos: EstadoDemo } | undefined)?.datos ?? inicial();
  }
  private async escribir(e: EstadoDemo) {
    const db = await abrir();
    await db.put(ALMACEN_DEMO, { id: CLAVE, datos: e });
  }
  private participante(): string {
    const c = this.codigoActual();
    if (!c) throw new ErrorServicio('acceso_denegado');
    return c;
  }

  async listarPruebas() {
    return Object.values((await this.leer()).pruebas);
  }

  async abrirPrueba(id: IdPrueba, dispositivo: string): Promise<PruebaAbierta> {
    const codigo = this.participante();
    const e = await this.leer();
    const p = e.pruebas[id];
    if (p.estado !== 'habilitada') throw new ErrorServicio('prueba_no_habilitada');
    let intento = e.intentos.find((i) => i.pruebaId === id && i.codigo === codigo);
    if (!intento) {
      intento = {
        id: `demo-${id}-${codigo}`,
        pruebaId: id,
        codigo,
        iniciadoEn: new Date().toISOString(),
        entregadoEn: null,
        estado: 'en_curso',
        segundosActivos: 0,
        dispositivo: dispositivo.slice(0, 120),
      };
      e.intentos.push(intento);
      await this.escribir(e);
    }
    if (intento.estado !== 'en_curso') throw new ErrorServicio('intento_cerrado');
    const { estado: _e, ...prueba } = p;
    return {
      intentoId: intento.id,
      iniciadoEn: intento.iniciadoEn,
      segundosActivos: intento.segundosActivos,
      prueba,
      problemas: PROBLEMAS_DEMO[id],
      respuestas: e.respuestas[intento.id] ?? [],
      ficticia: true,
    };
  }

  async guardarRespuesta(intentoId: string, r: RespuestaProblema, segundos: number) {
    const codigo = this.participante();
    const e = await this.leer();
    const i = e.intentos.find((x) => x.id === intentoId);
    if (!i || i.codigo !== codigo) throw new ErrorServicio('acceso_denegado');
    if (i.estado !== 'en_curso') throw new ErrorServicio('intento_cerrado');
    if (e.pruebas[i.pruebaId].estado !== 'habilitada') throw new ErrorServicio('prueba_no_habilitada');
    const lista = (e.respuestas[intentoId] ??= []);
    const previa = lista.find((x) => x.numero === r.numero);
    if (previa && previa.version !== r.version) throw new ErrorServicio('conflicto_version');
    const nueva = { ...r, version: (previa?.version ?? 0) + 1 };
    e.respuestas[intentoId] = [...lista.filter((x) => x.numero !== r.numero), nueva].sort((a, b) => a.numero - b.numero);
    i.segundosActivos = Math.max(i.segundosActivos, Math.min(segundos, 4 * 3600));
    await this.escribir(e);
    return nueva.version;
  }

  async entregar(intentoId: string, segundos: number) {
    const codigo = this.participante();
    const e = await this.leer();
    const i = e.intentos.find((x) => x.id === intentoId);
    if (!i || i.codigo !== codigo || i.estado !== 'en_curso') throw new ErrorServicio('acceso_denegado');
    i.estado = 'entregado';
    i.entregadoEn = new Date().toISOString();
    i.segundosActivos = Math.max(i.segundosActivos, Math.min(segundos, 4 * 3600));
    await this.escribir(e);
  }

  // ── docente (en demostración, el panel desbloqueado actúa como docente) ──
  async cambiarEstado(id: IdPrueba, estado: EstadoPrueba, motivo: string) {
    const e = await this.leer();
    const otra: IdPrueba = id === 'A' ? 'B' : 'A';
    if (estado === 'habilitada' && e.pruebas[otra].estado === 'habilitada') throw new ErrorServicio('otra_prueba_habilitada');
    e.historial.push({ pruebaId: id, estadoAnterior: e.pruebas[id].estado, estadoNuevo: estado, motivo, cambiadoEn: new Date().toISOString() });
    e.pruebas[id].estado = estado;
    await this.escribir(e);
  }
  async historialEstados() {
    return (await this.leer()).historial;
  }
  async listarIntentos() {
    return (await this.leer()).intentos;
  }
  async leerIntento(intentoId: string) {
    const e = await this.leer();
    const intento = e.intentos.find((i) => i.id === intentoId);
    if (!intento) throw new ErrorServicio('acceso_denegado');
    return {
      intento,
      problemas: PROBLEMAS_DEMO[intento.pruebaId],
      respuestas: e.respuestas[intentoId] ?? [],
      referencias: REFERENCIAS_DEMO[intento.pruebaId],
    };
  }
  async calificaciones(intentoId?: string) {
    const c = (await this.leer()).calificaciones;
    return intentoId ? c.filter((x) => x.intentoId === intentoId) : c;
  }
  async calificar(c: Omit<Calificacion, 'evaluador' | 'actualizadoEn'>) {
    if (![0, 1, 2, 3].includes(c.puntaje)) throw new ErrorServicio('desconocido', 'Puntaje fuera de 0–3');
    const e = await this.leer();
    const previa = e.calificaciones.find((x) => x.intentoId === c.intentoId && x.numero === c.numero && x.dimension === c.dimension && x.evaluador === this.evaluador);
    const ahora = new Date().toISOString();
    e.historialCalif.push({
      intentoId: c.intentoId,
      numero: c.numero,
      dimension: c.dimension,
      evaluador: this.evaluador,
      puntajeAnterior: previa?.puntaje ?? null,
      puntajeNuevo: c.puntaje,
      observacion: c.observacion,
      confirmada: c.confirmada,
      cambiadoEn: ahora,
    });
    e.calificaciones = [
      ...e.calificaciones.filter((x) => x !== previa),
      { ...c, evaluador: this.evaluador, actualizadoEn: ahora },
    ];
    await this.escribir(e);
  }
  async historialCalificaciones(intentoId: string) {
    return (await this.leer()).historialCalif.filter((h) => h.intentoId === intentoId);
  }

  async listarBitacora() {
    return (await this.leer()).bitacora ?? [];
  }
  async agregarBitacora(x: Omit<EntradaBitacora, 'id' | 'creadoEn'>) {
    if (!x.descripcion.trim()) throw new ErrorServicio('desconocido', 'La descripción es obligatoria.');
    const e = await this.leer();
    e.bitacora = [...(e.bitacora ?? []), { ...x, id: `b-${Date.now()}`, creadoEn: new Date().toISOString() }];
    await this.escribir(e);
  }
}
