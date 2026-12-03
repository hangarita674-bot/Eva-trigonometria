/**
 * Lógica del servicio Guía Matemática, separada de Deno para poder probarla.
 * La función de servidor (guia-matematica/index.ts) solo conecta estas
 * dependencias con Supabase y con el proveedor de IA.
 */
import { construirMensajes, limpiarRespuesta, validarConsulta, type ConfigGuia, type Tema } from './consulta.ts';

export interface Dependencias {
  /** Verifica el token de sesión. Devuelve el usuario o null. */
  usuario(token: string): Promise<{ id: string } | null>;
  /**
   * Comprueba con el token del propio usuario (reglas de fila) que es un
   * participante activo, que NO tiene una prueba A/B en curso y que no superó
   * el límite. Incrementa el contador. Devuelve el motivo si no puede.
   */
  autorizar(token: string, tema: Tema, limite: number): Promise<'ok' | 'no_participante' | 'en_prueba' | 'limite'>;
  config(tema: Tema): Promise<ConfigGuia | null>;
  /** Registro agregado, SIN identificador de usuario ni contenido. */
  registrarUso(u: { tema: Tema; dificultad: string; nivel: number; resultado: string; ms: number }): Promise<void>;
  llamarProveedor(m: { sistema: string; usuario: string }): Promise<string>;
}

export interface Respuesta {
  estado: number;
  cuerpo: { texto?: string; error?: string; nivel?: number; modelo?: 'ia' };
}

export async function manejar(dep: Dependencias, token: string | null, cuerpo: unknown): Promise<Respuesta> {
  const inicio = Date.now();
  if (!token) return { estado: 401, cuerpo: { error: 'sin_sesion' } };
  const u = await dep.usuario(token);
  if (!u) return { estado: 401, cuerpo: { error: 'sin_sesion' } };

  const v = validarConsulta(cuerpo);
  if (!v.ok) return { estado: 400, cuerpo: { error: `consulta_rechazada: ${v.motivo}` } };
  const c = v.consulta;

  const cfg = await dep.config(c.tema);
  if (!cfg || !cfg.activo) return { estado: 403, cuerpo: { error: 'guia_desactivada' } };

  const permiso = await dep.autorizar(token, c.tema, cfg.limite);
  if (permiso !== 'ok') {
    await dep.registrarUso({ tema: c.tema, dificultad: c.dificultad, nivel: c.nivelPista, resultado: permiso, ms: Date.now() - inicio });
    return { estado: permiso === 'limite' ? 429 : 403, cuerpo: { error: permiso } };
  }

  const nivel = Math.min(c.nivelPista, cfg.nivelMaximo) as 1 | 2 | 3;
  try {
    const texto = limpiarRespuesta(await dep.llamarProveedor(construirMensajes({ ...c, nivelPista: nivel }, cfg)));
    await dep.registrarUso({ tema: c.tema, dificultad: c.dificultad, nivel, resultado: 'ok', ms: Date.now() - inicio });
    return { estado: 200, cuerpo: { texto, nivel, modelo: 'ia' } };
  } catch {
    await dep.registrarUso({ tema: c.tema, dificultad: c.dificultad, nivel, resultado: 'error_proveedor', ms: Date.now() - inicio });
    return { estado: 502, cuerpo: { error: 'proveedor_no_disponible' } };
  }
}
