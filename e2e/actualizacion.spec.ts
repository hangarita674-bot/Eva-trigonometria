/**
 * Actualización de la aplicación publicada (PWA) sin perder respuestas.
 * Se sirve la compilación actual como «versión 1», se guarda trabajo, se
 * publica una «versión 2» en la misma dirección, aparece el aviso, se
 * actualiza y el trabajo sigue ahí. Simula lo que pasa en GitHub Pages.
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, test } from '@playwright/test';
import { conRedSimulada, crearParticipanteYEntrar, escribirCredencial, esperarGuardado } from './ayudas';

const TIPOS: Record<string, string> = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ggb': 'application/octet-stream',
};
let raiz = '';
let servidor: Server;
const PUERTO = 4175;
// Se sirve bajo una subcarpeta, como GitHub Pages: /Eva-trigonometria/
const PREFIJO = '/Eva-trigonometria/';

test.beforeAll(async () => {
  test.skip(!existsSync('dist/index.html'), 'requiere npm run build');
  servidor = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith(PREFIJO)) return void res.writeHead(404).end();
    let ruta = normalize(join(raiz, url.pathname.slice(PREFIJO.length) || 'index.html'));
    if (!ruta.startsWith(raiz) || !existsSync(ruta)) ruta = join(raiz, '404.html');
    if (!existsSync(ruta)) return void res.writeHead(404).end();
    res.writeHead(ruta.endsWith('404.html') && !url.pathname.endsWith('404.html') ? 404 : 200, { 'content-type': TIPOS[extname(ruta)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(readFileSync(ruta));
  });
  await new Promise<void>((r) => servidor.listen(PUERTO, r));
});
test.afterAll(async () => {
  await new Promise((r) => servidor?.close(r));
});

test('publicar una versión nueva: aviso, actualización y respuestas intactas', async ({ page, context }) => {
  test.setTimeout(150_000);
  const v1 = mkdtempSync(join(tmpdir(), 'eva-v1-'));
  const v2 = mkdtempSync(join(tmpdir(), 'eva-v2-'));
  cpSync('dist', v1, { recursive: true });
  cpSync('dist', v2, { recursive: true });
  // La versión 2 cambia el service worker (como cualquier publicación nueva).
  writeFileSync(join(v2, 'sw.js'), readFileSync(join(v2, 'sw.js'), 'utf8') + '\n// version-2-de-prueba\n');
  raiz = v1;

  await conRedSimulada(context);
  const base = `http://localhost:${PUERTO}${PREFIJO}`;
  await page.goto(base);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await page.goto(`${base}#/mision/pitagoras`);
  const { credencial } = await crearParticipanteYEntrar(page);
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Escrito con la versión 1');
  await esperarGuardado(page);
  // Durante la actividad no se interrumpe con el aviso: se va al tablero.
  await page.getByRole('link', { name: 'Mis misiones' }).click();

  raiz = v2; // se publica la versión 2 en la misma dirección
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); });
  await expect(page.getByText(/Hay una versión nueva de la plataforma/)).toBeVisible({ timeout: 30_000 });
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Actualizar ahora' }).click()]);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state ?? '')).toBe('activated');
  await expect
    .poll(async () => page.evaluate(async () => (await (await fetch('sw.js', { cache: 'no-store' })).text()).includes('version-2-de-prueba')).catch(() => false))
    .toBe(true);
  await expect(page.getByText(/Hay una versión nueva/)).toHaveCount(0);

  // El trabajo sigue ahí con la versión 2
  await page.goto(`${base}#/mision/pitagoras`);
  if (await page.getByLabel(/Credencial de acceso/).isVisible().catch(() => false)) await escribirCredencial(page, credencial);
  await expect(page.getByLabel(/¿Qué se pregunta\?/)).toHaveValue('Escrito con la versión 1', { timeout: 30_000 });

  // Enlace directo y recarga en la subcarpeta, como en GitHub Pages
  await page.reload();
  await expect(page.getByRole('heading', { name: /^\d\. / }).or(page.getByLabel(/Credencial de acceso/))).toBeVisible({ timeout: 30_000 });
  const directo = await context.newPage();
  await directo.goto(`${base}#/presentacion`);
  await expect(directo.getByText(/prototipo funcional en desarrollo/i).first()).toBeVisible();
});
