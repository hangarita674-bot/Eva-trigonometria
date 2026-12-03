/**
 * Recorrido completo de las misiones 2 a 5 (ley de senos, ley de cosenos,
 * Herón e integradora) con un participante ficticio creado en el navegador.
 * Las respuestas numéricas se calculan con el mismo módulo matemático que
 * verifica las pruebas unitarias; la prueba comprueba además que la revisión
 * formativa detecta un error frecuente y acepta la respuesta corregida.
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { ArchivoActividades, ConfigMision, IdMision } from '../src/contenido/tipos';
import { MATEMATICA } from '../src/misiones/matematica';
import { conRedSimulada, continuar, crearParticipanteYEntrar, desbloquearPanel, esperarGuardado, foto, geogebraLocalDisponible, irASeccion, resolverEjercicios } from './ayudas';

const archivo = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades;
const mision = (id: IdMision) => archivo.misiones.find((m) => m.id === id)!;
const coma = (x: number, dec = 2) => (Math.round(x * 10 ** dec) / 10 ** dec).toFixed(dec).replace('.', ',');

/** Escribe en todas las áreas de texto visibles que estén vacías. */
async function llenarTextos(page: Page, texto: string) {
  const areas = page.locator('main textarea:visible');
  const n = await areas.count();
  for (let i = 0; i < n; i++) {
    const a = areas.nth(i);
    if ((await a.inputValue()) === '' && (await a.isEditable())) await a.fill(`${texto} (${i + 1})`);
  }
}

