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
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { archivos, archivosRepositorio, escribirInforme, TITULOS, verificarSeparacion } from '../../scripts/verificar-reservadas-core.mjs';

const rutaPrivada = process.env.GITHUB_ACTIONS === 'true' ? undefined : process.env.MARCAS_RESERVADAS_ARCHIVO || (
  existsSync('.reservado/marcas-pruebas.json') ? '.reservado/marcas-pruebas.json' : undefined
);
if (!rutaPrivada && process.env.EVA_EXIGIR_MARCAS === '1') {
  throw new Error('Indica MARCAS_RESERVADAS_ARCHIVO con las marcas oficiales custodiadas fuera de GitHub.');
}
const rastreados = archivosRepositorio();
const filtrar = (dir: string, ext: RegExp) => archivos(dir).filter((ruta: string) => ext.test(ruta));
const publicables = [
  ...filtrar('src', /\.(ts|tsx|json|css)$/),
  ...filtrar('public', /\.(json|js|html|svg|webmanifest)$/),
  ...filtrar('docs', /\.md$/),
  ...filtrar('scripts', /\.(mjs|js|html)$/),
  ...filtrar('e2e', /\.ts$/),
  'README.md',
  'index.html',
];

describe.skipIf(!rutaPrivada)('separación entre actividades formativas y pruebas A y B (marcas reservadas)', () => {
  if (!rutaPrivada) {
    for (const titulo of TITULOS) {
      it.skip(titulo, () => {});
    }
    return;
  }
  const informe = verificarSeparacion(rutaPrivada);
  if (process.env.EVA_INFORME_RESERVADAS) escribirInforme(process.env.EVA_INFORME_RESERVADAS, informe);
  for (const p of informe.comprobaciones) {
    it.skipIf(p.estado === 'No ejecutada')(p.titulo, () => {
      expect(['Aprobada', 'Revisar'].includes(p.estado), p.detalle +
        (p.coincidencias.length ? ` Coincidencias: ${p.coincidencias.map((c) => `${c.marca} en ${c.ruta}`).join(', ')}` : ''),
      ).toBe(true);
    });
  }
});

describe('seguridad del repositorio público', () => {
  const todo = [...publicables, ...filtrar('.github', /\.ya?ml$/), 'vite.config.ts', 'package.json'].filter(existsSync);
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
    const sensibles = /(^|\/)(\.reservado|datos-reales)\/|(^|\/)(instrumentos\.sql|marcas-pruebas\.json|informe-separacion\.json|(?:eva-privada|recuperacion|respaldo|actividades-formativas|bitacora-ibd)-[^/]+\.json|eva-resultados-pruebas-[^/]+\.csv)$/i;
    expect([...rastreados, ...filtrar('dist', /./)].filter((f) => sensibles.test(f))).toEqual([]);
  });
  it.skipIf(!existsSync('dist/index.html'))('la compilación excluye SQL y los datos de las pruebas técnicas', () => {
    const dist = filtrar('dist', /./);
    expect(dist.filter((f) => /\.sql$|\.map$|cred-alojadas|migraciones|ensayo-alojado/.test(f))).toEqual([]);
    expect(dist.filter((f) => /\.(js|json|html)$/.test(f) &&
      /ENUNCIADO-FICTICIO-[AB][0-9]|SOLUCION-FICTICIA-[AB][0-9]|credencial-ficticia-restablecida/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
  it('.gitignore excluye la carpeta de material reservado', () => {
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.reservado\/?$/m);
  });
});

describe('la documentación solo cita archivos que existen', () => {
  const docs = ['README.md', ...filtrar('docs', /\.md$/)];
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
