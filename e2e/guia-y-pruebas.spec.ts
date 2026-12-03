/**
 * Guía Matemática (modo demostración) y pruebas A/B (servicio de demostración).
 * Comprueba: la Guía aparece en las misiones y no en las pruebas; la consulta
 * no lleva el código del participante ni texto libre y no sale del equipo;
 * el ciclo habilitar → responder → recargar → entregar → calificar → exportar.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { ArchivoActividades } from '../src/contenido/tipos';
import { DIMENSIONES } from '../src/servicio/tipos';
import { conRedSimulada, crearParticipanteYEntrar, desbloquearPanel, irASeccion } from './ayudas';

const archivo = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades;

test.beforeEach(async ({ context }) => {
  await conRedSimulada(context);
});

test('la Guía funciona en la misión, muestra lo que envía y no transmite el código ni el texto del estudiante', async ({ page }) => {
  const externas: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname)) externas.push(r.url());
  });
  await page.goto('./#/mision/senos');
  const { codigo } = await crearParticipanteYEntrar(page);
  await expect(page.getByRole('heading', { name: '1. Situación' })).toBeVisible({ timeout: 30_000 });
  // La Guía no está en los primeros pasos
  await expect(page.locator('[data-guia]')).toHaveCount(0);
  await page.getByRole('button', { name: /Problema/ }).click();
  await expect(page.getByRole('heading', { name: '6. Problema' })).toBeVisible();
  await page.getByLabel(/O describe tu esquema/).fill(`Soy ${codigo}, mi correo es alguien@correo.com y este es mi razonamiento completo`);
  const guia = page.locator('[data-guia="mision"]');
  await expect(guia.getByText('Simulación programada · no es IA')).toBeVisible();
  await guia.getByRole('button', { name: 'Pedir ayuda a la Guía' }).click();
  await guia.getByLabel('¿Qué necesitas?').selectOption('elegir_procedimiento');
  await guia.getByText('Ver exactamente qué se enviará').click();
  const enviada = await guia.locator('[data-consulta-guia]').textContent();
  expect(enviada).not.toContain(codigo);
  expect(enviada).not.toMatch(/correo|razonamiento|Soy /);
  expect(JSON.parse(enviada!).datos.map((d: { valor: number }) => d.valor)).toEqual(Object.values(archivo.misiones[1].problema!.datos));
  await guia.getByRole('button', { name: 'Preguntar a la Guía' }).click();
  await expect(guia.locator('[data-respuesta-guia="simulacion"]')).toContainText('Guía (simulación programada)');
  await expect(guia.locator('[data-respuesta-guia]')).not.toContainText(codigo);
  await expect(guia.getByText(/Consultas en esta misión: 1 de 15/)).toBeVisible();
  // Razonabilidad: solo el número del resultado
  await page.getByLabel('Distancia de A al poste', { exact: true }).fill('43,05');
  await guia.getByLabel('¿Qué necesitas?').selectOption('razonabilidad');
  await guia.getByLabel(/Incluir solo el número de mi resultado/).check();
  const conResultado = JSON.parse((await guia.locator('[data-consulta-guia]').textContent())!);
  expect(conResultado.resultado.valor).toBe(43.05);
  expect(Object.keys(conResultado)).not.toContain('texto');
  await guia.getByRole('button', { name: 'Preguntar a la Guía' }).click();
  await expect(guia.locator('[data-respuesta-guia]')).toContainText('no te dice si es correcto');
  expect(externas, 'el modo demostración no debe contactar servicios externos').toEqual([]);
});

test('pruebas A/B: sin Guía ni recursos; habilitar, responder, recargar, entregar, calificar y exportar', async ({ page, context }) => {
  test.setTimeout(180_000);
  // Docente habilita la prueba A
  await desbloquearPanel(page);
  await irASeccion(page, 'Evaluación A y B');
  await page.getByLabel(/Motivo o nota del cambio/).fill('Sesión de pretest (ficticia)');
  await page.getByRole('button', { name: 'Habilitar A' }).click();
  await expect(page.locator('[data-estado-prueba="A"]')).toHaveText('Habilitada');
  await expect(page.getByRole('button', { name: 'Habilitar B' })).toBeVisible();

  // Estudiante
  const est = await context.newPage();
  await est.goto('./#/prueba/B');
  const { codigo, credencial } = await crearParticipanteYEntrar(est);
  await expect(est.getByText(/todavía no está habilitada/)).toBeVisible({ timeout: 30_000 });
  await est.goto('./#/estudiante');
  await expect(est.getByRole('heading', { name: 'Prueba habilitada por el docente' })).toBeVisible();
  await est.getByRole('link', { name: 'Ir a la prueba' }).click();
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  await expect(est.getByText(/ejemplos ficticios, no las pruebas A y B/)).toBeVisible();
  // Condiciones de medición: nada de Guía, videos, GeoGebra ni pistas
  await expect(est.locator('[data-guia]')).toHaveCount(0);
  await expect(est.locator('iframe')).toHaveCount(0);
  await expect(est.locator('[data-estado-geogebra]')).toHaveCount(0);
  await expect(est.getByRole('button', { name: /pista/i })).toHaveCount(0);
  await expect(est.getByText(/Ejemplo 1 · Una rampa/)).toBeVisible();
  await est.getByLabel(/1\. Datos conocidos e incógnita/).fill('Altura 2 m, base 7 m; incógnita: la rampa');
  await est.getByLabel(/3\. Procedimiento elegido/).fill('Pitágoras: hay ángulo recto');
  await est.getByLabel(/5\. Resultado, unidades/).fill('7,28 m');
  await expect(est.locator('[data-envio="guardado"]')).toBeVisible({ timeout: 10_000 });
  await est.reload();
  await expect(est.getByRole('heading', { name: 'Mis misiones' }).or(est.getByLabel(/Credencial de acceso/)).or(est.getByRole('button', { name: 'Comenzar la prueba' }))).toBeVisible({ timeout: 30_000 });
  if (await est.getByLabel(/Credencial de acceso/).isVisible().catch(() => false)) {
    await est.getByLabel(/Credencial de acceso/).fill(credencial);
    await est.getByRole('button', { name: 'Entrar' }).click();
  }
  await est.goto('./#/prueba/A');
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  await expect(est.getByLabel(/5\. Resultado, unidades/)).toHaveValue('7,28 m');
  await est.getByRole('button', { name: 'Entregar la prueba' }).click();
  await est.getByRole('button', { name: 'Sí, entregar la prueba' }).click();
  await expect(est.getByRole('heading', { name: 'Entregaste la prueba' })).toBeVisible();
  await est.getByRole('link', { name: 'Volver a mis misiones' }).click();
  await expect(est.getByRole('heading', { name: 'Mis misiones' })).toBeVisible();
  await est.goto('./#/prueba/A');
  await expect(est.getByRole('heading', { name: 'Condiciones' })).toBeVisible({ timeout: 10_000 });
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  await expect(est.getByText('Ya entregaste esta prueba. No se puede modificar.')).toBeVisible();

  // Docente califica
  await page.reload();
  await page.getByRole('button', { name: 'Abrir con la clave de demostración de este navegador' }).click();
  await irASeccion(page, 'Evaluación A y B');
  await page.getByRole('button', { name: `Abrir ${codigo} · A` }).click();
  await expect(page.getByText('Pitágoras: hay ángulo recto')).toBeVisible();
  const p1 = page.locator('article', { hasText: 'Problema 1.' });
  for (const [k, d] of DIMENSIONES.entries()) {
    const f = p1.locator(`fieldset[data-dimension="${d.id}"]`);
    await f.getByRole('radio').nth(k % 2 ? 2 : 3).check();
    await f.getByRole('button', { name: 'Confirmar puntaje' }).click();
    await expect(f.getByText('Confirmada')).toBeVisible();
  }
  await expect(page.getByText('Total: 10/48')).toBeVisible();
  // Corrección con historial
  const comp = p1.locator('fieldset[data-dimension="comprension"]');
  await comp.getByRole('radio').nth(2).check();
  await comp.getByLabel('Observación').fill('Omite la unidad de la altura');
  await comp.getByRole('button', { name: 'Confirmar puntaje' }).click();
  await expect(page.getByText('Total: 9/48')).toBeVisible();
  await page.getByText(/Historial de modificaciones de la calificación/).click();
  await expect(page.getByText(/3 → 2/)).toBeVisible();
  await page.getByRole('button', { name: '← Volver a la lista' }).click();
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar resultados (CSV)' }).click()]);
  const csv = readFileSync((await descarga.path())!, 'utf8');
  expect(csv).toContain('p1_comprension');
  expect(csv).toContain(codigo);
  await page.getByRole('button', { name: 'Cerrar A' }).click();
  await expect(page.locator('[data-estado-prueba="A"]')).toHaveText('Cerrada');
  await page.getByRole('button', { name: 'Habilitar B' }).click();
  await expect(page.locator('[data-estado-prueba="B"]')).toHaveText('Habilitada');
  await est.goto('./#/prueba/B');
  await est.getByRole('button', { name: 'Comenzar la prueba' }).click();
  await expect(est.getByText(/ejemplos ficticios, no las pruebas A y B/)).toBeVisible();
  await expect(est.locator('[data-guia], iframe, video, [data-estado-geogebra]')).toHaveCount(0);
  await expect(est.getByRole('button', { name: /pista/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cerrar B' }).click();
  await expect(page.locator('[data-estado-prueba="B"]')).toHaveText('Cerrada');
});

test('panel docente: menú lateral, bitácora IBD y configuración de la Guía', async ({ page }) => {
  await desbloquearPanel(page);
  await irASeccion(page, 'Panel principal');
  await expect(page.getByText('Misiones habilitadas')).toBeVisible();
  await irASeccion(page, 'Investigación (IBD)');
  await page.getByLabel('Momento').selectOption('ciclo1');
  await page.getByLabel('Tipo', { exact: true }).selectOption('ajuste');
  await page.getByLabel('Qué ocurrió o qué se decidió').fill('Entrada ficticia de prueba técnica');
  await page.getByLabel('Justificación pedagógica').fill('Solo prueba técnica');
  await page.getByRole('button', { name: 'Registrar en la bitácora' }).click();
  await expect(page.getByRole('cell', { name: 'Entrada ficticia de prueba técnica' })).toBeVisible();
  await irASeccion(page, 'Guía Matemática');
  await page.getByLabel('Guía activa en Ley de cosenos: distancias entre extremos').uncheck();
  await page.getByRole('button', { name: 'Guardar configuración de la Guía' }).click();
  await expect(page.getByText(/Guardado en el borrador \(1 misión/)).toBeVisible();
  await irASeccion(page, 'Gestión de contenidos');
  await expect(page.getByRole('heading', { name: 'Solucionario de las misiones (uso docente)' })).toBeVisible();
  await irASeccion(page, 'Configuración');
  await expect(page.getByText('Simulación programada (no es IA)')).toBeVisible();
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /Descargar respaldo del panel/ }).click();
  const respaldo = JSON.parse(readFileSync((await (await descarga).path())!, 'utf8').replace(/^\uFEFF/, ''));
  expect(respaldo.modo).toBe('demo');
  expect(respaldo.bitacora[0].descripcion).toBe('Entrada ficticia de prueba técnica');
});
