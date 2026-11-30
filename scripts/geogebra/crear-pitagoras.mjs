// Construye la construcción de Pitágoras DENTRO de GeoGebra y exporta el
// archivo .ggb generado por GeoGebra mismo (no se escribe el XML a mano).
//
// Uso (una sola vez, fuera de la plataforma):
//   1. npm install node-geogebra@1.3.2   (paquete oficial de GeoGebra Math Apps, uso no comercial)
//   2. Crear un enlace «GeoGebra» a node_modules/node-geogebra/geogebra-math-apps-bundle/GeoGebra
//      junto a crear-ggb.html y servir esa carpeta:  python3 -m http.server 4180
//   3. node scripts/geogebra/crear-pitagoras.mjs
// Resultado: pitagoras-catetos.ggb y una imagen de control. Copiar el .ggb a
// public/contenido/geogebra/.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const COMANDOS = [
  'a = Slider(1, 6, 0.1, 1, 200, false, true, false, false)',
  'b = Slider(1, 6, 0.1, 1, 200, false, true, false, false)',
  'SetValue(a, 3)',
  'SetValue(b, 5)',
  'O = (0, 0)',
  'A = (a, 0)',
  'B = (0, b)',
  'tri = Polygon({O, A, B})',
  'segA = Segment(O, A)',
  'segB = Segment(O, B)',
  'segC = Segment(A, B)',
  'c = Distance(A, B)',
  'recto = Angle(A, O, B)',
  'cuadA = Polygon({O, A, A + (0, -a), (0, -a)})',
  'cuadB = Polygon({O, B, (-b, b), (-b, 0)})',
  'cuadC = Polygon({B, A, A + (b, a), B + (b, a)})',
  'texto1 = Text("Hipotenusa c = " + c + " m", (12.5, 12), true, false)',
  'texto2 = Text("Área sobre a:  a² = " + a^2 + " m²", (12.5, 10.6), true, false)',
  'texto3 = Text("Área sobre b:  b² = " + b^2 + " m²", (12.5, 9.6), true, false)',
  'texto4 = Text("a² + b² = " + (a^2 + b^2) + " m²", (12.5, 8.2), true, false)',
  'texto5 = Text("Área sobre c:  c² = " + c^2 + " m²", (12.5, 7.2), true, false)',
  'etqA = Text("a", Midpoint(O, A) + (0, 0.35), true, false)',
  'etqB = Text("b", Midpoint(O, B) + (0.25, 0), true, false)',
  'etqC = Text("c", Midpoint(A, B) + (0.3, 0.3), true, false)',
  'areaA = Text("a²", Centroid(cuadA) + (-0.25, 0), true, false)',
  'areaB = Text("b²", Centroid(cuadB) + (-0.25, 0), true, false)',
  'areaC = Text("c²", Centroid(cuadC) + (-0.25, 0), true, false)',
];
const ESTILO = [
  'ShowAxes(false)', 'ShowGrid(false)',
  'ZoomIn(-7, -6.5, 20, 12.5)',
  'SetColor(tri, "#e6eef6")', 'SetFilling(tri, 0.6)',
  'SetColor(cuadA, "#1f4e79")', 'SetFilling(cuadA, 0.22)',
  'SetColor(cuadB, "#1e6b45")', 'SetFilling(cuadB, 0.22)',
  'SetColor(cuadC, "#b5651d")', 'SetFilling(cuadC, 0.22)',
  'SetColor(segA, "#1f4e79")', 'SetLineThickness(segA, 7)',
  'SetColor(segB, "#1e6b45")', 'SetLineThickness(segB, 7)',
  'SetColor(segC, "#b5651d")', 'SetLineThickness(segC, 8)',
  'ShowLabel(segA, false)', 'ShowLabel(segB, false)', 'ShowLabel(segC, false)',
  'SetColor(texto2, "#1f4e79")', 'SetColor(texto3, "#1e6b45")', 'SetColor(texto5, "#b5651d")', 'SetColor(texto1, "#b5651d")',
  'SetColor(etqA, "#1f4e79")', 'SetColor(etqB, "#1e6b45")', 'SetColor(etqC, "#b5651d")',
  'SetColor(areaA, "#1f4e79")', 'SetColor(areaB, "#1e6b45")', 'SetColor(areaC, "#b5651d")',
  'SetFixed(etqA, true)', 'SetFixed(etqB, true)', 'SetFixed(etqC, true)', 'SetFixed(areaA, true)', 'SetFixed(areaB, true)', 'SetFixed(areaC, true)',
  'SetCaption(a, "Cateto a")', 'SetLabelMode(a, 9)',
  'SetCaption(b, "Cateto b")', 'SetLabelMode(b, 9)',
  'ShowLabel(O, false)', 'ShowLabel(A, false)', 'ShowLabel(B, false)',
  'ShowLabel(tri, false)', 'ShowLabel(cuadA, false)', 'ShowLabel(cuadB, false)', 'ShowLabel(cuadC, false)',
  'ShowLabel(recto, false)', 'SetColor(recto, "#1d2430")',
  'SetFixed(O, true)',
  'SetFixed(texto1, true)', 'SetFixed(texto2, true)', 'SetFixed(texto3, true)', 'SetFixed(texto4, true)', 'SetFixed(texto5, true)',
  'SetCoords(a, 40, 40)', 'SetCoords(b, 40, 90)',
];

const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const pagina = await navegador.newPage({ viewport: { width: 1000, height: 760 } });
pagina.on('console', (m) => m.type() === 'error' && console.log('consola:', m.text().slice(0, 200)));
await pagina.addInitScript((c) => { window.COMANDOS = c; }, [...COMANDOS, ...ESTILO]);
await pagina.goto('http://localhost:4180/crear-ggb.html');
await pagina.waitForFunction(() => window.listo === true, null, { timeout: 120000 });
const errores = await pagina.evaluate(() => window.errores);
console.log('Comandos con error:', errores);
// Verificación dentro de GeoGebra: c² = a² + b² en varias posiciones
const verif = await pagina.evaluate(() => {
  const api = window.api; const r = [];
  for (const [x, y] of [[2, 3], [1, 6], [4.5, 2.5], [6, 6]]) {
    api.setValue('a', x); api.setValue('b', y);
    r.push({ a: x, b: y, c: api.getValue('c'), c2: api.getValue('c')**2, suma: x*x + y*y });
  }
  api.setValue('a', 3); api.setValue('b', 5);
  return r;
});
console.log(JSON.stringify(verif));
const b64 = await pagina.evaluate(() => window.api.getBase64());
writeFileSync('pitagoras-catetos.ggb', Buffer.from(b64, 'base64'));
await pagina.screenshot({ path: 'pitagoras-catetos.png' });
const version = await pagina.evaluate(() => window.api.getVersion());
console.log('Versión de GeoGebra:', version, 'tamaño .ggb:', Buffer.from(b64, 'base64').length);
await navegador.close();
