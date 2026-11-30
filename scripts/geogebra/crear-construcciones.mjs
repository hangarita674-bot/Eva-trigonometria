// Construye las construcciones de las misiones 2, 3 y 4 DENTRO de GeoGebra y
// exporta los .ggb que genera GeoGebra mismo (no se escribe el XML a mano).
// Después verifica, dentro de GeoGebra, los valores en varias posiciones.
//
// Uso (una sola vez, fuera de la plataforma): igual que crear-pitagoras.mjs.
//   node scripts/geogebra/crear-construcciones.mjs <carpeta-de-salida>
// Copiar los .ggb a public/contenido/geogebra/.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const salida = process.argv[2] ?? '.';
const AZUL = '#1f4e79', VERDE = '#1e6b45', NARANJA = '#b5651d', OSCURO = '#1d2430';
const desliz = (n, min, max, paso, ini, cap, x, y) => [
  `${n} = Slider(${min}, ${max}, ${paso}, 1, 220, false, true, false, false)`,
  `SetValue(${n}, ${ini})`, `SetCaption(${n}, "${cap}")`, `SetLabelMode(${n}, 9)`, `SetCoords(${n}, ${x}, ${y})`,
];
const fijo = (...xs) => xs.map((x) => `SetFixed(${x}, true)`);
const sinEtq = (...xs) => xs.map((x) => `ShowLabel(${x}, false)`);
const color = (x, c) => `SetColor(${x}, "${c}")`;

const rad = (g) => (g * Math.PI) / 180;

