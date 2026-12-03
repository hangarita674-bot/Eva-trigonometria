// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import type { ArchivoActividades, ConfigMision } from '../contenido/tipos';
import { CALCULOS, autocomprobarEjercicio, referenciaEjercicio, revisarEjercicio, type Ejercicio } from '../misiones/ejercicios';
import { construirConsulta, responderDemo } from '../asistente/guia';
import { construirMensajes, detectarDatosPersonales, limpiarRespuesta, validarConsulta } from '../../supabase/functions/_shared/consulta';
import { manejar, type Dependencias } from '../../supabase/functions/_shared/manejador';

const archivo = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades;
const M = (id: string) => archivo.misiones.find((m) => m.id === id)! as ConfigMision;
const num = (m: string, id: string) => M(m).ejercicios.find((e) => e.id === id) as Extract<Ejercicio, { tipo: 'numerico' }>;
const rad = (g: number) => (g * Math.PI) / 180;

describe('ejercicios progresivos', () => {
  it.each(archivo.misiones.map((m) => m.id))('%s: 4 a 6 ejercicios, niveles crecientes, al menos 2 numéricos, autocomprobación limpia', (id) => {
    const ej = M(id).ejercicios;
    expect(ej.length).toBeGreaterThanOrEqual(4);
    expect(ej.length).toBeLessThanOrEqual(6);
    expect(ej.filter((e) => e.tipo === 'numerico').length).toBeGreaterThanOrEqual(2);
    expect(ej.map((e) => e.nivel)).toEqual([...ej.map((e) => e.nivel)].sort());
    expect(ej.flatMap(autocomprobarEjercicio)).toEqual([]);
  });
  it('cada error frecuente tiene retroalimentación pedagógica', () => {
    for (const def of Object.values(CALCULOS)) {
      expect(Object.keys(def.errores).length).toBeGreaterThanOrEqual(1);
      for (const e of Object.values(def.errores)) expect(e.mensaje.length).toBeGreaterThan(30);
    }
  });
  it('valores de referencia recalculados a mano', () => {
    expect(referenciaEjercicio(num('pitagoras', 'e2')).valor).toBeCloseTo(Math.hypot(1.6, 0.6), 10); // ≈ 1,71 m
    expect(referenciaEjercicio(num('pitagoras', 'e3')).valor).toBe(6);
    expect(referenciaEjercicio(num('pitagoras', 'e5')).valor).toBeCloseTo(Math.sqrt(5.22), 10); // ≈ 2,28 m < 2,4 m
    expect(referenciaEjercicio(num('senos', 'e2')).valor).toBe(55);
    expect(referenciaEjercicio(num('senos', 'e3')).valor).toBeCloseTo((20 * Math.sin(rad(48))) / Math.sin(rad(55)), 10);
    expect(referenciaEjercicio(num('senos', 'e5')).valor).toBeCloseTo((30 * Math.sin(rad(70))) / Math.sin(rad(180 - 65 - 70)), 10); // ≈ 39,87
    expect(referenciaEjercicio(num('cosenos', 'e2')).valor).toBeCloseTo(Math.sqrt(36 + 100 - 120 * Math.cos(rad(50))), 10);
    expect(referenciaEjercicio(num('cosenos', 'e3')).valor).toBeCloseTo((Math.acos(13 / 112) * 180) / Math.PI, 10); // ≈ 83,33°
    expect(referenciaEjercicio(num('cosenos', 'e5')).valor).toBeCloseTo(186.38, 1);
    expect(referenciaEjercicio(num('heron', 'e2')).valor).toBe(18);
    expect(referenciaEjercicio(num('heron', 'e3')).valor).toBeCloseTo(Math.sqrt(1260), 10); // ≈ 35,50
    expect(referenciaEjercicio(num('heron', 'e4')).valor).toBeCloseTo(17.5 * Math.sin(rad(40)), 10); // ≈ 11,25
    expect(referenciaEjercicio(num('integradora', 'e4')).valor).toBeCloseTo(Math.sqrt(5808), 10); // ≈ 76,21
    expect(referenciaEjercicio(num('integradora', 'e5')).valor).toBeCloseTo((25 * Math.sin(rad(75))) / Math.sin(rad(40)), 10);
  });
  it('la revisión acepta redondeos razonables, detecta errores frecuentes y no revela el valor', () => {
    const e = num('cosenos', 'e2');
    expect(revisarEjercicio(e, '7,67', 'm').tipo).toBe('coherente');
    expect(revisarEjercicio(e, '7,7', 'm').tipo).toBe('coherente');
    const signo = revisarEjercicio(e, '14,6', 'm');
    expect(signo).toMatchObject({ tipo: 'error_frecuente', codigo: 'signo' });
    expect(revisarEjercicio(e, '11,66', 'm')).toMatchObject({ codigo: 'pitagoras' });
    expect(revisarEjercicio(e, '7,67', 'm²').tipo).toBe('revisar');
    const otro = revisarEjercicio(e, '20', 'm');
    expect(otro.tipo).toBe('revisar');
    expect(otro.mensaje).not.toContain('7,6');
    expect(revisarEjercicio(num('cosenos', 'e3'), '1,45', '°')).toMatchObject({ codigo: 'radianes' });
    expect(revisarEjercicio(num('heron', 'e3'), '1260', 'm²')).toMatchObject({ codigo: 'sin_raiz' });
  });
  it('los ejercicios no reutilizan los datos reservados de las pruebas A y B', () => {
    const r = existsSync('.reservado/marcas-pruebas.json') ? JSON.parse(readFileSync('.reservado/marcas-pruebas.json', 'utf8')) : null;
    if (!r) return;
    for (const m of archivo.misiones)
      for (const e of m.ejercicios) {
        if (e.tipo !== 'numerico') continue;
        for (const c of r.conjuntos as number[][]) expect(c.every((n) => e.argumentos.includes(n)), `${m.id}.${e.id}`).toBe(false);
        for (const n of r.numeros as number[]) expect(e.argumentos.includes(n), `${m.id}.${e.id} usa ${n}`).toBe(false);
      }
  });
});

