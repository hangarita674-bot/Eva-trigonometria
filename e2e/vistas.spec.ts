import { expect, test } from '@playwright/test';
import { conRedSimulada, crearParticipanteYEntrar } from './ayudas';

const dir = process.env.CAPTURAS;
const tamanos = [
  { nombre: 'telefono', width: 390, height: 844 },
  { nombre: 'tableta', width: 820, height: 1180 },
  { nombre: 'computador', width: 1366, height: 768 },
];

for (const t of tamanos) {
  test(`vistas en ${t.nombre}`, async ({ page, context }) => {
    test.skip(!dir, 'solo para capturas');
    await conRedSimulada(context);
    await page.setViewportSize({ width: t.width, height: t.height });
    await page.goto('./');
    await page.screenshot({ path: `${dir}/${t.nombre}-1-bienvenida.png`, fullPage: true });
    await page.goto('./#/presentacion');
    await expect(page.getByText(/prototipo funcional en desarrollo/i).first()).toBeVisible();
    await page.screenshot({ path: `${dir}/${t.nombre}-0-presentacion.png`, fullPage: true });
    await page.goto('./#/acceso');
    await crearParticipanteYEntrar(page);
    await expect(page.getByRole('heading', { name: 'Mis misiones' })).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: `${dir}/${t.nombre}-2-tablero.png`, fullPage: true });
    await page.getByRole('link', { name: 'Comenzar' }).nth(1).click();
    await expect(page.getByRole('heading', { name: '1. Situación' })).toBeVisible();
    await page.screenshot({ path: `${dir}/${t.nombre}-3-situacion.png`, fullPage: true });
    await page.getByRole('button', { name: /Problema/ }).click();
    await expect(page.getByRole('heading', { name: '5. Problema' })).toBeVisible();
    await page.screenshot({ path: `${dir}/${t.nombre}-4-problema.png`, fullPage: true });
    await page.getByRole('button', { name: /Exploración/ }).click();
    if (t.width >= 600) await expect(page.locator('[data-estado-geogebra="listo"]')).toBeVisible({ timeout: 60_000 });
    else await expect(page.getByRole('button', { name: 'Cargar GeoGebra de todos modos' })).toBeVisible();
    await page.screenshot({ path: `${dir}/${t.nombre}-5-exploracion.png`, fullPage: true });
  });
}
