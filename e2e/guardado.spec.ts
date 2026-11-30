/**
 * Pruebas de guardado y recuperación: cierre del navegador, cierre brusco,
 * pérdida de conexión, guardados consecutivos, cambio de computador y dos
 * pestañas con la misma sesión.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import { conRedSimulada, crearParticipanteYEntrar, escribirCredencial, esperarGuardado } from './ayudas';

const BASE = 'http://localhost:4173/';
const lanzar = (dir: string) =>
  chromium.launchPersistentContext(dir, {
    baseURL: BASE,
    locale: 'es-CO',
    acceptDownloads: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  });

/** Entra a la misión de Pitágoras. Sin credencial, crea un participante ficticio nuevo. */
async function entrarAMision(page: Page, credencial?: string): Promise<string> {
  await page.goto('./#/mision/pitagoras');
  if (credencial) await escribirCredencial(page, credencial);
  else credencial = (await crearParticipanteYEntrar(page)).credencial;
  await expect(page.getByRole('heading', { name: /^\d\. / })).toBeVisible({ timeout: 30_000 });
  return credencial;
}

test('cerrar el navegador (perfil persistente) y volver a abrirlo: las respuestas siguen ahí', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'eva-perfil-'));
  let ctx = await lanzar(dir);
  await conRedSimulada(ctx);
  let page = ctx.pages()[0] ?? (await ctx.newPage());
  const c07 = await entrarAMision(page);
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Respuesta antes de cerrar el navegador');
  await esperarGuardado(page);
  await ctx.close();

  ctx = await lanzar(dir);
  page = ctx.pages()[0] ?? (await ctx.newPage());
  await entrarAMision(page, c07);
  await expect(page.getByLabel(/¿Qué se pregunta\?/)).toHaveValue('Respuesta antes de cerrar el navegador');
  await ctx.close();
});

test('cierre brusco inmediatamente después de escribir: se mide qué se conserva', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'eva-perfil-'));
  let ctx = await lanzar(dir);
  await conRedSimulada(ctx);
  let page = ctx.pages()[0] ?? (await ctx.newPage());
  const c08 = await entrarAMision(page);
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Texto guardado');
  await esperarGuardado(page);
  // Se escribe y se cierra el navegador SIN esperar el guardado (≈ 0 ms)
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Texto escrito justo antes del cierre');
  await ctx.close();

  ctx = await lanzar(dir);
  page = ctx.pages()[0] ?? (await ctx.newPage());
  await entrarAMision(page, c08);
  const valor = await page.getByLabel(/¿Qué se pregunta\?/).inputValue();
  console.log(`[cierre-brusco] valor recuperado: «${valor}»`);
  // Lo que se garantiza: nunca se pierde lo que ya mostraba «Guardado».
  expect(['Texto guardado', 'Texto escrito justo antes del cierre']).toContain(valor);
  test.info().annotations.push({ type: 'resultado', description: valor === 'Texto guardado' ? 'Se perdió solo la última edición sin guardar (< 0,4 s)' : 'Se conservó incluso la última edición' });
  await ctx.close();
});

test('sin conexión: se sigue trabajando, se guarda y se recupera al recargar sin red', async ({ page, context }) => {
  await conRedSimulada(context);
  await page.goto('./');
  // Esperar a que el service worker (PWA) controle la página
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const c09 = await entrarAMision(page);

  await context.setOffline(true);
  await expect(page.getByText(/Sin conexión a internet/)).toBeVisible();
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Escrito sin conexión');
  await esperarGuardado(page);

  // Recargar SIN red: la aplicación abre desde la caché y el trabajo sigue ahí
  await page.reload();
  await page.goto('./#/mision/pitagoras');
  await escribirCredencial(page, c09);
  await expect(page.getByLabel(/¿Qué se pregunta\?/)).toHaveValue('Escrito sin conexión', { timeout: 30_000 });
  await context.setOffline(false);
});