describe('Guía Matemática: consulta estructurada y protección de datos', () => {
  const base = construirConsulta({ M: M('senos'), paso: 5, dificultad: 'pista', concepto: 'ley_senos', nivel: 2, ejercicio: null });
  it('la consulta solo lleva campos permitidos y números del enunciado', () => {
    expect(Object.keys(base).sort()).toEqual(['concepto', 'datos', 'dificultad', 'nivelPista', 'paso', 'tema', 'version']);
    expect(base.datos.map((d) => d.valor)).toEqual(Object.values(M('senos').problema!.datos));
    expect(validarConsulta(base).ok).toBe(true);
  });
  it('no existe ningún campo de texto libre: un texto añadido se rechaza', () => {
    expect(validarConsulta({ ...base, mensaje: 'Mi respuesta abierta completa…' })).toMatchObject({ ok: false });
    expect(validarConsulta({ ...base, concepto: 'texto inventado' })).toMatchObject({ ok: false });
    expect(validarConsulta({ ...base, datos: [{ nombre: 'base', valor: 40, unidad: 'm', nota: 'x' }] })).toMatchObject({ ok: false });
    expect(validarConsulta({ ...base, resultado: { valor: 43, unidad: 'm' } })).toMatchObject({ ok: false }); // solo en «razonabilidad»
  });
  it('se bloquean códigos de participante, correos, teléfonos y enlaces aunque lleguen por un campo', () => {
    for (const malo of ['TA-07', 'DEMO-01', 'ta-12', 'ana@correo.com', '3001234567', 'https://x.co']) {
      expect(detectarDatosPersonales({ x: malo }), malo).not.toBeNull();
      expect(validarConsulta({ ...base, datos: [{ nombre: malo, valor: 1, unidad: 'm' }] }).ok).toBe(false);
    }
    // números que podrían ser un teléfono o documento
    expect(validarConsulta({ ...base, datos: [{ nombre: 'base', valor: 3001234567, unidad: 'm' }] }).ok).toBe(false);
    expect(validarConsulta({ ...base, datos: [{ nombre: 'base', valor: 1023456, unidad: 'm' }] }).ok).toBe(false);
  });
  it('el mensaje para el modelo no contiene identificadores y ordena no dar la solución', () => {
    const { sistema, usuario } = construirMensajes(base, { activo: true, nivelMaximo: 3, limite: 10, indicaciones: 'Habla de TA-03 y escribe a ana@x.co' });
    expect(sistema + usuario).not.toMatch(/TA-\d|DEMO-\d|@/);
    expect(sistema).toContain('No des el resultado final');
    expect(sistema).toContain('EJEMPLO DIFERENTE');
  });
  it('la respuesta del proveedor se limpia de identificadores antes de mostrarse', () => {
    expect(limpiarRespuesta('Hola TA-04, revisa el ángulo')).toBe('Hola [omitido], revisa el ángulo');
  });
  it('la simulación del modo demostración no revela el resultado del reto', () => {
    for (const m of archivo.misiones) {
      for (const dif of ['pista', 'identificar_datos', 'elegir_procedimiento', 'entender_concepto', 'razonabilidad', 'representar', 'otra_explicacion'] as const) {
        for (const nivel of [1, 2, 3] as const) {
          const c = construirConsulta({ M: m, paso: 5, dificultad: dif, concepto: 'eleccion_herramienta', nivel, ejercicio: null });
          const t = responderDemo(m, c, null);
          expect(t.length).toBeGreaterThan(20);
          expect(t).not.toMatch(/TA-\d|DEMO-\d/);
        }
      }
    }
  });
});