const CONSTRUCCIONES = {
  'senos-triangulo': {
    comandos: [
      ...desliz('angA', 20, 140, 1, 70, 'Ángulo A (°)', 40, 40),
      ...desliz('angB', 20, 140, 1, 55, 'Ángulo B (°)', 40, 90),
      ...desliz('ladoc', 3, 10, 0.1, 7, 'Lado c (m)', 40, 140),
      'VA = (0, 0)', 'VB = (ladoc, 0)',
      'VC = Intersect(Ray(VA, Rotate(VB, angA°, VA)), Ray(VB, Rotate(VA, -angB°, VB)))',
      'tri = Polygon({VA, VB, VC})',
      'sa = Segment(VB, VC)', 'sb = Segment(VA, VC)', 'sc = Segment(VA, VB)',
      'a = Distance(VB, VC)', 'b = Distance(VA, VC)',
      'angC = 180 - angA - angB',
      'arcA = Angle(VB, VA, VC)', 'arcB = Angle(VC, VB, VA)',
      'eA = Text("A", VA + (-0.5, -0.4), true, false)', 'eB = Text("B", VB + (0.2, -0.4), true, false)',
      'eC = Text("C", VC + (0, 0.3), true, false)',
      'ea = Text("a", Midpoint(VB, VC) + (0.25, 0.1), true, false)', 'eb = Text("b", Midpoint(VA, VC) + (-0.45, 0.1), true, false)',
      'ec = Text("c", Midpoint(VA, VB) + (0, -0.45), true, false)',
      't0 = Text(If(angA + angB < 180, "Ángulo C = 180° − A − B = " + angC + "°", "No se forma triángulo: A + B debe ser menor que 180°"), (11.2, 9.4), true, false)',
      't1 = Text(If(angA + angB < 180, "a = " + a + " m      a / sen A = " + (a / sin(angA°)), ""), (11.2, 8.2), true, false)',
      't2 = Text(If(angA + angB < 180, "b = " + b + " m      b / sen B = " + (b / sin(angB°)), ""), (11.2, 7.2), true, false)',
      't3 = Text(If(angA + angB < 180, "c = " + ladoc + " m      c / sen C = " + (ladoc / sin(angC°)), ""), (11.2, 6.2), true, false)',
    ],
    estilo: [
      'ShowAxes(false)', 'ShowGrid(false)', 'ZoomIn(-2, -2, 22, 13)',
      color('tri', '#e6eef6'), 'SetFilling(tri, 0.5)',
      color('sa', AZUL), 'SetLineThickness(sa, 7)', color('sb', VERDE), 'SetLineThickness(sb, 7)', color('sc', NARANJA), 'SetLineThickness(sc, 7)',
      color('arcA', AZUL), color('arcB', VERDE), color('ea', AZUL), color('eb', VERDE), color('ec', NARANJA),
      color('eA', AZUL), color('eB', VERDE), color('t1', AZUL), color('t2', VERDE), color('t3', NARANJA), color('t0', OSCURO),
      ...sinEtq('VA', 'VB', 'VC', 'tri', 'sa', 'sb', 'sc', 'arcA', 'arcB'),
      ...fijo('VA', 'eA', 'eB', 'eC', 'ea', 'eb', 'ec', 't0', 't1', 't2', 't3'),
    ],
    verificar: async (api) => {
      const r = [];
      for (const [A, B, c] of [[70, 55, 7], [40, 65, 5], [100, 30, 8], [30, 30, 6]]) {
        api.setValue('angA', A); api.setValue('angB', B); api.setValue('ladoc', c);
        const a = api.getValue('a'), b = api.getValue('b');
        const C = 180 - A - B;
        const k = c / Math.sin(rad(C));
        r.push({ A, B, c, a, b, ok: Math.abs(a - k * Math.sin(rad(A))) < 1e-9 && Math.abs(b - k * Math.sin(rad(B))) < 1e-9 });
      }
      api.setValue('angA', 100); api.setValue('angB', 90);
      r.push({ A: 100, B: 90, definido: api.isDefined('VC'), ok: !api.isDefined('VC') });
      api.setValue('angA', 70); api.setValue('angB', 55); api.setValue('ladoc', 7);
      return r;
    },
  },
  'cosenos-angulo': {
    comandos: [
      ...desliz('la', 2, 9, 0.1, 4, 'Lado a (m)', 40, 40),
      ...desliz('lb', 2, 9, 0.1, 6, 'Lado b (m)', 40, 90),
      ...desliz('theta', 10, 170, 1, 60, 'Ángulo θ (°)', 40, 140),
      'O = (0, 0)', 'P = (la, 0)', 'Q = Rotate((lb, 0), theta°, O)',
      'tri = Polygon({O, P, Q})', 'sa = Segment(O, P)', 'sb = Segment(O, Q)', 'sc = Segment(P, Q)',
      'c = Distance(P, Q)', 'arco = Angle(P, O, Q)',
      'ea = Text("a", Midpoint(O, P) + (0, -0.45), true, false)', 'eb = Text("b", Midpoint(O, Q) + (-0.45, 0.1), true, false)',
      'ec = Text("c", Midpoint(P, Q) + (0.25, 0.2), true, false)', 'et = Text("θ", O + (0.9, 0.25), true, false)',
      't1 = Text("c = " + c + " m      c² = " + c^2, (11.5, 9.4), true, false)',
      't2 = Text("a² + b² = " + (la^2 + lb^2), (11.5, 8.4), true, false)',
      't3 = Text("2ab·cos θ = " + (2 la lb cos(theta°)), (11.5, 7.4), true, false)',
      't4 = Text("a² + b² − 2ab·cos θ = " + (la^2 + lb^2 - 2 la lb cos(theta°)), (11.5, 6.4), true, false)',
    ],
    estilo: [
      'ShowAxes(false)', 'ShowGrid(false)', 'ZoomIn(-9.5, -1.5, 22, 11)',
      color('tri', '#e6eef6'), 'SetFilling(tri, 0.5)',
      color('sa', AZUL), 'SetLineThickness(sa, 7)', color('sb', VERDE), 'SetLineThickness(sb, 7)', color('sc', NARANJA), 'SetLineThickness(sc, 8)',
      color('arco', OSCURO), color('ea', AZUL), color('eb', VERDE), color('ec', NARANJA),
      color('t1', NARANJA), color('t2', OSCURO), color('t3', OSCURO), color('t4', NARANJA),
      ...sinEtq('O', 'P', 'Q', 'tri', 'sa', 'sb', 'sc', 'arco'),
      ...fijo('O', 'ea', 'eb', 'ec', 'et', 't1', 't2', 't3', 't4'),
    ],
    verificar: async (api) => {
      const r = [];
      for (const [a, b, t] of [[4, 6, 60], [5, 7, 90], [3, 8, 120], [9, 2, 30]]) {
        api.setValue('la', a); api.setValue('lb', b); api.setValue('theta', t);
        const c = api.getValue('c');
        r.push({ a, b, t, c, ok: Math.abs(c * c - (a * a + b * b - 2 * a * b * Math.cos(rad(t)))) < 1e-9 });
      }
      api.setValue('la', 4); api.setValue('lb', 6); api.setValue('theta', 60);
      return r;
    },
  },
  'heron-lados': {
    comandos: [
      ...desliz('la', 1, 10, 0.1, 5, 'Lado a (m)', 40, 40),
      ...desliz('lb', 1, 10, 0.1, 6, 'Lado b (m)', 40, 90),
      ...desliz('lc', 1, 10, 0.1, 9, 'Lado c (m)', 40, 140),
      'valido = la < lb + lc && lb < la + lc && lc < la + lb',
      's = (la + lb + lc) / 2',
      'xq = (lb^2 - la^2 + lc^2) / (2 lc)',
      'V1 = (0, 0)', 'V2 = (lc, 0)', 'V3 = If(valido, (xq, sqrt(lb^2 - xq^2)))',
      'tri = Polygon({V1, V2, V3})', 'sa = Segment(V2, V3)', 'sb = Segment(V1, V3)', 'sc = Segment(V1, V2)',
      'area = If(valido, sqrt(s (s - la) (s - lb) (s - lc)), 0)',
      'ea = Text("a", Midpoint(V2, V3) + (0.25, 0.1), true, false)', 'eb = Text("b", Midpoint(V1, V3) + (-0.45, 0.1), true, false)',
      'ec = Text("c", Midpoint(V1, V2) + (0, -0.45), true, false)',
      't1 = Text("Semiperímetro s = (a + b + c) / 2 = " + s, (11.5, 9.4), true, false)',
      't2 = Text(If(valido, "s − a = " + (s - la) + "   s − b = " + (s - lb) + "   s − c = " + (s - lc), "No se forma triángulo: cada lado debe ser menor que la suma de los otros dos"), (11.5, 8.4), true, false)',
      't3 = Text(If(valido, "Área = √(s(s − a)(s − b)(s − c)) = " + area + " m²", ""), (11.5, 7.4), true, false)',
    ],
    estilo: [
      'ShowAxes(false)', 'ShowGrid(false)', 'ZoomIn(-1.5, -1.5, 26, 11)',
      color('tri', '#e6eef6'), 'SetFilling(tri, 0.5)',
      color('sa', AZUL), 'SetLineThickness(sa, 7)', color('sb', VERDE), 'SetLineThickness(sb, 7)', color('sc', NARANJA), 'SetLineThickness(sc, 7)',
      color('ea', AZUL), color('eb', VERDE), color('ec', NARANJA), color('t1', OSCURO), color('t2', OSCURO), color('t3', NARANJA),
      ...sinEtq('V1', 'V2', 'V3', 'tri', 'sa', 'sb', 'sc', 'valido', 'area', 's', 'xq'),
      'SetVisibleInView(valido, 1, false)',
      ...fijo('V1', 'ea', 'eb', 'ec', 't1', 't2', 't3'),
    ],
    verificar: async (api) => {
      const heron = (a, b, c) => { const s = (a + b + c) / 2; return Math.sqrt(s * (s - a) * (s - b) * (s - c)); };
      const r = [];
      for (const [a, b, c] of [[5, 6, 9], [3, 4, 5], [7, 7, 7], [4, 6.5, 8.2]]) {
        api.setValue('la', a); api.setValue('lb', b); api.setValue('lc', c);
        const area = api.getValue('area');
        // el polígono de GeoGebra debe tener la misma área que Herón
        r.push({ a, b, c, area, poligono: api.getValue('tri'), ok: Math.abs(area - heron(a, b, c)) < 1e-9 && Math.abs(api.getValue('tri') - heron(a, b, c)) < 1e-9 });
      }
      api.setValue('la', 2); api.setValue('lb', 5); api.setValue('lc', 9);
      r.push({ a: 2, b: 5, c: 9, valido: api.getValue('valido'), ok: api.getValue('valido') === 0 && !api.isDefined('V3') });
      api.setValue('la', 5); api.setValue('lb', 6); api.setValue('lc', 9);
      return r;
    },
  },
};

