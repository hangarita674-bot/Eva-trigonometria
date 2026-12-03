import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { preview } from 'vite';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { generarParDeClaves, huellaClave, protegerClavePrivada } from '../src/seguridad/cripto';
import { irASeccion } from './ayudas';

const API = 'https://eva-prueba.invalid';
const ESTUDIANTE = '00000000-0000-4000-8000-000000000011';
const DOCENTE = '00000000-0000-4000-8000-000000000001';
const INTENTO = '00000000-0000-4000-8000-000000000101';
const CREDENCIAL = 'credencial-ficticia-eva-05';
const FRASE = 'frase-ficticia-de-ensayo';
let servidor: Server;
let dir = '';
let url = '';
let archivoDocente: Awaited<ReturnType<typeof protegerClavePrivada>>;

function token(id: string) {
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  return [b64({ alg: 'HS256' }), b64({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 }), 'cHJ1ZWJh'].join('.');
}

test.beforeAll(async () => {
  const claves = await generarParDeClaves();
  archivoDocente = await protegerClavePrivada(claves.privada, await huellaClave(claves.publica), FRASE, false);
  dir = mkdtempSync(join(tmpdir(), 'eva-05-'));
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', join(dir, 'dist')], {
    stdio: 'pipe',
    env: { ...process.env, VITE_EVA_MODO: 'real', VITE_SUPABASE_URL: API,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_ensayo', VITE_EVA_CLAVE_PUBLICA: JSON.stringify(claves.publica) },
  });
  const app = await preview({ logLevel: 'error', build: { outDir: join(dir, 'dist') }, preview: { port: 0, host: '127.0.0.1' } });
  servidor = app.httpServer;
  const direccion = servidor.address() as { port: number };
  url = `http://127.0.0.1:${direccion.port}/`;
});

test.afterAll(async () => {
  if (servidor) await new Promise<void>((r) => servidor.close(() => r()));
  if (dir) rmSync(dir, { recursive: true, force: true });
});

