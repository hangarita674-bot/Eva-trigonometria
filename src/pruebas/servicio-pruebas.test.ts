// @vitest-environment node
/**
 * Pruebas del servicio protegido (supabase/migrations) sobre PostgreSQL real
 * (PGlite, Postgres 17 compilado a WebAssembly) con datos ficticios.
 * Simula los roles de Supabase: «authenticated» y el usuario de auth.uid().
 */
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const DOCENTE = '00000000-0000-4000-8000-000000000001';
const DOCENTE2 = '00000000-0000-4000-8000-000000000002';
const EST1 = '00000000-0000-4000-8000-000000000011';
const EST2 = '00000000-0000-4000-8000-000000000012';
const AJENO = '00000000-0000-4000-8000-000000000099'; // autenticado, sin rol

let db: PGlite;

/** Ejecuta como un usuario autenticado de Supabase (sin privilegios de administrador). */
async function como<T = Record<string, unknown>>(usuario: string, sql: string, params: unknown[] = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${usuario}', false); set role authenticated;`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec('reset role;');
  }
}
async function falla(usuario: string, sql: string, params: unknown[] = []): Promise<string> {
  try {
    await como(usuario, sql, params);
    return 'no falló';
  } catch (e) {
    return String((e as Error).message);
  }
}

