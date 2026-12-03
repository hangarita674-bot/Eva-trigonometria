// Escáner local de instrumentos reservados. Nunca transmite ni registra las marcas en CI.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, join, relative, resolve } from 'node:path';

const omitidos = new Set(['.git', '.reservado', 'datos-reales', 'node_modules', 'dist', 'resultados', 'test-results', 'playwright-report', '.vite']);
const extensiones = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.css', '.html', '.md', '.svg', '.yml', '.yaml', '.sql', '.webmanifest']);
const frecuentes = new Set([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 30, 45, 60, 90, 100, 180, 360]);

function rutas(ruta, excluir = omitidos) {
  if (!existsSync(ruta)) return [];
  const nombres = [];
  for (const entrada of readdirSync(ruta, { withFileTypes: true })) {
    if (entrada.isDirectory()) {
      if (!excluir.has(entrada.name)) nombres.push(...rutas(join(ruta, entrada.name), excluir));
    } else if (entrada.isFile()) nombres.push(join(ruta, entrada.name));
  }
  return nombres;
}
function decodificar(texto) {
  return String(texto)
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\n|\\r|\\t/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt);/g, ' ');
}
export function normalizar(texto) {
  return decodificar(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function fraseValida(frase) {
  const n = normalizar(frase);
  return n.length >= 30 && n.split(' ').filter(Boolean).length >= 6;
}
function extraerNumeros(texto) {
  const valores = String(texto).match(/(?<![\w])[-+]?\d+(?:[.,]\d+)?(?![\w])/g) ?? [];
  return valores.map((v) => Number(v.replace(',', '.'))).filter(Number.isFinite);
}
function numerosEn(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? [valor] : [];
  if (typeof valor === 'string') return extraerNumeros(valor);
  if (Array.isArray(valor)) return valor.flatMap(numerosEn);
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(numerosEn);
  return [];
}
function significativo(conjunto) {
  const valores = [...new Set(conjunto.map(Number).filter(Number.isFinite))];
  if (valores.length < 3) return false;
  const relevantes = valores.filter((n) => !frecuentes.has(n));
  // Un conjunto breve de números habituales, como 3-4-5, no bloquea la prueba.
  return relevantes.length >= 2 && (valores.length >= 4 || relevantes.some((n) => !Number.isInteger(n) || Math.abs(n) >= 20));
}
function archivoSeguro(ruta) {
  try { return readFileSync(ruta, 'utf8'); } catch { return ''; }
}
function publicos(raiz) {
  const encontrados = [];
  try {
    const salida = execFileSync('git', ['ls-files', '-z'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    for (const p of salida.split('\0').filter(Boolean)) {
      if (p.split('/').some((trozo) => omitidos.has(trozo))) continue;
      const archivo = join(raiz, p);
      if (existsSync(archivo) && extensiones.has(extname(archivo))) encontrados.push(archivo);
    }
  } catch {
    encontrados.push(...rutas(raiz).filter((p) => extensiones.has(extname(p))));
  }
  // Agrega archivos nuevos de la rama que estén en las carpetas publicables.
  for (const carpeta of ['src', 'public', 'scripts', 'docs', 'e2e', '.github']) {
    encontrados.push(...rutas(join(raiz, carpeta)).filter((p) => extensiones.has(extname(p))));
  }
  return [...new Set(encontrados)].filter((p) => !p.split(/[\\/]/).some((s) => omitidos.has(s)));
}
function coincidenciasFrases(archivos, frases, raiz) {
  const hallazgos = [];
  for (const archivo of archivos) {
    const contenido = normalizar(archivoSeguro(archivo));
    if (!contenido) continue;
    for (const frase of frases) {
      if (contenido.includes(normalizar(frase))) {
        hallazgos.push({ archivo: relative(raiz, archivo), tipo: 'enunciado', marca: frase });
      }
    }
  }
  return hallazgos;
}
function coleccionesMision(mision) {
  const grupos = [];
  if (mision.problema) grupos.push({ fuente: 'problema principal', valores: numerosEn(mision.problema) });
  for (const [i, ejercicio] of (mision.ejercicios ?? []).entries()) {
    grupos.push({ fuente: 'ejercicio ' + (i + 1), valores: numerosEn(ejercicio) });
  }
  return grupos;
}
function coincidenciasMision(raiz, frases, conjuntos, numeros) {
  const archivo = join(raiz, 'public', 'contenido', 'actividades.json');
  if (!existsSync(archivo)) return { hallazgos: [{ archivo: 'public/contenido/actividades.json', tipo: 'ausente' }], avisos: [] };
  let actividades;
  try { actividades = JSON.parse(readFileSync(archivo, 'utf8')); }
  catch { return { hallazgos: [{ archivo: 'public/contenido/actividades.json', tipo: 'JSON ilegible' }], avisos: [] }; }
  const hallazgos = [];
  const avisos = [];
  for (const mision of (actividades.misiones ?? [])) {
    const titulo = mision.id ?? mision.titulo ?? 'misión';
    const texto = normalizar(JSON.stringify(mision));
    for (const frase of frases) {
      if (texto.includes(normalizar(frase))) hallazgos.push({ mision: titulo, tipo: 'enunciado', marca: frase });
    }
    for (const grupo of coleccionesMision(mision)) {
      const presentes = new Set(grupo.valores);
      for (const conjunto of conjuntos) {
        if (!significativo(conjunto)) continue;
        if ([...new Set(conjunto)].every((n) => presentes.has(n))) {
          hallazgos.push({ mision: titulo, seccion: grupo.fuente, tipo: 'conjunto significativo', marca: conjunto.join(', ') });
        }
      }
      // Un número aislado se informa sin concluir reutilización de la prueba.
      for (const n of numeros) {
        if (presentes.has(n) && (!frecuentes.has(n))) {
          avisos.push({ mision: titulo, seccion: grupo.fuente, tipo: 'número aislado (informativo)', marca: String(n) });
        }
      }
    }
  }
  return { hallazgos, avisos: avisos.slice(0, 40) };
}
export function evaluarSeparacion(marcas, raiz = process.cwd()) {
  raiz = resolve(raiz);
  const frases = [...new Set((marcas?.frases ?? []).map((f) => String(f).trim()).filter(fraseValida))];
  const conjuntos = (marcas?.conjuntos ?? []).filter((g) => Array.isArray(g)).map((g) => g.map(Number).filter(Number.isFinite));
  const numeros = (marcas?.numeros ?? []).map(Number).filter(Number.isFinite);
  const problemas = [];
  if (frases.length < 6) problemas.push('Incluye al menos seis frases distintivas, de seis palabras y 30 caracteres cada una, tomadas de A y B.');
  if (conjuntos.filter(significativo).length < 2) problemas.push('Incluye al menos dos conjuntos de tres o más datos significativos de los problemas oficiales.');
  if (marcas?.formas && (!marcas.formas.A || !marcas.formas.B)) problemas.push('Faltan marcas identificadas para alguna forma (A o B).');
  const repo = coincidenciasFrases(publicos(raiz), frases, raiz);
  const mision = coincidenciasMision(raiz, frases, conjuntos, numeros);
  const distRuta = join(raiz, 'dist');
  const comp = rutas(distRuta, new Set()).filter((p) => extensiones.has(extname(p)));
  const paquete = coincidenciasFrases(comp, frases, raiz);
  const checks = [
    { id: '1', nombre: 'Marcas privadas completas', correcto: problemas.length === 0, coincidencias: problemas.map((detalle) => ({ tipo: 'preparación', detalle })) },
    { id: '2', nombre: 'Separación del repositorio y archivos públicos', correcto: repo.length === 0, coincidencias: repo },
    { id: '3', nombre: 'Separación de las cinco misiones', correcto: mision.hallazgos.length === 0, coincidencias: mision.hallazgos, avisos: mision.avisos },
    { id: '4', nombre: 'Separación del paquete compilado', correcto: comp.length > 0 && comp.some((p) => p.endsWith('.js')) && paquete.length === 0,
      coincidencias: comp.length ? paquete : [{ tipo: 'compilación ausente', detalle: 'Ejecuta npm run build antes de esta comprobación.' }] },
  ];
  return { checks, resumen: { frases: frases.length, conjuntos: conjuntos.filter(significativo).length, numerosInformativos: numeros.length }, fecha: new Date().toISOString() };
}
export function leerMarcas(ruta) {
  return JSON.parse(readFileSync(ruta, 'utf8'));
}