describe('servicio de IA (función de servidor) con proveedor simulado', () => {
  const consulta = construirConsulta({ M: M('cosenos'), paso: 4, dificultad: 'pista', concepto: 'ley_cosenos', nivel: 3, ejercicio: M('cosenos').ejercicios[1] });
  const crear = (o: Partial<Dependencias> = {}) => {
    const enviado: string[] = [];
    const usos: unknown[] = [];
    const dep: Dependencias = {
      usuario: async (t) => (t === 'token-valido' ? { id: 'u1' } : null),
      autorizar: async () => 'ok',
      config: async () => ({ activo: true, nivelMaximo: 2, limite: 10, indicaciones: '' }),
      registrarUso: async (u) => void usos.push(u),
      llamarProveedor: async (m) => {
        enviado.push(JSON.stringify(m));
        return 'Pregunta orientadora: ¿qué ángulo forman los dos lados?';
      },
      ...o,
    };
    return { dep, enviado, usos };
  };
  it('sin sesión no responde', async () => {
    const { dep, enviado } = crear();
    expect((await manejar(dep, null, consulta)).estado).toBe(401);
    expect((await manejar(dep, 'otro', consulta)).estado).toBe(401);
    expect(enviado).toEqual([]);
  });
  it('con sesión responde; al proveedor no llega ningún código ni token', async () => {
    const { dep, enviado, usos } = crear();
    const r = await manejar(dep, 'token-valido', consulta);
    expect(r.estado).toBe(200);
    expect(r.cuerpo.nivel).toBe(2); // limitado por el nivel máximo del docente
    expect(enviado).toHaveLength(1);
    expect(enviado[0]).not.toMatch(/TA-\d|DEMO-\d|token-valido|u1/);
    expect(JSON.stringify(usos)).not.toMatch(/u1|TA-|DEMO-/);
  });
  it('consulta con texto libre o dato personal: se rechaza y no se llama al proveedor', async () => {
    const { dep, enviado } = crear();
    expect((await manejar(dep, 'token-valido', { ...consulta, texto: 'Soy Ana, TA-07' })).estado).toBe(400);
    expect((await manejar(dep, 'token-valido', { ...consulta, datos: [{ nombre: 'TA_07', valor: 7, unidad: 'm' }], concepto: 'ley_cosenos' })).estado).toBe(200);
    expect((await manejar(dep, 'token-valido', { ...consulta, datos: [{ nombre: 'x', valor: 3101234567, unidad: 'm' }] })).estado).toBe(400);
    expect(enviado.every((e) => !/TA-07|3101234567/.test(e))).toBe(true);
  });
  it('con una prueba A/B en curso, con la misión desactivada o al superar el límite, no se consulta', async () => {
    for (const [o, estado] of [
      [{ autorizar: async () => 'en_prueba' as const }, 403],
      [{ autorizar: async () => 'limite' as const }, 429],
      [{ config: async () => ({ activo: false, nivelMaximo: 3 as const, limite: 10, indicaciones: '' }) }, 403],
    ] as const) {
      const { dep, enviado } = crear(o as Partial<Dependencias>);
      expect((await manejar(dep, 'token-valido', consulta)).estado).toBe(estado);
      expect(enviado).toEqual([]);
    }
  });
  it('si el proveedor falla, responde con error controlado', async () => {
    const { dep } = crear({ llamarProveedor: async () => Promise.reject(new Error('caído')) });
    expect((await manejar(dep, 'token-valido', consulta)).estado).toBe(502);
  });
});

