import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { ArchivoActividades } from '../src/contenido/tipos';
const PITAGORAS = (JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades).misiones[0];
import { conRedSimulada, continuar, crearParticipanteYEntrar, desbloquearPanel, esperarGuardado, foto, geogebraLocalDisponible, irASeccion, resolverEjercicios } from './ayudas';

test.beforeEach(async ({ context }) => {
  await conRedSimulada(context);
});

test('el código de investigación y una credencial falsa no permiten entrar', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText(/Modo demostración/)).toBeVisible();
  await page.getByRole('link', { name: 'Entrar con mi credencial' }).click();
  const campo = page.getByLabel(/Credencial de acceso/);
  // El código de investigación (seudónimo) no es una credencial
  await campo.fill('DEMO-01');
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  await campo.fill('ABCD-EFGH-JKMN');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText(/no corresponde a ningún participante/)).toBeVisible({ timeout: 30_000 });
});

test('misión completa de Pitágoras en tres partes, con video, GeoGebra, simulación y panel docente', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./#/mision/pitagoras');
  await expect(page.getByText(/irás directamente a la actividad/)).toBeVisible();
  await crearParticipanteYEntrar(page);
  await expect(page.getByRole('heading', { name: '1. Situación' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Parte 1 de 3: La situación y una primera idea')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a Classroom' })).toHaveAttribute('href', 'https://classroom.google.com/');

  // ---------- Parte 1 ----------
  await page.getByLabel(/¿Qué se pregunta\?/).fill('Si la escalera llega hasta el aviso');
  await page.getByLabel('La escalera mide 7 m: lo necesito').check();
  await page.getByLabel('La base queda a 2 m de la pared: lo necesito').check();
  await page.getByLabel('El aviso está a 6,8 m de altura: lo necesito').check();
  await page.getByLabel('La pared mide 8,5 m de alto: no lo necesito').check();
  await page.getByLabel(/¿Por qué no necesitas ese dato\?/).fill('La altura de la pared no cambia el triángulo');
  await foto(page, '01-situacion');
  await continuar(page);

  await page.getByLabel('Disminuye').check();
  await page.getByLabel('¿Por qué piensas eso?').fill('Porque la escalera queda más inclinada');
  await continuar(page);

  await expect(page.getByRole('button', { name: 'Ver el video' })).toBeDisabled();
  await page.getByLabel(/existe una relación fija entre las tres longitudes/).fill('Creo que la escalera es la suma de las otras dos');
  await page.getByRole('button', { name: 'Ver el video' }).click();
  const reproductor = page.frameLocator('iframe[title="Teorema de Pitágoras: introducción"]');
  await expect(reproductor.getByText(/Video configurado: XfVWlO3sRw0/)).toBeVisible();
  await expect(page.getByText(/«Teorema de Pitágoras \| Introducción», canal Matemáticas profe Alex/)).toBeVisible();
  await page.getByRole('button', { name: 'No puedo ver el video: leer la explicación' }).click();
  await expect(page.getByText(/√13 ≈ 3,61 m/).first()).toBeVisible();
  await page.getByLabel('Las dos cosas').check();
  await page.getByLabel('El lado más corto').check();
  await expect(page.getByText(/compara la longitud de c/)).toBeVisible();
  await page.getByLabel('El lado opuesto al ángulo recto').check();
  await page.getByLabel('Cuando el triángulo tiene un ángulo de 90°').check();
  await page.getByRole('radio', { name: '5 m²', exact: true }).check();
  await expect(page.getByText(/5 es la suma de los lados/)).toBeVisible();
  await page.getByRole('radio', { name: '13 m²', exact: true }).check();
  await expect(page.getByText(/4 \+ 9 = 13 m²/).first()).toBeVisible();
  await page.getByLabel(/cómo reconoces cuál es la hipotenusa/).fill('Es el lado que está frente al ángulo recto');
  await foto(page, '02-video');
  await continuar(page);

  // Pausa entre partes
  await expect(page.getByRole('heading', { name: 'Terminaste la parte 1 de 3' })).toBeVisible();
  await foto(page, '03-pausa');
  await page.getByRole('button', { name: 'Continuar con la parte 2' }).click();

  // ---------- Parte 2: GeoGebra ----------
  await expect(page.getByRole('heading', { name: '4. Exploración' })).toBeVisible();
  if (geogebraLocalDisponible) {
    await expect(page.locator('[data-estado-geogebra="listo"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-estado-geogebra] canvas').first()).toBeVisible();
  }
  for (const [a, b, c] of [['3', '5', '5,83'], ['2', '3', '3,61'], ['4,5', '2,5', '5,15']]) {
    await page.getByLabel('a (m)').fill(a);
    await page.getByLabel('b (m)').fill(b);
    await page.getByLabel('c (m)').fill(c);
    await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  }
  await expect(page.getByRole('cell', { name: '34,00' }).first()).toBeVisible();
  await page.getByLabel(/al aumentar a, ¿qué le pasa a c\?/).fill('c aumenta, pero menos que a');
  await page.getByLabel(/¿Lograste que c fuera más corta/).fill('No, c siempre es el lado más largo');
  await page.getByLabel(/¿Qué relación observas entre a² \+ b² y c²/).fill('a² + b² siempre es igual a c²');
  await expect(page.getByText(/Tu predicción fue:/)).toContainText('Disminuye');
  await page.getByLabel(/¿Se cumplió tu predicción\?/).fill('Sí: al alejar la base, la altura baja');
  await foto(page, '04-exploracion-geogebra');
  await continuar(page);
  await resolverEjercicios(page, PITAGORAS);
  await continuar(page);
  await expect(page.getByRole('heading', { name: 'Terminaste la parte 2 de 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar con la parte 3' }).click();

  // ---------- Parte 3 ----------
  await page.getByLabel(/O describe tu esquema/).fill('Triángulo rectángulo: la escalera de 7 m es la hipotenusa, base 2 m, altura h');
  await page.getByLabel('Altura que alcanza la escalera', { exact: true }).fill('7,28');
  await page.getByRole('combobox', { name: 'Unidad' }).first().selectOption('m');
  await page.getByLabel('No alcanza').check();
  await page.getByRole('button', { name: 'Revisar la parte A' }).click();
  await expect(page.getByText(/¿la escalera es un cateto o es el lado opuesto al ángulo recto\?/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver pista 1 de 3' }).first().click();
  await page.getByLabel('Altura que alcanza la escalera', { exact: true }).fill('6,71');
  await page.getByRole('button', { name: 'Revisar la parte A' }).click();
  await expect(page.getByText(/Tu decisión es coherente/)).toBeVisible();
  await page.getByLabel('Distancia máxima de la base a la pared').fill('1,7');
  await page.getByRole('combobox', { name: 'Unidad' }).nth(1).selectOption('m');
  await page.getByRole('button', { name: 'Revisar la parte B' }).click();
  await expect(page.getByText(/Revisa el redondeo/)).toBeVisible();
  await page.getByLabel('Distancia máxima de la base a la pared').fill('1,66');
  await page.getByRole('button', { name: 'Revisar la parte B' }).click();
  await expect(page.getByText(/Tu valor es coherente con la situación/)).toBeVisible();
  await page.getByLabel(PITAGORAS.preguntaInterpretacion).fill('Que no alcanza: aunque falte poco, el aviso queda fuera de alcance');
  await page.getByLabel(/qué le recomendarías/).fill('Con la base a 2 m faltan unos 9 cm: hay que acercar la base a 1,66 m o usar una escalera más larga');
  await foto(page, '05-problema');
  await continuar(page);

  await page.getByLabel(/¿Por qué el procedimiento que usaste es pertinente/).fill('Hay un ángulo recto entre la pared y el suelo, y la escalera es la hipotenusa');
  await continuar(page);

  // Comprobación con simulación
  await expect(page.getByText(/2² \+ 6,71² =/)).toBeVisible();
  const deslizador = page.getByLabel(/Distancia de la base a la pared/);
  await expect(page.getByText('no alcanza el aviso')).toBeVisible();
  await deslizador.fill('1.66');
  await expect(page.getByText('alcanza el aviso', { exact: true })).toBeVisible();
  await page.getByLabel(/¿Qué muestra la simulación/).fill('Con la base a 1,66 m la escalera llega justo al aviso: confirma mi cálculo');
  await page.getByLabel(/Comprobé que \(base\)²/).check();
  await foto(page, '06-comprobacion-simulacion');
  await continuar(page);

  await page.getByLabel(/¿Qué comprendiste/).fill('Que la hipotenusa es siempre el lado mayor');
  await page.getByLabel(/¿Qué revisaste o corregiste/).fill('Corregí la parte A y el redondeo de la B');
  await page.getByLabel(/¿Por qué hiciste esa revisión/).fill('Mi primer valor era mayor que la escalera');
  await page.getByLabel(PITAGORAS.transferencia.pregunta).fill('Calcularía la diagonal del hueco del mueble con Pitágoras y la compararía con 1,4 m');
  await page.getByRole('link', { name: 'Terminar la misión' }).click();
  await expect(page.getByText('9 de 9 pasos completos')).toBeVisible();
  await esperarGuardado(page);
  await foto(page, '07-tablero');

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar respaldo cifrado' }).click();
  const ruta = (await (await descarga).path())!;
  expect(readFileSync(ruta, 'utf8')).not.toContain('ángulo recto');
  await page.getByRole('button', { name: 'Guardar y salir' }).click();

  // Panel docente
  await desbloquearPanel(page);
  await page.getByRole('button', { name: 'Leer las respuestas guardadas en este equipo' }).click();
  await page.getByRole('row', { name: /DEMO-01/ }).getByRole('button', { name: 'Ver' }).click();
  await expect(page.getByText(/min entre inicio y cierre/).first()).toBeVisible();
  await page.getByText('3. Video').click();
  await expect(page.getByText('El lado más corto → El lado opuesto al ángulo recto')).toBeVisible();
  await expect(page.getByText('5 m² → 13 m²')).toBeVisible();
  await page.getByText('6. Problema').click();
  await expect(page.getByText(/acercar la base a 1,66 m/)).toBeVisible();
  await page.getByText('8. Comprobación').click();
  await expect(page.getByText(/llega justo al aviso/)).toBeVisible();
  await foto(page, '08-panel-respuestas');
});

test('el docente edita una actividad, registra el cambio y la deshabilita: su enlace deja de abrirla', async ({ page }) => {
  await desbloquearPanel(page);
  await irASeccion(page, 'Gestión de contenidos');
  await expect(page.getByText(/El video aún no está marcado como revisado/)).toBeVisible();
  await page.getByLabel('Dato «alturaObjetivo»').fill('6,5');
  await expect(page.getByText(/El valor 6,5 no aparece en el texto de la situación/)).toBeVisible();
  await page.getByLabel('Dato «alturaObjetivo»').fill('6,8');
  await page.getByLabel('Disponible para los estudiantes').uncheck();
  await expect(page.getByText(/La versión pasará de 1\.1 a 1\.2/)).toBeVisible();
  await page.getByLabel('Evidencia que motivó el cambio').fill('Ficticia: prueba del control de acceso');
  await page.getByLabel('Justificación del ajuste').fill('Ficticia: verificar que una misión deshabilitada no se abre');
  await page.getByRole('button', { name: 'Registrar cambio' }).click();
  await expect(page.getByRole('cell', { name: '1.1 → 1.2' })).toBeVisible();
  await foto(page, '09-editor');
  await page.getByRole('button', { name: 'Vista previa en este equipo' }).click();

  await page.goto('./#/mision/pitagoras');
  await crearParticipanteYEntrar(page);
  await expect(page.getByText(/no está habilitada todavía/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: '1. Situación' })).toHaveCount(0);
  // La ruta antigua también queda bloqueada
  await page.goto('./#/estudiante/pitagoras');
  await expect(page.getByText(/no está habilitada todavía/)).toBeVisible();
  // Y en el tablero no aparece el botón para abrirla
  await page.goto('./#/estudiante');
  const tarjeta = page.locator('.modulo', { hasText: '1. Pitágoras' });
  await expect(tarjeta.getByRole('link')).toHaveCount(0);
});

test('si GeoGebra no carga, aparece el explorador alternativo y la misión sigue', async ({ page, context }) => {
  await context.unrouteAll();
  await conRedSimulada(context, { geogebra: 'bloqueado' });
  await page.goto('./#/mision/pitagoras');
  await crearParticipanteYEntrar(page);
  await expect(page.getByRole('heading', { name: '1. Situación' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /Exploración/ }).click();
  await expect(page.getByText(/GeoGebra no cargó en este equipo/)).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Registrar esta medición' }).click();
  // Valores iniciales del explorador: a = 4, b = 6 → a² + b² = 52
  await expect(page.getByRole('cell', { name: '52,00' }).first()).toBeVisible();
});