beforeAll(async () => {
  db = new PGlite();
  // Entorno mínimo equivalente al de Supabase
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
  `);
  for (const archivo of readdirSync('supabase/migrations').filter((x) => x.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(`supabase/migrations/${archivo}`, 'utf8'));
  }
  // Datos ficticios (los enunciados aquí NO son los instrumentos)
  await db.exec(`
    insert into auth.users values ('${DOCENTE}'), ('${DOCENTE2}'), ('${EST1}'), ('${EST2}'), ('${AJENO}');
    insert into eva.docentes values ('${DOCENTE}', 'Docente ficticio'), ('${DOCENTE2}', 'Segundo evaluador ficticio');
    insert into eva.participantes (codigo, user_id) values ('DEMO-01', '${EST1}'), ('DEMO-02', '${EST2}');
    insert into eva.problemas_reservados values
      ('A', 1, 'pitagoras', 'Ejemplo ficticio 1', 'ENUNCIADO-FICTICIO-A1'), ('A', 2, 'senos', 'Ejemplo 2', 'ENUNCIADO-FICTICIO-A2'),
      ('A', 3, 'cosenos', 'Ejemplo 3', 'ENUNCIADO-FICTICIO-A3'), ('A', 4, 'heron', 'Ejemplo 4', 'ENUNCIADO-FICTICIO-A4'),
      ('B', 1, 'pitagoras', 'Ejemplo B1', 'ENUNCIADO-FICTICIO-B1');
    insert into eva.solucionarios values ('A', 1, 'SOLUCION-FICTICIA-A1', 'ancla ficticia');
  `);
});
afterAll(async () => db?.close());

describe('acceso a los enunciados', () => {
  it('nadie que no sea docente puede leer enunciados ni solucionarios con SELECT directo', async () => {
    for (const u of [EST1, AJENO]) {
      expect(await como(u, 'select * from eva.problemas_reservados')).toEqual([]);
      expect(await como(u, 'select * from eva.solucionarios')).toEqual([]);
    }
  });
  it('una prueba cerrada no se entrega a ningún participante', async () => {
    expect(await falla(EST1, `select eva.obtener_prueba('A')`)).toContain('prueba_no_habilitada');
  });
  it('un participante no puede habilitar una prueba', async () => {
    expect(await falla(EST1, `select eva.cambiar_estado_prueba('A', 'habilitada')`)).toContain('acceso_denegado');
    expect(await falla(EST1, `update eva.pruebas set estado = 'habilitada' where id = 'A'`)).toMatch(/permission denied/);
    expect(await falla(DOCENTE, `update eva.pruebas set estado = 'habilitada' where id = 'A'`)).toMatch(/permission denied/);
    expect(await falla(DOCENTE, `select eva.cambiar_estado_prueba('B', 'habilitada')`)).toContain('instrumento_incompleto');
  });
  it('el docente habilita A; no se pueden habilitar A y B a la vez; queda en el historial', async () => {
    await como(DOCENTE, `select eva.cambiar_estado_prueba('A', 'habilitada', 'Sesión 1 de prueba ficticia')`);
    expect(await falla(DOCENTE, `select eva.cambiar_estado_prueba('B', 'habilitada')`)).toContain('otra_prueba_habilitada');
    const h = await como<{ estado_nuevo: string; motivo: string }>(DOCENTE, `select estado_nuevo, motivo from eva.pruebas_historial`);
    expect(h).toEqual([{ estado_nuevo: 'habilitada', motivo: 'Sesión 1 de prueba ficticia' }]);
  });
  it('un usuario autenticado sin código de participante no recibe la prueba', async () => {
    expect(await falla(AJENO, `select eva.obtener_prueba('A')`)).toContain('acceso_denegado');
  });
  it('el participante recibe los enunciados de la prueba habilitada, sin solucionario', async () => {
    const [{ obtener_prueba: p }] = await como<{ obtener_prueba: any }>(EST1, `select eva.obtener_prueba('A', 'Chrome de prueba')`);
    expect(p.problemas).toHaveLength(4);
    expect(JSON.stringify(p)).toContain('ENUNCIADO-FICTICIO-A1');
    expect(JSON.stringify(p)).not.toContain('SOLUCION-FICTICIA');
    expect(JSON.stringify(p)).not.toContain('ENUNCIADO-FICTICIO-B1');
  });
  it('la prueba B (cerrada) no se entrega aunque A esté habilitada', async () => {
    expect(await falla(EST1, `select eva.obtener_prueba('B')`)).toContain('prueba_no_habilitada');
  });
});

describe('respuestas y entrega', () => {
  let intento1 = '';
  let intento2 = '';
  beforeAll(async () => {
    intento1 = (await como<{ id: string }>(EST1, `select id from eva.intentos`))[0].id;
    const [{ obtener_prueba: p }] = await como<{ obtener_prueba: any }>(EST2, `select eva.obtener_prueba('A')`);
    intento2 = p.intento.id;
  });
  it('cada participante ve solo su intento', async () => {
    expect((await como(EST1, `select id from eva.intentos`)).length).toBe(1);
    expect((await como(EST2, `select id from eva.intentos`)).map((r: any) => r.id)).toEqual([intento2]);
  });
  it('guarda con control de versión y rechaza una versión vieja (otra pestaña)', async () => {
    const campos = JSON.stringify({ datos: 'Datos ficticios', resultado: '15 m' });
    const [{ guardar_respuesta: v1 }] = await como<any>(EST1, `select eva.guardar_respuesta($1, 1::smallint, $2::jsonb, null, 0, 120)`, [intento1, campos]);
    expect(v1).toBe(1);
    const [{ guardar_respuesta: v2 }] = await como<any>(EST1, `select eva.guardar_respuesta($1, 1::smallint, $2::jsonb, null, 1, 180)`, [intento1, campos]);
    expect(v2).toBe(2);
    expect(await falla(EST1, `select eva.guardar_respuesta($1, 1::smallint, '{}'::jsonb, null, 1, 200)`, [intento1])).toContain('conflicto_version');
  });
  it('rechaza campos no textuales y campos fuera de la rúbrica de respuesta', async () => {
    for (const invalido of [{ resultado: { un: 'objeto' } }, { extra: 'texto' }]) {
      const sql = `select eva.guardar_respuesta($1, 2::smallint, $2::jsonb, null, 0, 10)`;
      expect(await falla(EST1, sql, [intento1, JSON.stringify(invalido)])).toContain('respuestas_prueba_campos_texto');
    }
  });
  it('un participante no puede escribir ni leer las respuestas de otro', async () => {
    expect(await falla(EST2, `select eva.guardar_respuesta($1, 1::smallint, '{}'::jsonb, null, 2, 10)`, [intento1])).toContain('acceso_denegado');
    expect(await como(EST2, `select * from eva.respuestas_prueba where intento_id = $1`, [intento1])).toEqual([]);
    const directo = await falla(EST2, `insert into eva.respuestas_prueba (intento_id, numero) values ($1, 2)`, [intento1]);
    expect(directo).toMatch(/permission denied|row-level security/);
  });
  it('al reabrir la prueba recupera lo guardado', async () => {
    const [{ obtener_prueba: p }] = await como<any>(EST1, `select eva.obtener_prueba('A')`);
    expect(p.respuestas[0].campos.resultado).toBe('15 m');
    expect(p.intento.segundos_activos).toBe(180);
  });
  it('después de entregar no se puede modificar ni volver a abrir', async () => {
    await como(EST1, `select eva.entregar_prueba($1, 2400)`, [intento1]);
    expect(await falla(EST1, `select eva.guardar_respuesta($1, 1::smallint, '{}'::jsonb, null, 2, 10)`, [intento1])).toContain('intento_cerrado');
    expect(await falla(EST1, `select eva.obtener_prueba('A')`)).toContain('intento_cerrado');
  });
  it('al cerrar la prueba, quien no entregó ya no puede escribir', async () => {
    await como(DOCENTE, `select eva.cambiar_estado_prueba('A', 'cerrada', 'Fin de la sesión')`);
    expect(await falla(EST2, `select eva.guardar_respuesta($1, 2::smallint, '{}'::jsonb, null, 0, 10)`, [intento2])).toContain('prueba_no_habilitada');
    expect(await falla(EST2, `select eva.entregar_prueba($1, 10)`, [intento2])).toContain('prueba_no_habilitada');
    await como(EST1, `select eva.entregar_prueba($1, 2400)`, [intento1]);
  });
});

describe('calificación manual', () => {
  it('solo docentes califican, cada uno con su identificador, y queda historial', async () => {
    const [{ id }] = await como<{ id: string }>(DOCENTE, `select id from eva.intentos where codigo = 'DEMO-01'`);
    expect(await falla(EST1, `insert into eva.calificaciones (intento_id, numero, dimension, puntaje, evaluador) values ($1, 1, 'calculo', 3, $2)`, [id, EST1])).toMatch(/permission denied|row-level security/);
    expect(await falla(DOCENTE, `insert into eva.calificaciones (intento_id, numero, dimension, puntaje, evaluador) values ($1, 1, 'calculo', 3, $2)`, [id, DOCENTE2])).toMatch(/row-level security/);
    await como(DOCENTE, `insert into eva.calificaciones (intento_id, numero, dimension, puntaje, evaluador) values ($1, 1, 'calculo', 2, $2)`, [id, DOCENTE]);
    await como(DOCENTE, `update eva.calificaciones set puntaje = 3, observacion = 'Verifica con otro camino', confirmada = true where intento_id = $1`, [id]);
    await como(DOCENTE2, `insert into eva.calificaciones (intento_id, numero, dimension, puntaje, evaluador) values ($1, 1, 'calculo', 2, $2)`, [id, DOCENTE2]);
    // un docente no modifica la calificación del otro evaluador
    expect(await como(DOCENTE, `update eva.calificaciones set puntaje = 0 where evaluador = $1 returning puntaje`, [DOCENTE2])).toEqual([]);
    const h = await como<any>(DOCENTE, `select puntaje_anterior, puntaje_nuevo from eva.calificaciones_historial where evaluador = $1 order by id`, [DOCENTE]);
    expect(h).toEqual([{ puntaje_anterior: null, puntaje_nuevo: 2 }, { puntaje_anterior: 2, puntaje_nuevo: 3 }]);
    expect(await falla(DOCENTE, `insert into eva.calificaciones (intento_id, numero, dimension, puntaje, evaluador) values ($1, 2, 'calculo', 4, $2)`, [id, DOCENTE])).toMatch(/check/);
  });
  it('los participantes no ven calificaciones ni el historial', async () => {
    expect(await como(EST1, `select * from eva.calificaciones`)).toEqual([]);
    expect(await como(EST1, `select * from eva.calificaciones_historial`)).toEqual([]);
  });
  it('el código anónimo no da acceso: sin usuario autenticado no hay datos', async () => {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;`);
    const r = await db.query('select * from eva.intentos').then(() => 'sin error', (e) => String(e.message));
    await db.exec('reset role;');
    expect(r).toMatch(/permission denied/);
  });
});

