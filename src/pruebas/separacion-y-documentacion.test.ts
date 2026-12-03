/**
 * 1. Separación: el código y los archivos publicados no contienen enunciados,
 *    datos ni resultados de las pruebas A y B. Las marcas que se buscan son
 *    reservadas y NO están en este repositorio público: se leen de
 *    un archivo local fuera del repositorio o excluido por .gitignore.
 *    Sin marcas, la comprobación oficial queda omitida.
 * 2. Seguridad: no hay claves privadas, credenciales ni registros de
 *    participantes en el código.
 * 3. Documentación: toda ruta citada en README.md y docs/ existe.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ArchivoActividades } from '../contenido/tipos';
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
  const ruta = process.env.MARCAS_RESERVADAS_ARCHIVO;
  if (ruta || existsSync('.reservado/marcas-pruebas.json')) {
    return JSON.parse(readFileSync(ruta || '.reservado/marcas-pruebas.json', 'utf8'));
  }
  if (process.env.EVA_EXIGIR_MARCAS === '1') {
    throw new Error('Indica MARCAS_RESERVADAS_ARCHIVO con las marcas oficiales custodiadas fuera de GitHub.');
  }
  return null;
}

const reservado = leerReservado();
const rastreados = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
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
  it('hay marcas distintas para comprobar', () => {
    expect(new Set(r.frases.map((marca) => marca.trim()).filter((marca) => marca.length >= 12)).size).toBeGreaterThan(5);
  });
  const marcas = r?.frases ?? [];
  const normalizar = (texto: string) => texto.replace(/\\u([a-f0-9]{4})/gi, (_, hexadecimal: string) =>
    String.fromCharCode(parseInt(hexadecimal, 16))).replace(/\\["']/g, (x) => x.slice(1)).normalize('NFC');
  const coincidencias = (rutas: string[]) => rutas.filter((ruta) => {
    const contenido = normalizar(readFileSync(ruta, 'utf8'));
    return marcas.some((marca) => marca.trim().length >= 12 && contenido.includes(marca.trim().normalize('NFC')));
  });

  it('ni el repositorio ni los archivos públicos contienen las marcas oficiales', () => {
    expect(coincidencias([...new Set([...rastreados, ...archivos('public', /./)])].filter(existsSync))).toEqual([]);
  });
  it('el paquete JavaScript y demás archivos de dist tampoco contienen las marcas', () => {
    const comp = archivos('dist', /./);
    expect(comp.some((f) => f.endsWith('.js')), 'Ejecuta npm run build antes de verificar la separación').toBe(true);
    expect(coincidencias(comp)).toEqual([]);
  });
  it('ninguna misión reutiliza los datos ni los resultados de las pruebas', () => {
    const act = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades;
    for (const m of act.misiones) {
      const grupos = [
        Object.values(m.problema?.datos ?? {}),
        ...m.ejercicios.flatMap((e) => e.tipo === 'numerico' ? [e.argumentos] : []),
      ];
      for (const grupo of grupos) {
        for (const n of r.numeros ?? []) expect(grupo.includes(n), `${m.id}: dato reservado`).toBe(false);
        for (const c of r.conjuntos ?? []) expect(c.every((n) => grupo.includes(n)), `${m.id}: conjunto reservado`).toBe(false);
      }
    }
  });
});

describe('sin marcas reservadas', () => {
  it.runIf(!reservado)('aviso: la comprobación de separación no se ejecutó (faltan las marcas locales)', () => {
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
  it('no hay archivos reservados incluidos en el índice de Git ni en la compilación', () => {
    const sensibles = /(^|\/)(\.reservado|datos-reales)\/|(^|\/)(instrumentos\.sql|marcas-pruebas\.json|(?:eva-privada|recuperacion|respaldo|actividades-formativas|bitacora-ibd)-[^/]+\.json|eva-resultados-pruebas-[^/]+\.csv)$/i;
    expect([...rastreados, ...archivos('dist', /./)].filter((f) => sensibles.test(f))).toEqual([]);
  });
  it.skipIf(!existsSync('dist/index.html'))('la compilación excluye SQL y los datos de las pruebas técnicas', () => {
    const dist = archivos('dist', /./);
    expect(dist.filter((f) => /\.sql$|\.map$|cred-alojadas|migraciones|ensayo-alojado/.test(f))).toEqual([]);
    expect(dist.filter((f) => /\.(js|json|html)$/.test(f) &&
      /ENUNCIADO-FICTICIO-[AB][0-9]|SOLUCION-FICTICIA-[AB][0-9]|credencial-ficticia-restablecida/.test(readFileSync(f, 'utf8')))).toEqual([]);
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