test('modo real: acceso por rol, evidencia cifrada sin conexión, recuperación y panel docente', async ({ browser }) => {
  let claveEstudiante = CREDENCIAL;
  let cierresSesion = 0;
  let copia: { codigo: string; revision: number; envio: string; cifrado: unknown } | undefined;
  let respuesta: { numero: number; campos: Record<string, string>; croquis: null; version: number } | undefined;
  let entregado = false;
  let liberarEnvio: (() => void) | undefined;
  const pruebas = [
    { id: 'A', nombre: 'Prueba inicial de ensayo', estado: 'habilitada', duracion_min: 60, instrucciones: '' },
    { id: 'B', nombre: 'Prueba final de ensayo', estado: 'cerrada', duracion_min: 60, instrucciones: '' },
  ];
  const fixture = async (contexto: BrowserContext) => contexto.route(`${API}/**`, async (ruta) => {
    const req = ruta.request();
    const path = new URL(req.url()).pathname;
    const cabeceras = {
      'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,PATCH,OPTIONS',
    };
    const json = (v: unknown, status = 200) => ruta.fulfill({ status, json: v, headers: cabeceras });
    if (path === '/auth/v1/logout') cierresSesion++;
    if (req.method() === 'OPTIONS' || path === '/auth/v1/logout') return ruta.fulfill({ status: 204, headers: cabeceras });
    if (path === '/auth/v1/token') {
      const { email, password } = req.postDataJSON();
      const id = email === 'ensayo@example.invalid' ? DOCENTE : email === 'ev-01@participantes.eva' ? ESTUDIANTE : null;
      if (!id || password !== (id === ESTUDIANTE ? claveEstudiante : CREDENCIAL)) return json({ code: 'invalid_credentials', msg: 'Ensayo inválido' }, 400);
      return json({
        access_token: token(id), refresh_token: 'refresh-ensayo', expires_in: 3600, token_type: 'bearer',
        user: { id, aud: 'authenticated', email, user_metadata: {}, app_metadata: {} },
      });
    }
    const jwt = req.headers().authorization?.split('.')[1];
    const usuario = jwt ? JSON.parse(Buffer.from(jwt, 'base64url').toString()).sub : undefined;
    const docente = usuario === DOCENTE;
    if (path.endsWith('/es_docente')) return json(docente);
    if (path.endsWith('/codigo_actual')) return json(docente ? null : 'EV-01');
    if (path.endsWith('/participantes')) return json(docente ? [{ codigo: 'EV-01', activo: true, user_id: ESTUDIANTE }] : []);
    if (path.endsWith('/evidencias_formativas')) return json(copia ? [copia] : []);
    if (path.endsWith('/guardar_evidencia')) {
      const v = req.postDataJSON();
      if ((copia?.revision ?? 0) !== v.p_revision) return json({ code: '40001', message: 'conflicto_evidencia' }, 409);
      copia = { codigo: 'EV-01', revision: v.p_revision + 1, envio: v.p_envio, cifrado: v.p_cifrado };
      return json(copia.revision);
    }
    if (path.endsWith('/pruebas')) return json(pruebas);
    if (path.endsWith('/obtener_prueba')) return json({
      intento: { id: INTENTO, iniciado_en: new Date().toISOString(), segundos_activos: 0 },
      prueba: pruebas[0], problemas: [{ numero: 1, titulo: 'Ejercicio de ensayo', enunciado: 'Situación ficticia para pruebas automáticas.' }],
      respuestas: respuesta ? [respuesta] : [],
    });
    if (path.endsWith('/guardar_respuesta')) {
      const v = req.postDataJSON();
      if (!respuesta) await new Promise<void>((r) => { liberarEnvio = r; });
      respuesta = { numero: v.p_numero, campos: v.p_campos, croquis: v.p_croquis, version: v.p_version + 1 };
      return json(respuesta.version);
    }
    if (path.endsWith('/entregar_prueba')) {
      entregado = true;
      return ruta.fulfill({ status: 204, headers: cabeceras });
    }
    if (['pruebas_historial', 'intentos', 'calificaciones', 'bitacora'].some((nombre) => path.endsWith(`/${nombre}`))) return json([]);
    return json({ message: 'Ruta de ensayo no prevista' }, 404);
  });

  const contexto = await browser.newContext({ serviceWorkers: 'block' });
  const otro = await browser.newContext({ serviceWorkers: 'block' });
  await fixture(contexto);
  await fixture(otro);
  const est = await contexto.newPage();
  const ingresar = async (pagina: Page, credencial = CREDENCIAL) => {
    await pagina.getByLabel('Código de participante').fill('EV-01');
    await pagina.getByLabel('Credencial de acceso').fill(credencial);
    await pagina.getByRole('button', { name: 'Entrar', exact: true }).click();
  };

  await est.goto(`${url}#/mision/pitagoras`);
  await ingresar(est, 'incorrecta');
  await expect(est.getByText('Revisa el código y la credencial', { exact: false })).toBeVisible();
  await ingresar(est);
  await expect(est).toHaveURL(/#\/mision\/pitagoras/);
  await expect(est.getByText('Copia cifrada sincronizada.')).toBeVisible({ timeout: 12_000 });
  const rev = copia!.revision;
  await contexto.setOffline(true);
  const campo = est.getByRole('textbox').first();
  await campo.fill('Evidencia ficticia sin conexión');
  await expect(est.getByText('La copia cifrada está pendiente de sincronización.')).toBeVisible();
  expect(copia!.revision).toBe(rev);
  await contexto.setOffline(false);
  await expect(est.getByText('Copia cifrada sincronizada.')).toBeVisible({ timeout: 12_000 });
  expect(copia!.revision).toBeGreaterThan(rev);
  expect(JSON.stringify(copia)).not.toContain('Evidencia ficticia sin conexión');

  const alterno = await otro.newPage();
  await alterno.goto(`${url}#/mision/pitagoras`);
  await ingresar(alterno);
  await expect(alterno.getByRole('textbox').first()).toHaveValue('Evidencia ficticia sin conexión');
  await alterno.getByRole('textbox').first().fill('Evidencia ficticia desde otro equipo');
  await expect(alterno.getByText('Copia cifrada sincronizada.')).toBeVisible({ timeout: 12_000 });
  await alterno.getByRole('button', { name: 'Guardar y salir' }).click();
  await expect(alterno.getByLabel('Código de participante').or(alterno.getByRole('link', { name: 'Entrar con mi credencial' }))).toBeVisible();
  expect(cierresSesion).toBeGreaterThan(0);

  await campo.fill('Edición local que no debe sobrescribir al otro equipo');
  await expect(est.getByText('Hay otra versión en el servidor.', { exact: false })).toBeVisible({ timeout: 12_000 });
  await est.getByRole('link', { name: 'Mis misiones', exact: true }).click();
  est.once('dialog', (d) => d.accept());
  const descargarConflicto = est.waitForEvent('download');
  await est.getByRole('button', { name: 'Respaldar este equipo y cargar la copia del servidor' }).click();
  const respaldoLocal = JSON.parse(readFileSync((await (await descargarConflicto).path())!, 'utf8'));
  expect(respaldoLocal.sobre.formato).toBe('EVA-sobre-v1');
  expect(JSON.stringify(respaldoLocal)).not.toContain('Edición local');
  await expect(est.getByText('Se cargó la versión del servidor.')).toBeVisible();
  await est.goto(`${url}#/mision/pitagoras`);
  await expect(campo).toHaveValue('Evidencia ficticia desde otro equipo');

  await est.goto(`${url}#/prueba/B`);
  await expect(est.getByRole('button', { name: 'Comenzar la prueba' })).toBeDisabled();
  await est.goto(`${url}#/prueba/A`);
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  await expect(est.getByText('Situación ficticia para pruebas automáticas.')).toBeVisible();
  await expect(est.locator('[data-guia], iframe, video')).toHaveCount(0);
  pruebas[0].estado = 'cerrada';
  await est.evaluate(() => dispatchEvent(new Event('online')));
  await expect(est.getByText('Situación ficticia para pruebas automáticas.')).toHaveCount(0);
  pruebas[0].estado = 'habilitada';
  await est.goto(`${url}#/prueba/B`);
  await est.goto(`${url}#/prueba/A`);
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  const respuestaCampo = est.getByLabel('1. Datos conocidos e incógnita', { exact: false });
  await respuestaCampo.fill('Primer borrador');
  await expect.poll(() => Boolean(liberarEnvio)).toBe(true);
  const borrador = await est.evaluate((id) => localStorage.getItem(`eva-prueba-pendiente-${id}`), INTENTO);
  expect(JSON.parse(borrador!).alg).toBe('AES-GCM');
  expect(borrador).not.toContain('Primer borrador');
  await respuestaCampo.fill('Edición durante el envío');
  liberarEnvio!();
  await expect.poll(() => respuesta?.campos.datos).toBe('Edición durante el envío');
  await est.getByRole('button', { name: 'Entregar la prueba', exact: true }).click();
  await est.getByRole('button', { name: 'Sí, entregar la prueba' }).click();
  await expect(est.getByRole('heading', { name: 'Entregaste la prueba' })).toBeVisible();
  expect(entregado).toBe(true);
  await contexto.close();

  await alterno.goto(`${url}#/docente`);
  await alterno.getByLabel('Correo docente').fill('ev-01@participantes.eva');
  await alterno.getByLabel('Contraseña', { exact: true }).fill(CREDENCIAL);
  await alterno.getByRole('button', { name: 'Entrar al panel docente' }).click();
  await expect(alterno.getByText('Revisa la credencial y que la cuenta tenga acceso docente.')).toBeVisible();
  await alterno.getByLabel('Correo docente').fill('ensayo@example.invalid');
  await alterno.getByRole('button', { name: 'Entrar al panel docente' }).click();
  await alterno.getByLabel('Archivo de clave privada').setInputFiles({
    name: 'ensayo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(archivoDocente)),
  });
  await alterno.getByLabel('Frase de paso').fill('frase incorrecta');
  await alterno.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await expect(alterno.getByText('La frase de paso no corresponde a este archivo de clave.')).toBeVisible();
  await alterno.getByLabel('Frase de paso').fill(FRASE);
  await alterno.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await irASeccion(alterno, 'Participantes');
  await expect(alterno.getByText('Servidor: 1 copia(s) cifrada(s) leída(s).')).toBeVisible();
  await alterno.getByRole('row').filter({ hasText: 'EV-01' }).getByRole('button', { name: 'Ver', exact: true }).click();
  await alterno.locator('summary').filter({ hasText: '1. Situación' }).click();
  await expect(alterno.getByText('Evidencia ficticia desde otro equipo')).toBeVisible();
  await irASeccion(alterno, 'Participantes');
  const guardarArchivo = alterno.waitForEvent('download');
  await alterno.getByRole('button', { name: 'Preparar recuperación' }).click();
  const ruta = (await (await guardarArchivo).path())!;
  const zona = alterno.locator('div.tarjeta').filter({ has: alterno.getByRole('heading', { name: 'Recuperación para EV-01' }) });
  const codigoRecuperacion = (await zona.locator('p.mono').textContent())!.trim();
  const archivo = readFileSync(ruta, 'utf8');
  expect(archivo).not.toContain(codigoRecuperacion);
  expect(archivo).not.toContain('Evidencia ficticia');
  await alterno.getByRole('button', { name: 'Cerrar sesión docente' }).click();
  await expect(alterno.getByRole('heading', { name: 'Acceso docente' })).toBeVisible();

  claveEstudiante = 'credencial-ficticia-restablecida';
  const limpio = await browser.newContext({ serviceWorkers: 'block' });
  await fixture(limpio);
  const recuperada = await limpio.newPage();
  await recuperada.goto(`${url}#/mision/pitagoras`);
  await ingresar(recuperada, claveEstudiante);
  await expect(recuperada.getByText('La credencial actual no abre la copia anterior.', { exact: false })).toBeVisible();
  await recuperada.getByText('Recuperar mi trabajo tras cambiar la credencial', { exact: true }).click();
  await recuperada.getByLabel('Archivo de recuperación').setInputFiles({ name: 'recuperacion.json', mimeType: 'application/json', buffer: Buffer.from(archivo) });
  await recuperada.getByLabel('Código de recuperación').fill('incorrecto');
  await ingresar(recuperada, claveEstudiante);
  await expect(recuperada.getByText('El archivo o el código de recuperación no corresponde a esta cuenta.')).toBeVisible();
  await recuperada.getByLabel('Código de recuperación').fill(codigoRecuperacion);
  await ingresar(recuperada, claveEstudiante);
  await expect(recuperada.getByRole('textbox').first()).toHaveValue('Evidencia ficticia desde otro equipo');
  await expect(recuperada.getByText('Copia cifrada sincronizada.')).toBeVisible({ timeout: 12_000 });
  await limpio.close();

  const nuevoEquipo = await browser.newContext({ serviceWorkers: 'block' });
  await fixture(nuevoEquipo);
  const nueva = await nuevoEquipo.newPage();
  await nueva.goto(`${url}#/mision/pitagoras`);
  await ingresar(nueva, claveEstudiante);
  await expect(nueva.getByRole('textbox').first()).toHaveValue('Evidencia ficticia desde otro equipo');
  await nuevoEquipo.close();
  await otro.close();
});