describe('sincronización formativa', () => {
  const datos = JSON.stringify({
    estudiante: { alg: 'AES-GCM', iv: 'ficticio', datos: 'opaco' },
    investigador: { formato: 'EVA-sobre-v1', idClave: 'ficticia', datos: 'opaco' },
  });
  const guardar = `select eva.guardar_evidencia($1, $2, '0.5.0', 'pistas_y_guia_programada', $3) revision`;
  const envio1 = '00000000-0000-4000-8000-000000000101';
  const envio2 = '00000000-0000-4000-8000-000000000102';

  it('aísla cada cuenta, confirma reintentos y rechaza conflictos', async () => {
    expect(await falla(AJENO, guardar, [0, envio1, datos])).toContain('acceso_denegado');
    expect(await falla(DOCENTE, guardar, [0, envio1, datos])).toContain('acceso_denegado');
    expect(await falla(EST1, guardar, [0, envio1, '{"respuesta":"en claro"}'])).toContain('evidencia_invalida');
    expect(await como(EST1, guardar, [0, envio1, datos])).toEqual([{ revision: 1 }]);
    expect(await como(EST1, guardar, [0, envio1, datos])).toEqual([{ revision: 1 }]);
    expect(await falla(EST1, guardar, [0, envio2, datos])).toContain('conflicto_evidencia');
    expect(await como(EST1, guardar, [1, envio2, datos])).toEqual([{ revision: 2 }]);
    expect(await como(EST2, `select codigo from eva.evidencias_formativas`)).toEqual([]);
    expect(await como(EST2, `select cifrado from eva.evidencias_formativas where codigo = 'DEMO-01'`)).toEqual([]);
    expect(await falla(EST2, `update eva.evidencias_formativas set revision=7 where codigo='DEMO-01'`)).toMatch(/permission denied/);
    expect(await falla(EST2, `delete from eva.evidencias_formativas where codigo='DEMO-01'`)).toMatch(/permission denied/);
    expect(await falla(EST1, guardar, [2, envio1, JSON.stringify({ ...JSON.parse(datos), texto: 'en claro' })])).toContain('evidencias_sesion_sobres');
    expect(await como(EST1, `select codigo, revision from eva.evidencias_formativas`)).toEqual([{ codigo: 'DEMO-01', revision: 2 }]);
    expect(await como(DOCENTE, `select codigo, revision from eva.evidencias_formativas`)).toEqual([{ codigo: 'DEMO-01', revision: 2 }]);
    expect(await falla(EST1, `update eva.evidencias_formativas set revision = 99`)).toMatch(/permission denied/);
  });

  it('el docente puede desactivar una cuenta y esta deja de ver la copia', async () => {
    expect(await falla(DOCENTE, `update eva.participantes set user_id = null where codigo = 'DEMO-01'`)).toMatch(/permission denied/);
    await como(DOCENTE, `update eva.participantes set activo = false where codigo = 'DEMO-01'`);
    expect(await como(EST1, 'select eva.codigo_actual() codigo')).toEqual([{ codigo: null }]);
    expect(await como(EST1, 'select codigo from eva.evidencias_formativas')).toEqual([]);
    await como(DOCENTE, `update eva.participantes set activo = true where codigo = 'DEMO-01'`);
  });
});