test('guardados consecutivos: 60 cambios rápidos en varios campos y recarga inmediata', async ({ page, context }) => {
  await conRedSimulada(context);
  const c10 = await entrarAMision(page);
  const incognita = page.getByLabel(/¿Qué se pregunta\?/);
  for (let i = 1; i <= 30; i++) {
    await incognita.fill(`versión ${i}`);
    await page.getByLabel(i % 2 ? 'La escalera mide 7 m: lo necesito' : 'La escalera mide 7 m: no lo necesito').check();
  }
  await page.getByLabel('La pared mide 8,5 m de alto: no lo necesito').check();
  await esperarGuardado(page);
  await page.reload();
  await entrarAMision(page, c10);
  await expect(incognita).toHaveValue('versión 30');
  await expect(page.getByLabel('La escalera mide 7 m: no lo necesito')).toBeChecked();
  await expect(page.getByLabel('La pared mide 8,5 m de alto: no lo necesito')).toBeChecked();
});

test('cambiar de computador: el respaldo descargado se carga en otro equipo con la misma credencial', async ({ browser }) => {
  const equipoA = await browser.newContext({ baseURL: BASE, acceptDownloads: true });
  await conRedSimulada(equipoA);
  const a = await equipoA.newPage();
  const c11 = await entrarAMision(a);
  await a.getByLabel(/¿Qué se pregunta\?/).fill('Trabajo hecho en el computador A');
  await esperarGuardado(a);
  await a.getByRole('link', { name: 'Mis misiones' }).click();
  const descarga = a.waitForEvent('download');
  await a.getByRole('button', { name: 'Descargar respaldo cifrado' }).click();
  const archivo = join(mkdtempSync(join(tmpdir(), 'eva-respaldo-')), 'respaldo.json');
  await (await descarga).saveAs(archivo);
  await equipoA.close();

  const equipoB = await browser.newContext({ baseURL: BASE });
  await conRedSimulada(equipoB);
  const b = await equipoB.newPage();
  await b.goto('./#/acceso');
  // En el equipo B no existe el participante: la credencial sola no basta
  await escribirCredencial(b, c11);
  await expect(b.getByText(/no corresponde a ningún participante/)).toBeVisible({ timeout: 30_000 });
  // Se carga el respaldo y luego se escribe la credencial
  await b.locator('input[type=file]').setInputFiles(archivo);
  await expect(b.getByText(/Ahora escribe tu credencial y pulsa «Entrar»/)).toBeVisible();
  await escribirCredencial(b, c11);
  await expect(b.getByRole('heading', { name: 'Mis misiones' })).toBeVisible({ timeout: 30_000 });
  await expect(b.getByText(/El respaldo es del/)).toBeVisible();
  await b.getByRole('button', { name: 'Usar el respaldo' }).click();
  await expect(b.getByText(/quedó cargado y guardado en este equipo/)).toBeVisible();
  await b.goto('./#/mision/pitagoras');
  await expect(b.getByLabel(/¿Qué se pregunta\?/)).toHaveValue('Trabajo hecho en el computador A', { timeout: 30_000 });

  // Otra persona no puede cargar ese respaldo
  await b.getByRole('button', { name: 'Guardar y salir' }).click();
  await b.goto('./#/acceso');
  await crearParticipanteYEntrar(b);
  await expect(b.getByRole('heading', { name: 'Mis misiones' })).toBeVisible({ timeout: 30_000 });
  await b.locator('input[type=file]').setInputFiles(archivo);
  await expect(b.getByText('Este respaldo pertenece a otro participante.')).toBeVisible();
  await equipoB.close();
});

test('la misma sesión abierta en dos pestañas muestra una advertencia', async ({ context }) => {
  await conRedSimulada(context);
  const p1 = await context.newPage();
  const c13 = await entrarAMision(p1);
  const p2 = await context.newPage();
  await entrarAMision(p2, c13);
  await expect(p2.getByText(/Tienes esta sesión abierta en otra pestaña/)).toBeVisible();
  await expect(p1.getByText(/Tienes esta sesión abierta en otra pestaña/)).toBeVisible();
});
