// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { verificarSeparacion } from '../../scripts/verificar-reservadas-core.mjs';

const frases = [
  'Un calibre ficticio verifica las medidas del primer panel metálico',
  'Una cuerda de ensayo cruza el segundo marco de prueba',
  'La solución ficticia calcula la altura interior del marco',
  'El montaje de laboratorio utiliza una plataforma roja desmontable',
  'Una lámpara sintética ilumina el punto opuesto de la galería',
  'La solución de ensayo justifica el espesor del soporte superior',
];

const temporales: string[] = [];
afterEach(() => { for (const dir of temporales.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function entorno(datos: unknown = { frases, conjuntos: [[12.75, 34, 67.5]] }, dist = true) {
  const dir = mkdtempSync(join(tmpdir(), 'eva-separacion-prueba-'));
  temporales.push(dir);
  const publica = join(dir, 'public');
  const paquete = join(dir, 'dist');
  const marcas = join(dir, 'marcas-pruebas.json');
  writeFileSync(marcas, JSON.stringify(datos));
  const actividad = {
    misiones: [{
      id: 'ensayo', problema: { datos: { a: 12.75, b: 34 }, partes: [{ enunciado: 'El ángulo de referencia mide 67,5°.' }] },
      ejercicios: [{ id: 'a', argumentos: [13] }, { id: 'b', enunciado: 'Sitúa un marcador a 9 m.' }, { id: 'c', argumentos: [3, 4, 5] }],
    }],
  };
  for (const carpeta of dist ? [publica, paquete] : [publica]) {
    mkdirSync(join(carpeta, 'contenido'), { recursive: true });
    writeFileSync(join(carpeta, 'contenido/actividades.json'), JSON.stringify(actividad));
  }
  if (dist) writeFileSync(join(paquete, 'app.js'), "console.log('Contenido público ficticio');");
  return { marcas, publica, dist: paquete, repositorio: [] };
}

describe('informe privado de separación', () => {
  it('detecta frases en el paquete y conjuntos en ambos ejemplares de las actividades', () => {
    const x = entorno();
    writeFileSync(join(x.dist, 'app.js'), 'console.log("Una l\\u00e1mpara sintética ilumina, el punto opuesto de la galería");');
    const informe = verificarSeparacion(x.marcas, x);
    expect(informe.comprobaciones.map((c: { estado: string }) => c.estado)).toEqual([
      'Aprobada', 'Aprobada', 'Coincidencias', 'Coincidencias',
    ]);
    expect(informe.comprobaciones[2].coincidencias[0]).toMatchObject({ marca: 'F5', tipo: 'frase' });
    expect(informe.comprobaciones[3].coincidencias).toHaveLength(2);
    expect(informe.comprobaciones[3].coincidencias[0]).toMatchObject({ marca: 'C1', tipo: 'conjunto' });
    expect(JSON.stringify(informe)).not.toContain(frases[4]);
    expect(JSON.stringify(informe)).not.toContain('67.5');
  });

  it('los valores sueltos y pares son avisos y no mezcla datos de ejercicios distintos', () => {
    const x = entorno({ frases, conjuntos: [[12.75, 34], [12.75, 13, 9], [3, 4, 5]], numeros: [34, 3] });
    const informe = verificarSeparacion(x.marcas, x);
    expect(informe.comprobaciones[3].estado).toBe('Revisar');
    expect(informe.comprobaciones[3].coincidencias.map((c: { marca: string }) => c.marca)).toEqual(['C1', 'N1', 'C3', 'C1', 'N1', 'C3']);
    expect(informe.comprobaciones[3].coincidencias[2]).toMatchObject({ marca: 'C3', tipo: 'conjunto común' });
  });

  it('enumera cuatro verificaciones y distingue las omitidas', () => {
    const x = entorno({ frases: frases.slice(0, 2) });
    expect(verificarSeparacion(x.marcas, x).comprobaciones.map((c: { estado: string }) => c.estado)).toEqual([
      'Error', 'No ejecutada', 'No ejecutada', 'No ejecutada',
    ]);
    const y = entorno({ frases, conjuntos: [[19, 20, 21]] }, false);
    expect(verificarSeparacion(y.marcas, y).comprobaciones.map((c: { estado: string }) => c.estado)).toEqual([
      'Aprobada', 'Aprobada', 'No ejecutada', 'No ejecutada',
    ]);
  });
});
