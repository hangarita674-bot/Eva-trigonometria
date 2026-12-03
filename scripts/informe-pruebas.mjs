// Genera el informe a partir de los JSON de Vitest y Playwright.
import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';

const leer = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));
const u = leer('resultados/unitarias.json');
const e = leer('resultados/navegador.json');
const fecha = new Date(e.stats?.startTime ?? Date.now()).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'short' });

const casos = [];
function recorrer(suite) {
  for (const hijo of suite.suites ?? []) recorrer(hijo);
  for (const caso of suite.specs ?? []) {
    for (const prueba of caso.tests ?? []) {
      const resultado = prueba.results?.at(-1);
      const estado = resultado?.status ?? prueba.outcome ?? 'no ejecutada';
      const notas = (prueba.annotations ?? [])
        .filter((a) => a.type === 'skip' || a.type === 'resultado')
        .map((a) => a.description).filter(Boolean);
      casos.push({ archivo: caso.file, titulo: caso.title, estado, segundos: (resultado?.duration ?? 0) / 1000, notas });
    }
  }
}
for (const suite of e.suites ?? []) recorrer(suite);

const estadisticas = (estados) => ({
  correctas: estados.filter((x) => x === 'passed').length,
  omitidas: estados.filter((x) => ['pending', 'skipped', 'todo', 'no ejecutada'].includes(x)).length,
  fallidas: estados.filter((x) => !['passed', 'pending', 'skipped', 'todo', 'no ejecutada'].includes(x)).length,
});
const estadosVitest = (f) => f.assertionResults.map((p) => p.status);
const unitarias = estadisticas(u.testResults.flatMap(estadosVitest));
const navegador = estadisticas(casos.map((c) => c.estado));
const marcasEjecutadas = u.testResults.flatMap((f) => f.assertionResults)
  .filter((p) => p.ancestorTitles?.some((t) => t.startsWith('separación entre actividades formativas')))
  .filter((p) => !['skipped', 'pending', 'todo'].includes(p.status)).length;
const fila = ({ correctas, omitidas, fallidas }) =>
  `${correctas + omitidas + fallidas} | ${correctas} | ${omitidas} | ${fallidas}`;
const resultado = (estado) => ({ passed: 'Correcta', skipped: 'Omitida', failed: 'Fallida', timedOut: 'Tiempo agotado', interrupted: 'Interrumpida' })[estado] ?? estado;
const errorDeSuite = (u.numFailedTestSuites ?? 0) > 0 || (e.errors?.length ?? 0) > 0;

const lineas = [
  '# Resultados de las pruebas automatizadas', '',
  `Ejecución del ${fecha} (hora de Bogotá). Se usa exclusivamente material ficticio.`, '',
  '## Resumen', '',
  '| Tipo | Pruebas registradas | Correctas | Omitidas | Fallidas |',
  '|---|---:|---:|---:|---:|',
  `| Unitarias, contenido y SQL | ${fila(unitarias)} |`,
  `| Chromium | ${fila(navegador)} |`, '',
  `Comprobaciones con marcas custodiadas ejecutadas: ${marcasEjecutadas}. Consulta el archivo de custodia usado para distinguir un ensayo sintético de las marcas oficiales.`,
  ...(errorDeSuite ? ['', 'Al menos un archivo o ejecutor informó un error. Consulta la salida de los comandos.'] : []), '',
  '## Navegador', '',
  '| Archivo | Prueba | Resultado | Duración |',
  '|---|---|---|---:|',
  ...casos.map((c) => `| ${c.archivo} | ${c.titulo}${c.notas.length ? ` (${c.notas.join(', ')})` : ''} | ${resultado(c.estado)} | ${c.segundos.toFixed(1)} s |`), '',
  '## Unitarias, contenido y SQL', '',
  '| Archivo | Pruebas registradas | Correctas | Omitidas | Fallidas |',
  '|---|---:|---:|---:|---:|',
  ...u.testResults.map((f) => `| ${relative(process.cwd(), f.name)} | ${fila(estadisticas(estadosVitest(f)))} |`), '',
  '## Alcance', '',
  '- Se comprueban cálculos de las cinco misiones, cinco ejercicios progresivos por misión, unidades, redondeo y mensajes ante errores. Se conservan los criterios de A/B y la rúbrica de 48 puntos.',
  '- SQL ejecuta las migraciones contra PostgreSQL local (PGlite). La prueba de interfaz en modo real usa una API de ensayo. La validación previa con Supabase Free alojado está documentada en el PR #1.',
  `- GeoGebra: ${process.env.GGB_PAQUETE ? 'paquete local configurado en esta ejecución' : 'el paquete local no se configuró para esta ejecución'}. En las pruebas el video externo se sustituye por un reproductor de ensayo.`,
  '- Quedan pendientes la separación con las marcas oficiales si no se suministraron, la revisión didáctica de las misiones 2 a 5 y el pilotaje en los equipos del colegio.',
  '- Estas pruebas verifican el funcionamiento de la plataforma. El aprendizaje y los tiempos de trabajo reales se estudian durante el pilotaje.', '',
];

writeFileSync('docs/resultados-pruebas.md', lineas.join('\n'));
console.log(`Unitarias: ${unitarias.correctas} correctas, ${unitarias.omitidas} omitidas, ${unitarias.fallidas} fallidas.`);
console.log(`Navegador: ${navegador.correctas} correctas, ${navegador.omitidas} omitidas, ${navegador.fallidas} fallidas.`);
