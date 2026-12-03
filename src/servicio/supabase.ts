/**
 * Servicio de pruebas sobre Supabase (modo real).
 * Solo usa la URL del proyecto y la clave «anon» (pública por diseño en
 * Supabase): la seguridad la imponen las reglas de fila y las funciones de
 * las migraciones SQL de Supabase. Nunca se usa la clave
 * «service_role» en el navegador.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  CAMPOS_PROBLEMA,
  ErrorServicio,
  type Calificacion,
  type CambioCalificacion,
  type CambioEstado,
  type EntradaBitacora,
  type EstadoPrueba,
  type IdPrueba,
  type InfoPrueba,
  type IntentoDocente,
  type PruebaAbierta,
  type RespuestaProblema,
  type ServicioPruebas,
} from './tipos';

/** Traduce los errores de PostgreSQL/PostgREST a códigos de la interfaz. */
export function traducirError(e: { message?: string; code?: string } | null): ErrorServicio {
  const m = e?.message ?? '';
  for (const c of ['acceso_denegado', 'prueba_no_habilitada', 'intento_cerrado', 'conflicto_version', 'otra_prueba_habilitada', 'instrumento_incompleto'] as const) {
    if (m.includes(c)) return new ErrorServicio(c);
  }
  if (/Failed to fetch|NetworkError|network/i.test(m)) return new ErrorServicio('sin_conexion');
  if (e?.code === '42501' || /permission denied|row-level security|JWT/i.test(m)) return new ErrorServicio('acceso_denegado');
  return new ErrorServicio('desconocido', m);
}

type Fila = Record<string, any>;

export class ServicioPruebasSupabase implements ServicioPruebas {
  readonly tipo = 'supabase' as const;
  private sb: SupabaseClient;
  constructor(sb: SupabaseClient) {
    this.sb = sb;
  }