describe('Guía programada', () => {
  it('aplica el nivel, límite, configuración docente y bloqueo durante una prueba', async () => {
    const configurar = `select eva.configurar_guia('[{"tema":"senos","activo":true,"nivel_maximo":2,"limite":1,"indicaciones":""}]')`;
    expect(await falla(EST2, configurar)).toContain('acceso_denegado');
    expect(await como(EST2, "select eva.usar_guia('senos', 1) r")).toEqual([{ r: 'desactivada' }]);
    await como(DOCENTE, configurar);
    await como(DOCENTE, "select eva.cambiar_estado_prueba('A', 'habilitada')");
    expect(await como(EST2, "select eva.usar_guia('senos', 1) r")).toEqual([{ r: 'en_prueba' }]);
    await como(DOCENTE, "select eva.cambiar_estado_prueba('A', 'cerrada')");
    expect(await como(EST2, "select eva.usar_guia('senos', 3) r")).toEqual([{ r: 'nivel' }]);
    expect(await como(EST2, "select eva.usar_guia('senos', 2) r")).toEqual([{ r: 'ok' }]);
    expect(await como(EST2, "select eva.autorizar_guia('senos', 99) r")).toEqual([{ r: 'limite' }]);
  });
});

describe('postest y bitácora', () => {
  it('con B habilitada no entrega A ni sus soluciones y conserva ambas cerradas al final', async () => {
    await db.exec(`insert into eva.problemas_reservados
      select 'B', numero, contenido, 'Ejemplo B', 'Enunciado ficticio B'
      from eva.problemas_reservados where prueba_id='A' and numero<>1`);
    await como(DOCENTE, "select eva.cambiar_estado_prueba('B','habilitada')");
    try {
      const [r] = await como<{ prueba: { problemas: unknown[] } }>(EST2, "select eva.obtener_prueba('B') prueba");
      expect(r.prueba.problemas).toHaveLength(4);
      expect(JSON.stringify(r)).not.toMatch(/ENUNCIADO-FICTICIO-A|SOLUCION-FICTICIA/);
      expect(await falla(EST2, "select eva.obtener_prueba('A')")).toContain('prueba_no_habilitada');
      expect(await como(EST2, "select referencia from eva.solucionarios where prueba_id='B'")).toEqual([]);
    } finally {
      await como(DOCENTE, "select eva.cambiar_estado_prueba('B','cerrada')");
    }
    expect(await como(DOCENTE, "select estado from eva.pruebas order by id")).toEqual([{ estado: 'cerrada' }, { estado: 'cerrada' }]);
  });

  it('la bitácora conserva el autor autenticado y las entradas previas', async () => {
    expect(await falla(EST1, "insert into eva.bitacora(ciclo,tipo,descripcion) values ('antes','ajuste','sin acceso')")).toMatch(/row-level security/);
    expect(await falla(DOCENTE, "insert into eva.bitacora(ciclo,tipo,descripcion,autor) values ('antes','ajuste','sin acceso',$1)", [DOCENTE2])).toMatch(/permission denied/);
    const filas = await como(DOCENTE, "insert into eva.bitacora(ciclo,tipo,descripcion) values ('antes','ajuste','Ensayo ficticio') returning autor");
    expect(filas).toEqual([{ autor: DOCENTE }]);
    expect(await falla(DOCENTE, "update eva.bitacora set descripcion='alterada'")).toMatch(/permission denied/);
  });
});