async function recorrer(page: Page, M: ConfigMision) {
  const d = M.problema!.datos;
  const mat = MATEMATICA[M.id];
  const refs = mat.referencias(d);
  const decisiones = mat.decisiones(d);
  const herramientas = mat.herramientas?.(d) ?? {};

  await page.goto(`./#/mision/${M.id}`);
  await crearParticipanteYEntrar(page);
  await expect(page.getByRole('heading', { name: '1. Situación' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(M.situacion.titulo).first()).toBeVisible();

  // 1. Situación: el último dato de cada situación es el que sobra.
  for (const [i, dato] of M.situacion.datos.entries()) {
    const sobra = i === M.situacion.datos.length - 1;
    await page.getByLabel(`${dato.texto}: ${sobra ? 'no lo necesito' : 'lo necesito'}`).check();
  }
  await llenarTextos(page, 'Respuesta ficticia de prueba');
  await continuar(page);

  // 2. Predicción
  await page.getByRole('radio').first().check();
  await llenarTextos(page, 'Predicción ficticia');
  await continuar(page);

  // 3. Video o explicación en texto + comprensión
  await page.getByLabel(M.video.preguntaCuriosidad).fill('Idea previa ficticia');
  await page.getByRole('button', { name: /^Ver (el video|la explicación)$/ }).click();
  if (M.video.url) {
    await expect(page.frameLocator('iframe').first().getByText(/Video configurado/)).toBeVisible();
  } else {
    await expect(page.getByText(M.video.alternativaTexto[0]).first()).toBeVisible();
  }
  await page.getByLabel('Leí la explicación en texto').check();
  for (const it of M.video.comprension.items) {
    const errada = it.opciones.find((o) => !o.pertinente)!;
    const buena = it.opciones.find((o) => o.pertinente)!;
    const grupo = page.getByRole('group', { name: it.pregunta });
    await grupo.getByRole('radio', { name: errada.texto, exact: true }).check();
    await expect(page.getByText(errada.retro)).toBeVisible();
    await grupo.getByRole('radio', { name: buena.texto, exact: true }).check();
    await expect(page.getByText(buena.retro)).toBeVisible();
  }
  await llenarTextos(page, 'Respuesta de comprensión ficticia');
  await continuar(page);
  await expect(page.getByRole('heading', { name: 'Terminaste la parte 1 de 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar con la parte 2' }).click();

  // 4. Exploración
  await expect(page.getByRole('heading', { name: '4. Exploración' })).toBeVisible();
  if (M.exploracion.geogebra && geogebraLocalDisponible) {
    await expect(page.locator('[data-estado-geogebra="listo"]')).toBeVisible({ timeout: 60_000 });
  }
  if (M.id === 'integradora') {
    // Clasificador: primero una elección no pertinente (situación 1), luego las pertinentes.
    await page.getByRole('radio', { name: 'Fórmula de Herón' }).first().check();
    await expect(page.getByText(/Mira qué datos se conocen/)).toBeVisible();
    const pertinentes = ['Teorema de Pitágoras', 'Ley de senos', 'Ley de cosenos', 'Fórmula de Herón', 'Ley de cosenos'];
    const grupos = page.locator('fieldset', { hasText: /^Situación \d\./ });
    for (const [i, h] of pertinentes.entries()) await grupos.nth(i).getByRole('radio', { name: h }).check();
    await expect(page.locator('.aviso.revisar')).toHaveCount(0);
  } else {
    for (let k = 1; k <= 3; k++) {
      for (const c of M.exploracion.campos) await page.getByLabel(`${c.etiqueta}${c.unidad ? ` (${c.unidad})` : ''}`, { exact: true }).fill(String(k + 2));
      await page.getByRole('button', { name: 'Registrar', exact: true }).click();
    }
    await expect(page.locator('.tabla-medidas tbody tr')).toHaveCount(3);
  }
  await llenarTextos(page, 'Observación ficticia');
  await continuar(page);
  await resolverEjercicios(page, M);
  await continuar(page);
  await expect(page.getByRole('heading', { name: 'Terminaste la parte 2 de 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar con la parte 3' }).click();

  // 5. Problema
  await page.getByLabel(/O describe tu esquema/).fill('Esquema ficticio con los datos y la incógnita');
  for (const parte of M.problema!.partes) {
    const ref = refs.find((r) => r.parte === parte.id)!;
    const tarjeta = page.locator('.tarjeta', { has: page.getByRole('button', { name: `Revisar la parte ${parte.id}` }) });
    if (parte.eleccionHerramienta) await tarjeta.getByLabel(/¿Qué herramienta usarás\?/).selectOption(herramientas[parte.id]);
    // Primer intento con un error frecuente si el módulo lo conoce
    const diag = mat.diagnosticos(d, parte.id)[0];
    if (diag) {
      await tarjeta.getByLabel(parte.etiqueta, { exact: true }).fill(coma(diag.valor, parte.magnitud === 'conteo' ? 0 : 2));
      if (ref.unidad && parte.magnitud !== 'conteo') await tarjeta.getByLabel('Unidad').selectOption(ref.unidad);
      await tarjeta.getByRole('button', { name: `Revisar la parte ${parte.id}` }).click();
      await expect(tarjeta.locator('.aviso.revisar').first()).toBeVisible();
      await page.locator('.rejilla.explorar', { has: tarjeta }).getByRole('button', { name: /Ver pista 1/ }).click();
    }
    await tarjeta.getByLabel(parte.etiqueta, { exact: true }).fill(coma(ref.valor, parte.magnitud === 'conteo' ? 0 : 2));
    if (ref.unidad && parte.magnitud !== 'conteo') await tarjeta.getByLabel('Unidad').selectOption(ref.unidad);
    if (parte.decision) {
      const op = parte.decision.opciones.find((o) => o.id === decisiones[parte.id])!;
      await tarjeta.getByRole('radio', { name: op.texto }).check();
    }
    await tarjeta.getByRole('button', { name: `Revisar la parte ${parte.id}` }).click();
    await expect(tarjeta.locator('.aviso.revisar')).toHaveCount(0);
    await expect(tarjeta.locator('.aviso.ok').first()).toBeVisible();
  }
  await llenarTextos(page, 'Recomendación ficticia');
  await foto(page, `mision-${M.id}-problema`);
  await continuar(page);

  // 6. Justificación
  await llenarTextos(page, 'Justificación ficticia');
  await continuar(page);

  // 7. Comprobación
  await expect(page.getByRole('heading', { name: 'Comprobación con tus resultados' })).toBeVisible();
  await expect(page.locator('.tarjeta.suave ul li').first()).toBeVisible();
  await page.locator('fieldset', { hasText: 'Marca lo que revisaste' }).getByRole('checkbox').first().check();
  await llenarTextos(page, 'Comprobación ficticia');
  await continuar(page);

  // 8. Reflexión
  await llenarTextos(page, 'Reflexión ficticia');
  await page.getByRole('link', { name: 'Terminar la misión' }).click();
  await expect(page.locator('.modulo', { hasText: M.titulo }).getByText('9 de 9 pasos completos')).toBeVisible();
  await esperarGuardado(page);
}

test.beforeEach(async ({ context }) => {
  await conRedSimulada(context);
});

for (const id of ['senos', 'cosenos', 'heron', 'integradora'] as const) {
  test(`recorrido completo de la misión «${mision(id).titulo}» y lectura en el panel docente`, async ({ page }) => {
    test.setTimeout(240_000);
    const M = mision(id);
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    await recorrer(page, M);
    await page.getByRole('button', { name: 'Guardar y salir' }).click();
    await desbloquearPanel(page);
    await page.getByRole('button', { name: 'Leer las respuestas guardadas en este equipo' }).click();
    await page.getByRole('row', { name: /DEMO-01/ }).getByRole('button', { name: 'Ver' }).click();
    const selector = page.getByLabel(/Misión/);
    if (await selector.count()) await selector.first().selectOption(id);
    await expect(page.getByText('6. Problema'), errores.join(' / ')).toBeVisible();
    await page.getByText('6. Problema').click();
    await expect(page.getByText('Recomendación ficticia').first()).toBeVisible();
    await foto(page, `mision-${id}-panel`);
  });
}

test('estado de cada misión visible en el tablero y en la página de presentación', async ({ page }) => {
  await page.goto('./#/presentacion');
  await expect(page.getByText(/prototipo funcional en desarrollo/i).first()).toBeVisible();
  await expect(page.getByText(/La intervención con estudiantes todavía no se ha\s+realizado/)).toBeVisible();
  for (const m of archivo.misiones) await expect(page.getByRole('cell', { name: new RegExp(`^${m.numero}\\. `) })).toBeVisible();
  await expect(page.getByText('Implementada y probada').first()).toBeVisible();
  await expect(page.getByText('Versión preliminar probada').first()).toBeVisible();
  await foto(page, 'presentacion');
  await crearParticipanteYEntrar(page);
  for (const m of archivo.misiones) await expect(page.getByRole('heading', { name: `${m.numero}. ${m.titulo}` })).toBeVisible();
  await expect(page.locator('.modulo', { hasText: 'Ley de senos' }).getByText('Versión preliminar probada')).toBeVisible();
});
