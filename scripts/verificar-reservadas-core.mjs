import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

export const TITULOS = [
  'Las marcas están listas',
  'Frases en el repositorio y los archivos públicos',
  'Frases en el paquete compilado',
  'Datos y conjuntos en las misiones y en la copia compilada',
];

const EXCLUIDOS = new Set(['.git', 'node_modules', 'dist', '.reservado', 'datos-reales', '.vite', 'resultados', 'test-results', 'playwright-report']);
const ACTIVIDADES = 'contenido/actividades.json';
const FRECUENTES = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 30, 45, 60, 90, 100, 180, 360]);

function significativo(conjunto) {
  return conjunto.length >= 3 && conjunto.some((n) => !FRECUENTES.has(n));
}

export function archivos(dir, excluir = new Set()) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const ruta = join(dir, d.name);
    if (d.isFile()) return [ruta.split(sep).join('/')];
    return d.isDirectory() && !excluir.has(d.name) ? archivos(ruta, excluir) : [];
  });
}

// También admite la copia ZIP de GitHub, que carece del índice de Git.
export function archivosRepositorio() {
  if (!existsSync('.git')) return archivos('.', EXCLUIDOS);
  return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter((ruta) => ruta && existsSync(ruta) && lstatSync(ruta).isFile());
}

export function normalizar(texto) {
  return texto.replace(/\\x([a-f0-9]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&(?:nbsp|quot|apos|amp|lt|gt);/gi, ' ')
    .replace(/\\u([a-f0-9]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\(?:r|n|t|"|')/g, ' ').normalize('NFC').toLocaleLowerCase('es')
    .replace(/(\d),(?=\d)/g, '$1.').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function leerTextual(ruta) {
  const bytes = readFileSync(ruta);
  return bytes.includes(0) ? null : bytes.toString('utf8');
}

function frasesEn(rutas, frases) {
  const hallazgos = [];
  for (const ruta of new Set(rutas)) {
    const original = leerTextual(ruta);
    if (original === null) continue;
    const contenido = ` ${normalizar(original)} `;
    for (const [index, frase] of frases.entries()) {
      if (contenido.includes(` ${frase} `)) hallazgos.push({ ruta, marca: `F${index + 1}`, tipo: 'frase' });
    }
  }
  return hallazgos;
}

function cantidades(texto = '') {
  const patron = /(?<![\p{L}\d.,])[+−-]?\d+(?:[.,]\d+)?(?=\s*(?:km|cm|mm|m\^?2|m²|metros?|m|grados?|bultos?|°|%)(?![\p{L}\d]))/giu;
  return [...String(texto).matchAll(patron)].map(([valor]) => Number(valor.replace('−', '-').replace(',', '.')));
}

function bloquesDeMisiones(ruta) {
  const contenido = JSON.parse(readFileSync(ruta, 'utf8'));
  if (!Array.isArray(contenido.misiones) || !contenido.misiones.length) throw new Error();
  return contenido.misiones.flatMap((m) => {
    if (!/^[a-z0-9_-]+$/i.test(m.id) || !Array.isArray(m.ejercicios)) throw new Error();
    const contexto = [...(m.situacion?.parrafos ?? []), ...(m.situacion?.datos ?? []).map((d) => d.texto)];
    const partes = m.problema?.partes?.map((p) => p.enunciado) ?? [];
    return [
      { lugar: `${m.id} · problema contextualizado`, datos: [
        ...Object.values(m.problema?.datos ?? {}), ...[...contexto, ...partes].flatMap(cantidades),
      ] },
      ...m.ejercicios.map((e) => ({
        lugar: `${m.id} · ejercicio ${/^[a-z0-9_-]+$/i.test(e.id) ? e.id : 'sin identificador'}`, datos: [...(e.argumentos ?? []), ...cantidades(e.enunciado)],
      })),
    ];
  });
}

const chequeo = (i, estado, detalle, coincidencias = []) => ({
  numero: i + 1, titulo: TITULOS[i], estado, detalle, coincidencias,
});
const saltar = (i) => chequeo(i, 'No ejecutada', 'Faltan marcas válidas para esta comprobación.');

export function verificarSeparacion(ruta, raiz = {}) {
  const informe = { comprobaciones: [] };
  let frases, conjuntos, numeros;
  try {
    const datos = leerMarcas(ruta);
    if (!Array.isArray(datos.frases) ||
        (datos.numeros !== undefined && (!Array.isArray(datos.numeros) || !datos.numeros.every(Number.isFinite))) ||
        (datos.conjuntos !== undefined && (!Array.isArray(datos.conjuntos) ||
          !datos.conjuntos.every((c) => Array.isArray(c) && c.every(Number.isFinite))))) throw new Error();
    frases = datos.frases.map((frase) => normalizar(frase));
    conjuntos = (datos.conjuntos ?? []).map((c) => [...new Set(c)]);
    numeros = [...new Set(datos.numeros ?? [])];
    if (new Set(frases).size < 6 || frases.some((frase) => frase.length < 24 || frase.split(' ').length < 4) ||
        !conjuntos.some(significativo) || conjuntos.some((c) => c.length < 2)) throw new Error();
    informe.comprobaciones.push(chequeo(0, 'Aprobada',
      `${frases.length} frases, ${conjuntos.length} conjuntos y ${numeros.length} valores individuales. La selección de las marcas corresponde a la persona encargada.`));
  } catch {
    informe.comprobaciones.push(chequeo(0, 'Error',
      'Selecciona un JSON válido con seis frases distintivas, al menos un conjunto de tres valores distintos que incluya un valor poco habitual y, si deseas, valores individuales.'), ...[1, 2, 3].map(saltar));
    return informe;
  }

  const carpetaPublica = raiz.publica ?? 'public';
  const carpetaDist = raiz.dist ?? 'dist';
  const buscarFrases = (i, obtenerRutas, descripcion) => {
    try {
      const rutas = obtenerRutas();
      if (!rutas.length || (i === 2 && !rutas.some((f) => f.endsWith('.js')))) {
        return chequeo(i, 'No ejecutada', 'Falta una compilación con archivos JavaScript. Ejecuta la compilación local.');
      }
      const hallazgos = frasesEn(rutas, frases);
      return chequeo(i, hallazgos.length ? 'Coincidencias' : 'Aprobada', descripcion, hallazgos);
    } catch {
      return chequeo(i, 'Error', 'No se pudieron leer todos los archivos incluidos en la comprobación.');
    }
  };

  informe.comprobaciones.push(
    buscarFrases(1, () => [...(raiz.repositorio ?? archivosRepositorio()), ...archivos(carpetaPublica)], 'Frases exactas tras normalizar espacios, puntuación y codificación.'),
    buscarFrases(2, () => archivos(carpetaDist), 'Incluye los archivos de texto y JavaScript de dist.'),
  );

  const detectarDatos = () => {
    const entradas = [carpetaPublica, carpetaDist].map((p) => join(p, ACTIVIDADES));
    if (entradas.some((r) => !existsSync(r))) {
      return chequeo(3, 'No ejecutada', 'Falta el archivo de actividades de origen o de dist. Compila antes de comparar.');
    }
    const hallazgos = [];
    for (const ruta of entradas) {
      for (const { lugar, datos } of bloquesDeMisiones(ruta)) {
        for (const [indice, c] of conjuntos.entries()) {
          if (c.every((valor) => datos.includes(valor))) {
            hallazgos.push({ ruta, lugar, marca: `C${indice + 1}`, tipo: significativo(c) ? 'conjunto' : c.length === 2 ? 'par' : 'conjunto común' });
          }
        }
        for (const [indice, valor] of numeros.entries()) {
          if (!FRECUENTES.has(valor) && datos.includes(valor)) hallazgos.push({ ruta, lugar, marca: `N${indice + 1}`, tipo: 'número' });
        }
      }
    }
    // Solo un conjunto significativo en un mismo bloque impide aprobar.
    // Los valores o conjuntos comunes orientan la revisión del contexto.
    const estado = hallazgos.some((c) => c.tipo === 'conjunto') ? 'Coincidencias' : hallazgos.length ? 'Revisar' : 'Aprobada';
    return chequeo(3, estado, 'Comparación por problema y ejercicio. Los valores aislados, pares y conjuntos comunes son avisos. Los valores individuales frecuentes se omiten.', hallazgos);
  };
  try {
    informe.comprobaciones.push(detectarDatos());
  } catch {
    informe.comprobaciones.push(chequeo(3, 'Error', 'No se pudo leer alguno de los dos archivos de actividades.'));
  }
  return informe;
}

export function escribirInforme(ruta, informe) {
  writeFileSync(ruta, JSON.stringify(informe, null, 2) + '\n', { mode: 0o600 });
}

export function leerMarcas(ruta) {
  return JSON.parse(readFileSync(ruta, 'utf8'));
}