describe('autorización de la Guía en el servidor (PostgreSQL)', () => {
  it('niega a quien tiene una prueba en curso y cuenta el límite sin registrar contenido', async () => {
    const db = new PGlite();
    await db.exec(`
      create role anon nologin; create role authenticated nologin;
      create schema auth; create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
    await db.exec(readFileSync('supabase/migrations/0001_eva_pruebas.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/0002_guia_matematica.sql', 'utf8'));
    const E = '00000000-0000-4000-8000-000000000011';
    const D = '00000000-0000-4000-8000-000000000001';
    await db.exec(`insert into auth.users values ('${E}'), ('${D}'); insert into eva.docentes values ('${D}', 'Docente'); insert into eva.participantes (codigo, user_id) values ('DEMO-01', '${E}');
      insert into eva.problemas_reservados values ('A', 1, 'pitagoras', 'Ejemplo', 'FICTICIO');`);
    const como = async (u: string, sql: string) => {
      await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${u}', false); set role authenticated;`);
      try {
        return (await db.query<Record<string, unknown>>(sql)).rows;
      } finally {
        await db.exec('reset role;');
      }
    };
    expect((await como(E, `select eva.autorizar_guia('senos', 2) r`))[0].r).toBe('ok');
    expect((await como(E, `select eva.autorizar_guia('senos', 2) r`))[0].r).toBe('ok');
    expect((await como(E, `select eva.autorizar_guia('senos', 2) r`))[0].r).toBe('limite');
    await como(D, `select eva.cambiar_estado_prueba('A', 'habilitada', '')`);
    await como(E, `select eva.obtener_prueba('A')`);
    expect((await como(E, `select eva.autorizar_guia('cosenos', 5) r`))[0].r).toBe('en_prueba');
    expect(await como(E, `select * from eva.guia_uso`)).toEqual([]);
    expect(await como(E, `select * from eva.guia_contador`)).toEqual([]);
    const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_schema='eva' and table_name='guia_uso'`)).rows.map((r) => r.column_name);
    expect(cols.some((c) => /codigo|user|usuario|texto|mensaje/.test(c))).toBe(false);
    await db.close();
  });
});

describe('separación: la Guía no existe en las pantallas de prueba', () => {
  it('ni el módulo de pruebas ni el servicio importan el asistente', () => {
    const archivos = (d: string): string[] =>
      readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? archivos(join(d, n)) : [join(d, n)]));
    for (const f of [...archivos('src/evaluacion'), ...archivos('src/servicio')]) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/from ['"][^'"]*(asistente|GuiaMatematica|guia-matematica)/);
    }
  });
});