const navegador = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' });
let fallos = 0;
for (const [nombre, def] of Object.entries(CONSTRUCCIONES)) {
  const pagina = await navegador.newPage({ viewport: { width: 1000, height: 760 } });
  await pagina.addInitScript((c) => { window.COMANDOS = c; }, [...def.comandos, ...def.estilo]);
  await pagina.goto('http://localhost:4180/crear-ggb.html');
  await pagina.waitForFunction(() => window.listo === true, null, { timeout: 120000 });
  const errores = await pagina.evaluate(() => window.errores);
  const verif = await pagina.evaluate(`(() => { const rad = (g) => (g * Math.PI) / 180; return (${def.verificar.toString()})(window.api); })()`);
  const ok = verif.every((v) => v.ok);
  if (!ok) fallos++;
  console.log(`\n${nombre}: comandos que GeoGebra informó como no evaluados:`, errores);
  console.log(`${nombre}: verificación ${ok ? 'CORRECTA' : 'CON ERRORES'}`, JSON.stringify(verif));
  const b64 = await pagina.evaluate(() => window.api.getBase64());
  writeFileSync(join(salida, `${nombre}.ggb`), Buffer.from(b64, 'base64'));
  await pagina.waitForTimeout(500);
  await pagina.screenshot({ path: join(salida, `${nombre}.png`) });
  await pagina.close();
}
await navegador.close();
process.exit(fallos ? 1 : 0);
