// Genera docs/resultados-pruebas.md a partir de los informes JSON reales de
// Vitest (resultados/unitarias.json) y Playwright (resultados/navegador.json).
import { readFileSync, writeFileSync } from 'node:fs';

const u = JSON.parse(readFileSync('resultados/unitarias.json', 'utf8'));
const e = JSON.parse(readFileSync('resultados/navegador.json', 'utf8'));
const fecha = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' });

const lineas = [];
lineas.push('# Resultados de las pruebas automatizadas', '');
lineas.push(`Ejecución: ${fecha} (hora de Bogotá). Generado por \`scripts/informe-pruebas.mjs\` a partir de los informes de Vitest y Playwright: no se edita a mano.`, '');

const uTot = u.numTotalTests, uOk = u.numPassedTests, uFail = u.numFailedTests;
const casos = [];
const recorrer = (suite, ruta = []) => {
  for (const s of suite.suites ?? []) recorrer(s, [...ruta, s.title]);
  for (const sp of suite.specs ?? []) {
    for (const t of sp.tests ?? []) {
      const r = t.results?.at(-1) ?? {};
      const notas = (t.annotations ?? []).filter((a) => a.type === 'resultado').map((a) => a.description);
      casos.push({ archivo: sp.file, titulo: sp.title, estado: r.status ?? t.status, ms: r.duration ?? 0, notas });
    }
  }
};
for (const s of e.suites) recorrer(s);
const eOk = casos.filter((c) => c.estado === 'passed').length;
const eFail = casos.filter((c) => c.estado !== 'passed' && c.estado !== 'skipped').length;

lineas.push('## Resumen', '');
lineas.push('| Tipo | Pruebas | Correctas | Fallidas |', '|---|---|---|---|');
lineas.push(`| Unitarias y de contenido (Vitest) | ${uTot} | ${uOk} | ${uFail} |`);
lineas.push(`| En navegador Chrome (Playwright) | ${casos.length} | ${eOk} | ${eFail} |`, '');

lineas.push('## Pruebas en navegador', '');
lineas.push('| Archivo | Prueba | Resultado | Duración |', '|---|---|---|---|');
for (const c of casos) {
  lineas.push(`| ${c.archivo} | ${c.titulo}${c.notas.length ? ` (observado: ${c.notas.join('; ')})` : ''} | ${c.estado === 'passed' ? 'Correcta' : c.estado} | ${(c.ms / 1000).toFixed(1)} s |`);
}
lineas.push('');
lineas.push('## Pruebas unitarias y de contenido', '');
lineas.push('| Archivo | Pruebas | Correctas |', '|---|---|---|');
for (const f of u.testResults) {
  const n = f.assertionResults.length;
  const ok = f.assertionResults.filter((a) => a.status === 'passed').length;
  lineas.push(`| ${f.name.split('/app/')[1] ?? f.name} | ${n} | ${ok} |`);
}
lineas.push('');
lineas.push('## Condiciones y límites de estas pruebas', '');
lineas.push('- Navegador: Google Chrome en Linux, en el entorno de desarrollo. **No** se probó en los computadores del colegio.');
lineas.push('- El entorno no tiene acceso a YouTube ni a geogebra.org. GeoGebra se sirvió desde su paquete oficial (Math Apps 5.4.916.2) con el mismo código que en producción. El reproductor de YouTube se reemplazó por una página que lo indica: **la reproducción del video real no se probó**.');
lineas.push('- Datos: exclusivamente ficticios (credenciales de demostración).');
lineas.push('- Los tiempos por parte (15 a 25 min) son estimaciones de diseño. Las pruebas automáticas no los miden; se validan en el pilotaje.');
writeFileSync('docs/resultados-pruebas.md', lineas.join('\n') + '\n');
console.log(`Unitarias ${uOk}/${uTot} · Navegador ${eOk}/${casos.length}`);
