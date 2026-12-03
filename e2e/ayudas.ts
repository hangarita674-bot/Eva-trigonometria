import type { ConfigMision } from '../src/contenido/tipos';
import { CALCULOS, referenciaEjercicio } from '../src/misiones/ejercicios';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, type BrowserContext, type Page } from '@playwright/test';
export const capturas = process.env.CAPTURAS ?? '';
export const foto = async (page: Page, nombre: string) => {
  if (capturas) await page.screenshot({ path: `${capturas}/${nombre}.png`, fullPage: true });
};

/**
 * Este entorno de pruebas no tiene salida a geogebra.org ni a YouTube.
 * - GeoGebra: las peticiones a geogebra.org se sirven desde el paquete oficial
 *   «GeoGebra Math Apps» (node-geogebra), versión 5.4.916.2. El código de la
 *   plataforma es el mismo que en producción.
 * - YouTube: se reemplaza por una página que dice explícitamente que es un
 *   sustituto de prueba (el video real no se puede reproducir aquí).
 */
const PAQUETE = process.env.GGB_PAQUETE ?? 'node_modules/node-geogebra/geogebra-math-apps-bundle/GeoGebra';
const TIPOS: Record<string, string> = {
  '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};

export const geogebraLocalDisponible = existsSync(join(PAQUETE, 'deployggb.js'));

export async function conRedSimulada(objetivo: Page | BrowserContext, opciones: { geogebra?: 'local' | 'bloqueado' } = {}) {
  const modo = opciones.geogebra ?? 'local';
  await objetivo.route(/https:\/\/(www\.|cdn\.)?geogebra\.org\/.*/, async (route) => {
    if (modo === 'bloqueado' || !geogebraLocalDisponible) return route.abort('blockedbyclient');
    const url = new URL(route.request().url());
    let ruta: string | null = null;
    if (url.pathname === '/apps/deployggb.js') ruta = join(PAQUETE, 'deployggb.js');
    else {
      const m = url.pathname.match(/^\/apps\/[\d.]+\/(.*)$/);
      if (m) ruta = join(PAQUETE, 'HTML5/5.0', m[1]);
    }
    if (ruta && existsSync(ruta)) {
      return route.fulfill({ status: 200, body: readFileSync(ruta), headers: { 'content-type': TIPOS[extname(ruta)] ?? 'application/octet-stream', 'access-control-allow-origin': '*' } });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  await objetivo.route(/https:\/\/www\.youtube-nocookie\.com\/embed\/.*/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: `<html><body style="margin:0;display:grid;place-items:center;height:100vh;background:#0f1720;color:#fff;font:16px sans-serif;text-align:center">
        <div>Sustituto de prueba del reproductor de YouTube<br><small>Video configurado: ${route.request().url().split('/embed/')[1]?.split('?')[0]}</small><br><small>(el entorno de pruebas no tiene acceso a YouTube)</small></div></body></html>`,
    }),
  );
}

/**
 * Crea un participante ficticio en el navegador (modo demostración) y entra.
 * Debe llamarse en la pantalla de acceso (o la abre). Devuelve la credencial.
 */
export async function crearParticipanteYEntrar(page: Page): Promise<{ codigo: string; credencial: string }> {
  const campo = page.getByLabel(/Credencial de acceso/);
  const enAcceso = await campo.waitFor({ timeout: 5_000 }).then(() => true, () => false);
  if (!enAcceso) await page.goto('./#/acceso');
  await page.getByRole('button', { name: 'Crear participante de demostración' }).click();
  const etiqueta = page.locator('[data-credencial-demo]');
  await expect(etiqueta).toBeVisible({ timeout: 30_000 });
  const credencial = (await etiqueta.textContent())!.trim();
  const codigo = (await page.locator('.aviso.ok strong.mono').first().textContent())!.trim();
  await expect(page.getByLabel(/Credencial de acceso/)).toHaveValue(credencial);
  await page.getByRole('button', { name: 'Entrar' }).click();
  return { codigo, credencial };
}

export async function escribirCredencial(page: Page, credencial: string) {
  await page.getByLabel(/Credencial de acceso/).fill(credencial);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

export async function esperarGuardado(page: Page) {
  await expect(page.getByText(/Guardado en este equipo \(cifrado\)/)).toBeVisible({ timeout: 15_000 });
}

export async function desbloquearPanel(page: Page) {
  await page.goto('./#/docente');
  await page.getByRole('button', { name: 'Abrir con la clave de demostración de este navegador' }).click();
  await expect(page.getByRole('navigation', { name: 'Secciones del panel docente' })).toBeVisible({ timeout: 30_000 });
  await irASeccion(page, 'Participantes');
}

export async function irASeccion(page: Page, nombre: string) {
  await page.getByRole('navigation', { name: 'Secciones del panel docente' }).getByRole('button', { name: nombre, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
}

/**
 * Resuelve los ejercicios progresivos del paso 5: en el primer numérico,
 * primero un error frecuente (debe aparecer su retroalimentación) y luego
 * la respuesta de referencia; en los de opción, la pertinente.
 */
export async function resolverEjercicios(page: Page, M: ConfigMision) {
  await expect(page.getByRole('heading', { name: '5. Ejercicios' })).toBeVisible();
  let primeroNumerico = true;
  for (const [i, e] of M.ejercicios.entries()) {
    const zona = page.locator(`[data-ejercicio="${e.id}"]`);
    if (e.tipo === 'opcion') {
      await zona.getByRole('radio', { name: e.opciones.find((o) => o.pertinente)!.texto, exact: true }).check();
      await expect(zona.locator('.aviso.ok')).toBeVisible();
      continue;
    }
    const ref = referenciaEjercicio(e);
    const unidad = zona.getByLabel('Unidad');
    if (primeroNumerico) {
      const [codigo, err] = Object.entries(CALCULOS[e.calculo].errores)[0];
      await zona.getByLabel(e.etiqueta, { exact: true }).fill(comaE(err.calcular(e.argumentos)));
      if (await unidad.count()) await unidad.selectOption(ref.unidad);
      await zona.getByRole('button', { name: `Revisar ejercicio ${i + 1}` }).click();
      await expect(zona.getByText(err.mensaje), codigo).toBeVisible();
      primeroNumerico = false;
    }
    await zona.getByLabel(e.etiqueta, { exact: true }).fill(comaE(ref.valor));
    if (await unidad.count()) await unidad.selectOption(ref.unidad);
    await zona.getByRole('button', { name: `Revisar ejercicio ${i + 1}` }).click();
    await expect(zona.locator('.aviso.ok')).toBeVisible();
  }
}
const comaE = (x: number) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');

export const continuar = (page: Page) => page.getByRole('button', { name: /Guardar y (continuar|terminar la parte)/ }).click();