  private get eva() {
    return this.sb.schema('eva');
  }
  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.eva.rpc(fn, args);
    if (error) throw traducirError(error);
    return data as T;
  }
  private async select<T = Fila>(tabla: string, consulta: (q: any) => any = (q) => q): Promise<T[]> {
    const { data, error } = await consulta(this.eva.from(tabla).select('*'));
    if (error) throw traducirError(error);
    return (data ?? []) as T[];
  }

  async listarPruebas(): Promise<InfoPrueba[]> {
    return (await this.select('pruebas', (q) => q.order('id'))).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      estado: p.estado,
      duracionMin: p.duracion_min,
      instrucciones: p.instrucciones,
    }));
  }

  async abrirPrueba(id: IdPrueba, dispositivo: string): Promise<PruebaAbierta> {
    const d = await this.rpc<Fila>('obtener_prueba', { p_prueba: id, p_dispositivo: dispositivo });
    return {
      intentoId: d.intento.id,
      iniciadoEn: d.intento.iniciado_en,
      segundosActivos: d.intento.segundos_activos,
      prueba: { id: d.prueba.id, nombre: d.prueba.nombre, duracionMin: d.prueba.duracion_min, instrucciones: d.prueba.instrucciones },
      problemas: d.problemas ?? [],
      respuestas: (d.respuestas ?? []).map((r: Fila) => aRespuesta(r)),
      ficticia: false,
    };
  }

  guardarRespuesta(intentoId: string, r: RespuestaProblema, segundos: number) {
    return this.rpc<number>('guardar_respuesta', {
      p_intento: intentoId,
      p_numero: r.numero,
      p_campos: r.campos,
      p_croquis: r.croquis,
      p_version: r.version,
      p_segundos: Math.round(segundos),
    });
  }

  async entregar(intentoId: string, segundos: number) {
    await this.rpc('entregar_prueba', { p_intento: intentoId, p_segundos: Math.round(segundos) });
  }

  async cambiarEstado(id: IdPrueba, estado: EstadoPrueba, motivo: string) {
    await this.rpc('cambiar_estado_prueba', { p_prueba: id, p_estado: estado, p_motivo: motivo });
  }

  async historialEstados(): Promise<CambioEstado[]> {
    return (await this.select('pruebas_historial', (q) => q.order('id'))).map((h) => ({
      pruebaId: h.prueba_id,
      estadoAnterior: h.estado_anterior,
      estadoNuevo: h.estado_nuevo,
      motivo: h.motivo,
      cambiadoEn: h.cambiado_en,
    }));
  }

  async listarIntentos(): Promise<IntentoDocente[]> {
    return (await this.select('intentos', (q) => q.order('iniciado_en'))).map(aIntento);
  }

  async leerIntento(intentoId: string) {
    const [i] = await this.select('intentos', (q) => q.eq('id', intentoId));
    if (!i) throw new ErrorServicio('acceso_denegado');
    const intento = aIntento(i);
    const problemas = await this.select('problemas_reservados', (q) => q.eq('prueba_id', intento.pruebaId).order('numero'));
    const respuestas = await this.select('respuestas_prueba', (q) => q.eq('intento_id', intentoId).order('numero'));
    const sol = await this.select('solucionarios', (q) => q.eq('prueba_id', intento.pruebaId));
    return {
      intento,
      problemas: problemas.map((p) => ({ numero: p.numero, titulo: p.titulo, enunciado: p.enunciado })),
      respuestas: respuestas.map((r) => aRespuesta(r)),
      referencias: Object.fromEntries(sol.map((s) => [s.numero, s.referencia])),
    };
  }

  async calificaciones(intentoId?: string): Promise<Calificacion[]> {
    return (await this.select('calificaciones', (q) => (intentoId ? q.eq('intento_id', intentoId) : q))).map((c) => ({
      intentoId: c.intento_id,
      numero: c.numero,
      dimension: c.dimension,
      puntaje: c.puntaje,
      observacion: c.observacion,
      evaluador: c.evaluador,
      confirmada: c.confirmada,
      actualizadoEn: c.actualizado_en,
    }));
  }

  async calificar(c: Omit<Calificacion, 'evaluador' | 'actualizadoEn'>) {
    const { data: u } = await this.sb.auth.getUser();
    if (!u.user) throw new ErrorServicio('acceso_denegado');
    const { error } = await this.eva.from('calificaciones').upsert(
      {
        intento_id: c.intentoId,
        numero: c.numero,
        dimension: c.dimension,
        puntaje: c.puntaje,
        observacion: c.observacion,
        confirmada: c.confirmada,
        evaluador: u.user.id,
        actualizado_en: new Date().toISOString(),
      },
      { onConflict: 'intento_id,numero,dimension,evaluador' },
    );
    if (error) throw traducirError(error);
  }

  async listarBitacora(): Promise<EntradaBitacora[]> {
    return (await this.select('bitacora', (q) => q.order('id'))).map((b) => ({
      id: String(b.id),
      ciclo: b.ciclo,
      tipo: b.tipo,
      mision: b.mision ?? '',
      descripcion: b.descripcion,
      evidencia: b.evidencia,
      justificacion: b.justificacion,
      versionAnterior: b.version_anterior,
      versionNueva: b.version_nueva,
      creadoEn: b.creado_en,
    }));
  }

  async agregarBitacora(e: Omit<EntradaBitacora, 'id' | 'creadoEn'>) {
    const { error } = await this.eva.from('bitacora').insert({
      ciclo: e.ciclo,
      tipo: e.tipo,
      mision: e.mision || null,
      descripcion: e.descripcion,
      evidencia: e.evidencia,
      justificacion: e.justificacion,
      version_anterior: e.versionAnterior,
      version_nueva: e.versionNueva,
    });
    if (error) throw traducirError(error);
  }

  async historialCalificaciones(intentoId: string): Promise<CambioCalificacion[]> {
    return (await this.select('calificaciones_historial', (q) => q.eq('intento_id', intentoId).order('id'))).map((h) => ({
      intentoId: h.intento_id,
      numero: h.numero,
      dimension: h.dimension,
      evaluador: h.evaluador,
      puntajeAnterior: h.puntaje_anterior,
      puntajeNuevo: h.puntaje_nuevo,
      observacion: h.observacion,
      confirmada: h.confirmada,
      cambiadoEn: h.cambiado_en,
    }));
  }
}

// Los registros anteriores a la validación SQL pueden venir de clientes antiguos.
function aRespuesta(r: Fila): RespuestaProblema {
  return {
    numero: r.numero,
    campos: Object.fromEntries(CAMPOS_PROBLEMA.flatMap(({ id }) => {
      const valor = r.campos?.[id];
      return typeof valor === 'string' ? [[id, valor]] : [];
    })),
    croquis: typeof r.croquis === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(r.croquis) ? r.croquis : null,
    version: r.version,
  };
}

function aIntento(i: Fila): IntentoDocente {
  return {
    id: i.id,
    pruebaId: i.prueba_id,
    codigo: i.codigo,
    iniciadoEn: i.iniciado_en,
    entregadoEn: i.entregado_en,
    estado: i.estado,
    segundosActivos: i.segundos_activos,
    dispositivo: i.dispositivo,
  };
}
