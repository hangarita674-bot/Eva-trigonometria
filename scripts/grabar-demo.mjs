// Graba un recorrido completo de la misión de Pitágoras (datos ficticios).
// Requiere: compilación en dist/ servida en http://localhost:4173 y el paquete local de GeoGebra.
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const BASE = 'http://localhost:4173/';
const PAQUETE = process.env.GGB_PAQUETE;
const cred = JSON.parse(readFileSync('src/contenido/demo/credenciales-ficticias.json', 'utf8')).find((c) => c.codigo === 'TA-02').credencial;
const TIPOS = { '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.html': 'text/html' };

const nav = await chromium.launch({ executablePath: process.env.CHROME_PATH, slowMo: 120 });
const ctx = await nav.newContext({ baseURL: BASE, viewport: { width: 1280, height: 760 }, locale: 'es-CO', recordVideo: { dir: 'resultados/video', size: { width: 1280, height: 760 } } });
await ctx.route(/https:\/\/(www\.)?geogebra\.org\/.*/, async (r) => {
  const u = new URL(r.request().url());
  let f = u.pathname === '/apps/deployggb.js' ? join(PAQUETE, 'deployggb.js') : (u.pathname.match(/^\/apps\/[\d.]+\/(.*)$/) ? join(PAQUETE, 'HTML5/5.0', u.pathname.match(/^\/apps\/[\d.]+\/(.*)$/)[1]) : null);
  if (f && existsSync(f)) return r.fulfill({ body: readFileSync(f), headers: { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' } });
  return r.fulfill({ status: 404, body: '' });
});
await ctx.route(/youtube-nocookie\.com\/embed\/.*/, (r) => r.fulfill({ contentType: 'text/html', body: '<html><body style="margin:0;display:grid;place-items:center;height:100vh;background:#0f1720;color:#fff;font:18px sans-serif;text-align:center"><div>Aquí se reproduce el video de YouTube<br><small>«Teorema de Pitágoras | Introducción» · Matemáticas profe Alex</small><br><small style="opacity:.7">(sustituto: el entorno de grabación no tiene acceso a YouTube)</small></div></body></html>' }));

const p = await ctx.newPage();
const pausa = (ms) => p.waitForTimeout(ms);
async function rotulo(texto) {
  await p.evaluate((t) => {
    let d = document.getElementById('rotulo-demo');
    if (!d) {
      d = document.createElement('div');
      d.id = 'rotulo-demo';
      d.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:rgba(22,58,91,.95);color:#fff;padding:10px 18px;border-radius:10px;font:600 17px sans-serif;z-index:9999;max-width:90%;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.25)';
      document.body.appendChild(d);
    }
    d.textContent = t;
  }, texto);
  await pausa(1800);
}
const escribir = async (loc, txt) => { await loc.click(); await loc.pressSequentially(txt, { delay: 18 }); };
const seguir = () => p.getByRole('button', { name: /Guardar y (continuar|terminar la parte)/ }).click();

await p.goto('./#/mision/pitagoras');
await rotulo('El estudiante abre el enlace de la misión publicado en Classroom');
await p.getByLabel(/Credencial de acceso/).fill(cred);
await p.getByRole('button', { name: 'Entrar' }).click();
await p.getByRole('heading', { name: '1. Situación' }).waitFor({ timeout: 30000 });
await rotulo('Parte 1 · Situación: identificar qué se pregunta y qué datos se necesitan');
await escribir(p.getByLabel(/¿Qué se pregunta\?/), 'Si la escalera llega a la altura del aviso');
for (const l of ['La escalera mide 7 m: lo necesito', 'La base queda a 2 m de la pared: lo necesito', 'El aviso está a 6,8 m de altura: lo necesito', 'La pared mide 8,5 m de alto: no lo necesito']) await p.getByLabel(l).check();
await escribir(p.getByLabel(/¿Por qué no necesitas ese dato\?/), 'La altura de la pared no cambia el triángulo');
await seguir();
await rotulo('Predicción antes de calcular');
await p.getByLabel('Disminuye').check();
await escribir(p.getByLabel('¿Por qué piensas eso?'), 'La escalera queda más inclinada');
await seguir();
await rotulo('Video: primero una pregunta que despierta la curiosidad');
await escribir(p.getByLabel(/existe una relación fija/), 'Tal vez la escalera es la suma de las otras dos');
await p.getByRole('button', { name: 'Ver la explicación' }).click();
await pausa(1500);
await rotulo('El video está acompañado de una explicación en texto');
await p.getByRole('button', { name: 'No puedo ver el video: leer la explicación' }).click();
await p.mouse.wheel(0, 500); await pausa(1500);
await p.getByLabel('Las dos cosas').check();
await rotulo('Comprensión: retroalimentación que explica el error, sin puntos');
await p.getByRole('radio', { name: 'El lado más corto' }).check(); await pausa(1800);
await p.getByRole('radio', { name: 'El lado opuesto al ángulo recto' }).check();
await p.getByRole('radio', { name: 'Cuando el triángulo tiene un ángulo de 90°' }).check();
await p.getByRole('radio', { name: '25 m²' }).check(); await pausa(1800);
await p.getByRole('radio', { name: '13 m²', exact: true }).check();
await escribir(p.getByLabel(/cómo reconoces cuál es la hipotenusa/), 'Es el lado frente al ángulo recto');
await seguir();
await rotulo('Pausa: la parte 1 terminó y puede retomarse en otra sesión');
await pausa(1500);
await p.getByRole('button', { name: 'Continuar con la parte 2' }).click();
await rotulo('Parte 2 · Exploración en GeoGebra: modificar los catetos y observar la hipotenusa');
await p.locator('[data-estado-geogebra="listo"]').waitFor({ timeout: 60000 });
const canvas = p.locator('[data-estado-geogebra] canvas').first();
await canvas.scrollIntoViewIfNeeded();
const caja = await canvas.boundingBox();
if (caja) {
  const k = caja.width / 900;
  const y = caja.y + 49 * k;
  await p.mouse.move(caja.x + 120 * k, y); await p.mouse.down();
  for (let x = 120; x <= 230; x += 10) await p.mouse.move(caja.x + x * k, y);
  await p.mouse.up(); await pausa(1200);
  await p.mouse.move(caja.x + 200 * k, y); await p.mouse.down();
  for (let x = 200; x >= 80; x -= 10) await p.mouse.move(caja.x + x * k, y);
  await p.mouse.up();
}
await pausa(1500);
await rotulo('El estudiante anota lo que observa; la plataforma calcula a² + b² y c²');
for (const [a, b, c] of [['3', '5', '5,83'], ['2', '3', '3,61'], ['4,5', '2,5', '5,15']]) {
  await p.getByLabel('a (m)').fill(a); await p.getByLabel('b (m)').fill(b); await p.getByLabel('c (m)').fill(c);
  await p.getByRole('button', { name: 'Registrar', exact: true }).click();
}
await escribir(p.getByLabel(/al aumentar a, ¿qué le pasa a c\?/), 'c aumenta, pero menos que a');
await escribir(p.getByLabel(/¿Lograste que c fuera más corta/), 'No: c siempre es el lado más largo');
await escribir(p.getByLabel(/¿Qué relación observas entre a²/), 'a² + b² es igual a c²');
await rotulo('Simulación: contrastar la predicción moviendo la base de la escalera');
await p.getByLabel(/Distancia de la base a la pared/).fill('4');
await pausa(1200);
await escribir(p.getByLabel(/¿Se cumplió tu predicción\?/), 'Sí: al alejar la base, la altura baja');
await seguir();
await p.getByRole('button', { name: 'Continuar con la parte 3' }).click();
await rotulo('Parte 3 · Problema: un error frecuente recibe una pista comprensible');
await escribir(p.getByLabel(/O describe tu esquema/), 'La escalera de 7 m es la hipotenusa; base 2 m; altura h');
await p.getByLabel('Altura que alcanza la escalera').fill('7,28');
await p.getByRole('combobox', { name: 'Unidad' }).first().selectOption('m');
await p.getByLabel('No alcanza').check();
await p.getByRole('button', { name: 'Revisar la parte A' }).click(); await pausa(2200);
await p.getByRole('button', { name: 'Ver pista 1 de 3' }).first().click(); await pausa(1500);
await p.getByLabel('Altura que alcanza la escalera').fill('6,71');
await p.getByRole('button', { name: 'Revisar la parte A' }).click(); await pausa(1800);
await p.getByLabel('Distancia máxima de la base a la pared').fill('1,66');
await p.getByRole('combobox', { name: 'Unidad' }).nth(1).selectOption('m');
await p.getByRole('button', { name: 'Revisar la parte B' }).click(); await pausa(1500);
await rotulo('Decisión matemática: una recomendación argumentada con los resultados');
await escribir(p.getByLabel(/qué le recomendarías/), 'Con la base a 2 m faltan unos 9 cm: hay que acercarla a 1,66 m');
await seguir();
await rotulo('Justificación del procedimiento (la revisa la docente; no hay calificación automática)');
await escribir(p.getByLabel(/es pertinente para esta situación/), 'Hay un ángulo recto entre la pared y el suelo');
await seguir();
await rotulo('Comprobación: cálculo inverso y simulación con el aviso a 6,8 m');
await pausa(1200);
const desl = p.getByLabel(/Distancia de la base a la pared/);
await desl.scrollIntoViewIfNeeded(); await pausa(1500);
await desl.fill('1.66'); await pausa(1800);
await escribir(p.getByLabel(/¿Qué muestra la simulación/), 'Con 1,66 m llega justo al aviso: confirma mi cálculo');
await p.getByLabel(/Comprobé que \(base\)²/).check();
await seguir();
await rotulo('Reflexión final');
await escribir(p.getByLabel(/¿Qué comprendiste/), 'La hipotenusa es siempre el lado mayor');
await escribir(p.getByLabel(/¿Qué revisaste o corregiste/), 'Corregí la parte A');
await escribir(p.getByLabel(/¿Por qué hiciste esa revisión/), 'Mi primer valor era mayor que la escalera');
await p.getByRole('link', { name: 'Terminar la misión' }).click();
await rotulo('Misión terminada: avance por partes y respaldo cifrado');
await pausa(2000);
await p.getByRole('button', { name: 'Guardar y salir' }).click();
await p.goto('./#/docente');
await rotulo('Panel docente: evidencias por paso, intentos y tiempos por parte');
await p.getByRole('button', { name: 'Cargar clave de demostración' }).click();
await p.getByText(/Clave de demostración cargada/).waitFor();
await p.getByLabel('Frase de paso').fill('demo solo para pruebas');
await p.getByRole('button', { name: 'Desbloquear' }).click();
await p.getByRole('button', { name: 'Leer las respuestas guardadas en este equipo' }).click({ timeout: 30000 });
await p.getByRole('row', { name: /TA-02/ }).getByRole('button', { name: 'Ver' }).click();
await pausa(1500);
await p.getByText('3. Video').click(); await pausa(1500);
await p.getByText('5. Problema').click(); await p.mouse.wheel(0, 600); await pausa(2500);
const video = p.video();
await ctx.close();
if (video) { await video.saveAs('resultados/demo-mision-pitagoras.webm'); console.log('video:', await video.path()); }
await nav.close();
console.log('grabado');
