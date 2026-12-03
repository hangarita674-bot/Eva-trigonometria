/**
 * 1. Separación: el código y los archivos publicados no contienen enunciados,
 *    datos ni resultados de las pruebas A y B. Las marcas que se buscan son
 *    reservadas y NO están en este repositorio público: se leen de
 *    `.reservado/marcas-pruebas.json` (excluido por .gitignore) o del secreto
 *    MARCAS_RESERVADAS de GitHub Actions. Sin ellas, la prueba lo indica.
 * 2. Seguridad: no hay claves privadas, credenciales ni registros de
 *    participantes en el código.
 * 3. Documentación: toda ruta citada en README.md y docs/ existe.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function archivos(dir: string, ext: RegExp): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...archivos(p, ext));
    else if (ext.test(n)) out.push(p);
  }
  return out;
}

interface Reservado {
  /** Frases o expresiones literales de los instrumentos A y B. */
  frases: string[];
  /** Números que no deben aparecer como datos de las misiones. */
  numeros?: number[];
  /** Parejas o tríos de datos que no deben aparecer juntos en una misión. */
  conjuntos?: number[][];
}
function leerReservado(): Reservado | null {
  if (process.env.MARCAS_RESERVADAS?.trim()) return JSON.parse(process.env.MARCAS_RESERVADAS);
  if (existsSync('.reservado/marcas-pruebas.json')) return JSON.parse(readFileSync('.reservado/marcas-pruebas.json', 'utf8'));
  return null;
}
const reservado = leerReservado();
const publicables = [
  ...archivos('src', /\.(ts|tsx|json|css)$/),
  ...archivos('public', /\.(json|js|html|svg|webmanifest)$/),
  ...archivos('docs', /\.md$/),
  ...archivos('scripts', /\.(mjs|js|html)$/),
  ...archivos('e2e', /\.ts$/),
  'README.md',
  'index.html',
];

describe.skipIf(!reservado)('separación entre actividades formativas y pruebas A y B (marcas reservadas)', () => {
  const r = reservado!;
  it('hay marcas para comprobar', () => expect(r.frases.length).toBeGreaterThan(5));
  it('ningún archivo publicable contiene frases de los instrumentos', () => {
    const hallados = publicables.flatMap((f) => {
      const t = readFileSync(f, 'utf8');
      return r.frases.filter((m) => t.includes(m)).map((m) => `${f}: ${m.length} caracteres`);
    });
    expect(hallados).toEqual([]);
  });
  it('la compilación tampoco las contiene', () => {
    const comp = archivos('dist', /\.(js|json|html)$/);
    const hallados = comp.filter((f) => r.frases.some((m) => readFileSync(f, 'utf8').includes(m)));
    expect(hallados).toEqual([]);
  });
  it('ninguna misión reutiliza los datos ni los resultados de las pruebas', () => {
    const act = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8'));
    for (const m of act.misiones) {
      const datos = Object.values(m.problema?.datos ?? {}) as number[];
      for (const n of r.numeros ?? []) expect(datos.includes(n), `${m.id}: dato reservado`).toBe(false);
      for (const c of r.conjuntos ?? []) expect(c.every((n) => datos.includes(n)), `${m.id}: conjunto reservado`).toBe(false);
    }
  });
});

describe('sin marcas reservadas', () => {
  it.runIf(!reservado)('aviso: la comprobación de separación no se ejecutó (falta .reservado/ o MARCAS_RESERVADAS)', () => {
    expect(reservado).toBeNull();
  });
});

describe('seguridad del repositorio público', () => {
  const todo = [...publicables, ...archivos('.github', /\.ya?ml$/), 'vite.config.ts', 'package.json'].filter(existsSync);
  it('no hay claves privadas (PEM ni JWK con componentes privados)', () => {
    for (const f of todo) {
      const t = readFileSync(f, 'utf8');
      expect(/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(t), f).toBe(false);
      expect(/"(d|p|q|dp|dq|qi)"\s*:\s*"[A-Za-z0-9_-]{40,}"/.test(t), f).toBe(false);
    }
  });
  it('no hay registros de participantes, hashes ni credenciales en el código', () => {
    for (const f of todo.filter((x) => !x.includes('pruebas') && !x.startsWith('e2e'))) {
      const t = readFileSync(f, 'utf8');
      expect(/"hash"\s*:\s*"[A-Za-z0-9+/=]{20,}"/.test(t), f).toBe(false);
      expect(/codigo["']?\s*:\s*["']TA-\d{2}/.test(t), `${f}: registro con código TA-xx`).toBe(false);
    }
  });
  it('no hay endpoints de servidor configurados', () => {
    for (const f of todo.filter((x) => x.startsWith('src'))) {
      expect(/script\.google\.com|googleapis\.com\/.*sheets/.test(readFileSync(f, 'utf8')), f).toBe(false);
    }
  });
  it('la configuración está en modo demostración, sin envío ni fotos', () => {
    const c = readFileSync('src/config.ts', 'utf8');
    expect(c).toContain("VITE_EVA_MODO === 'real' ? 'real' : 'demo'");
    expect(c).toMatch(/envioServidor:\s*false/);
    expect(c).toMatch(/fotoCuaderno:\s*false/);
  });
  it('.gitignore excluye la carpeta de material reservado', () => {
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.reservado\/?$/m);
  });
});

describe('la documentación solo cita archivos que existen', () => {
  const docs = ['README.md', ...archivos('docs', /\.md$/)];
  const rutas = new Set<string>();
  for (const d of docs) {
    const t = readFileSync(d, 'utf8');
    for (const m of t.matchAll(/`((?:src|public|docs|scripts|e2e|\.github)\/[^`\s]*)`/g)) rutas.add(m[1]);
    for (const m of t.matchAll(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g)) rutas.add(join(d.includes('/') ? 'docs' : '.', m[1]));
  }
  it('se encontraron rutas para comprobar', () => expect(rutas.size).toBeGreaterThan(10));
  it.each([...rutas])('existe: %s', (ruta) => {
    expect(existsSync(ruta.replace(/[*].*$/, '').replace(/\/$/, ''))).toBe(true);
  });
});
