/**
 * Verificación matemática y de contenido de las cinco misiones tal como están
 * publicadas en public/contenido/actividades.json. Se ejecuta antes de cada
 * publicación en GitHub Pages: si alguien cambia datos o textos en el panel,
 * aquí se recalcula todo.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validarMision, type ArchivoActividades, type IdMision } from '../contenido/tipos';
import { migrarEstado, estadoInicial, PASOS_MISION, respuestaVacia } from '../datos/tipos';
import { cateto } from '../matematica/pitagoras';
import { heron, MATEMATICA } from '../misiones/matematica';

const archivo = JSON.parse(readFileSync('public/contenido/actividades.json', 'utf8')) as ArchivoActividades;
const mision = (id: IdMision) => archivo.misiones.find((m) => m.id === id)!;
const refs = (id: IdMision) => {
  const m = mision(id);
  return Object.fromEntries(MATEMATICA[id].referencias(m.problema!.datos).map((r) => [r.parte, r.valor]));
};

describe('configuración publicada', () => {
  it('tiene las cinco misiones en el orden y ciclo aprobados', () => {
    expect(archivo.misiones.map((m) => [m.id, m.ciclo])).toEqual([
      ['pitagoras', 1], ['senos', 1], ['cosenos', 2], ['heron', 2], ['integradora', 2],
    ]);
  });
  it('conserva los tres módulos del curso de Classroom', () => {
    expect(new Set(archivo.misiones.slice(0, 4).map((m) => m.moduloClassroom))).toEqual(
      new Set(['Triángulo rectángulo', 'Triángulos oblicuángulos', 'Áreas de triángulos']),
    );
  });
  it('la ruta de la misión tiene los 9 pasos aprobados', () => {
    expect(PASOS_MISION).toEqual(['Situación', 'Predicción', 'Video', 'Exploración', 'Ejercicios', 'Problema', 'Justificación', 'Comprobación', 'Reflexión']);
  });
  it.each(archivo.misiones.map((m) => m.id))('%s: sin problemas graves (datos en el texto, partes, comprensión)', (id) => {
    expect(validarMision(mision(id)).filter((p) => p.grave)).toEqual([]);
  });
  it.each(archivo.misiones.map((m) => m.id))('%s: declara su estado de desarrollo con una nota', (id) => {
    const m = mision(id);
    expect(['probada', 'preliminar', 'en_desarrollo']).toContain(m.estadoDesarrollo);
    expect(m.notaEstado.length).toBeGreaterThan(20);
  });
  it('solo Pitágoras figura como «probada»; ninguna misión sin problema figura como disponible', () => {
    expect(archivo.misiones.filter((m) => m.estadoDesarrollo === 'probada').map((m) => m.id)).toEqual(['pitagoras']);
    for (const m of archivo.misiones) if (!m.problema) expect(m.disponible).toBe(false);
  });
  it('los videos configurados tienen procedencia y están pendientes de revisión docente; no hay enlaces inventados', () => {
    expect(mision('pitagoras').video.url).toBe('https://www.youtube.com/watch?v=XfVWlO3sRw0');
    expect(mision('senos').video.url).toBe('https://www.youtube.com/watch?v=7PZheQ4yTgY');
    expect(mision('heron').video.url).toBe('https://www.youtube.com/watch?v=QtHQFAbgdPU');
    for (const id of ['pitagoras', 'senos', 'heron'] as const) {
      expect(mision(id).video.fuente?.canal).toBe('Matemáticas profe Alex');
      expect(mision(id).video.fuente?.revisadoPorDocente).toBe(false);
    }
    for (const id of ['cosenos', 'integradora'] as const) expect(mision(id).video.url).toBeNull();
  });
  it('toda construcción GeoGebra configurada existe y es un .ggb válido (zip con geogebra.xml)', () => {
    for (const m of archivo.misiones.filter((x) => x.exploracion.geogebra)) {
      const ruta = `public/${m.exploracion.geogebra}`;
      expect(existsSync(ruta), ruta).toBe(true);
      const bytes = readFileSync(ruta);
      expect(bytes.subarray(0, 2).toString()).toBe('PK');
      expect(bytes.includes(Buffer.from('geogebra.xml'))).toBe(true);
    }
  });
  it.each(archivo.misiones.map((m) => m.id))('%s: cada pregunta de comprensión tiene exactamente una opción pertinente', (id) => {
    for (const it of mision(id).video.comprension.items) expect(it.opciones.filter((o) => o.pertinente)).toHaveLength(1);
  });
});

describe('autocomprobación: los diagnósticos de errores frecuentes no se confunden con la respuesta ni entre sí', () => {
  it.each(archivo.misiones.map((m) => m.id))('%s', (id) => {
    const m = mision(id);
    expect(MATEMATICA[id].autocomprobar(m.problema!.datos, m.problema!.partes)).toEqual([]);
  });
});

describe('valores de referencia (recalculados a mano)', () => {
  it('Pitágoras: A = √(7² − 2²) = √45 ≈ 6,708 m (no alcanza 6,8 m); B = √(7² − 6,8²) ≈ 1,661 m', () => {
    const r = refs('pitagoras');
    expect(r.A).toBeCloseTo(Math.sqrt(45), 10);
    expect(r.B).toBeCloseTo(Math.sqrt(2.76), 10);
    expect(MATEMATICA.pitagoras.decisiones(mision('pitagoras').problema!.datos).A).toBe('no_alcanza');
  });
  it('Senos: P = 52°; AP = 40·sen 58° / sen 52° ≈ 43,05 m; con amarres ≈ 44,55 m ≤ 45 m (alcanza)', () => {
    const r = refs('senos');
    const s = (g: number) => Math.sin((g * Math.PI) / 180);
    expect(r.A).toBeCloseTo((40 * s(58)) / s(52), 10);
    expect(r.A).toBeCloseTo(43.05, 2);
    expect(r.B).toBeCloseTo(r.A + 1.5, 10);
    expect(MATEMATICA.senos.decisiones(mision('senos').problema!.datos).B).toBe('alcanza');
  });
  it('Cosenos: c = √(18² + 25² − 2·18·25·cos 72°) ≈ 25,90 m (alcanza); ángulo máximo ≈ 79,44°', () => {
    const r = refs('cosenos');
    const c = Math.sqrt(18 ** 2 + 25 ** 2 - 2 * 18 * 25 * Math.cos((72 * Math.PI) / 180));
    expect(r.A).toBeCloseTo(c, 10);
    expect(r.A).toBeCloseTo(25.9, 1);
    expect(r.B).toBeCloseTo((Math.acos((18 ** 2 + 25 ** 2 - 28 ** 2) / (2 * 18 * 25)) * 180) / Math.PI, 10);
    expect(r.B).toBeCloseTo(79.44, 2);
    expect(MATEMATICA.cosenos.decisiones(mision('cosenos').problema!.datos).A).toBe('alcanza');
  });
  it('Herón: s = 19; área = √(19·12·5·2) = √2280 ≈ 47,75 m²; 47,75 / 8 ≈ 5,97 → 6 bultos', () => {
    const r = refs('heron');
    expect(heron(7, 14, 17).s).toBe(19);
    expect(r.A).toBeCloseTo(Math.sqrt(2280), 10);
    expect(r.B).toBe(6);
    // comprobación por otro camino: ½·a·b·sen C con C por ley de cosenos
    const C = Math.acos((7 ** 2 + 14 ** 2 - 17 ** 2) / (2 * 7 * 14));
    expect(0.5 * 7 * 14 * Math.sin(C)).toBeCloseTo(Math.sqrt(2280), 10);
  });
  it('Integradora: rampa √(6² + 1,1²) ≈ 6,10; árbol 35·sen 75°/sen 57° ≈ 40,31; senderos ≈ 37,84; zona ≈ 204,67 m²', () => {
    const r = refs('integradora');
    const s = (g: number) => Math.sin((g * Math.PI) / 180);
    expect(r.A).toBeCloseTo(Math.hypot(6, 1.1), 10);
    expect(r.B).toBeCloseTo((35 * s(75)) / s(57), 10);
    expect(r.C).toBeCloseTo(Math.sqrt(20 ** 2 + 26 ** 2 - 2 * 20 * 26 * Math.cos((110 * Math.PI) / 180)), 10);
    expect(r.D).toBeCloseTo(heron(18, 23, 27).area!, 10);
    expect([r.A, r.B, r.C, r.D].map((x) => Math.round(x * 100) / 100)).toEqual([6.1, 40.31, 37.84, 204.67]);
    expect(MATEMATICA.integradora.herramientas!(mision('integradora').problema!.datos)).toEqual({ A: 'pitagoras', B: 'senos', C: 'cosenos', D: 'heron' });
  });
  it('la revisión acepta la respuesta correcta y no revela el resultado en los mensajes', () => {
    for (const m of archivo.misiones) {
      const d = m.problema!.datos;
      const rf = MATEMATICA[m.id].referencias(d);
      for (const p of m.problema!.partes) {
        const esperado = rf.find((x) => x.parte === p.id)!.valor;
        const r = { ...respuestaVacia(), valor: String(Math.round(esperado * 100) / 100).replace('.', ','), unidad: rf.find((x) => x.parte === p.id)!.unidad };
        const herr = MATEMATICA[m.id].herramientas?.(d)[p.id];
        if (herr) r.herramienta = herr;
        if (p.decision) r.opcion = MATEMATICA[m.id].decisiones(d)[p.id];
        const rev = MATEMATICA[m.id].revisar(p, r, d);
        expect(rev.filter((x) => x.tipo === 'revisar'), `${m.id} ${p.id}`).toEqual([]);
        const errado = { ...r, valor: String(Math.round(esperado * 1.3 * 100) / 100).replace('.', ',') };
        for (const x of MATEMATICA[m.id].revisar(p, errado, d)) {
          expect(x.mensaje, `${m.id} ${p.id}`).not.toContain(String(Math.round(esperado * 100) / 100).replace('.', ','));
        }
      }
    }
  });
});

describe('ejemplos de las explicaciones en texto', () => {
  it('Pitágoras: √(2² + 3²) = √13 ≈ 3,61', () => {
    const t = mision('pitagoras').video.alternativaTexto.join(' ');
    expect(t).toContain('√13 ≈ 3,61 m');
    expect(Math.sqrt(13)).toBeCloseTo(3.6056, 4);
  });
  it('Senos: b = 10·sen 65°/sen 40° ≈ 14,10', () => {
    expect(mision('senos').video.alternativaTexto.join(' ')).toContain('≈ 14,10 m');
    expect((10 * Math.sin((65 * Math.PI) / 180)) / Math.sin((40 * Math.PI) / 180)).toBeCloseTo(14.1, 2);
  });
  it('Cosenos: 25 + 49 − 35 = 39 y √39 ≈ 6,24', () => {
    expect(mision('cosenos').video.alternativaTexto.join(' ')).toContain('√39 ≈ 6,24 m');
    expect(25 + 49 - 2 * 5 * 7 * 0.5).toBe(39);
    expect(Math.sqrt(39)).toBeCloseTo(6.245, 3);
  });
  it('Herón: lados 5, 6, 9 → s = 10, √200 ≈ 14,14', () => {
    expect(mision('heron').video.alternativaTexto.join(' ')).toContain('√200 ≈ 14,14 m²');
    expect(heron(5, 6, 9).s).toBe(10);
    expect(heron(5, 6, 9).area!).toBeCloseTo(14.142, 3);
    expect(heron(2, 5, 9).area).toBeNull();
  });
});

describe('construcciones y exploradores', () => {
  it('Pitágoras: c² = a² + b² en las posiciones verificadas dentro de GeoGebra 5.4.916.2', () => {
    for (const [a, b, c] of [[2, 3, 3.605551275463989], [1, 6, 6.082762530298219], [4.5, 2.5, 5.1478150704935], [6, 6, 8.48528137423857]]) {
      expect(c ** 2).toBeCloseTo(a * a + b * b, 9);
    }
  });
  it('el explorador de la escalera da alturas reales en todo su recorrido', () => {
    for (let b = 0.5; b <= 6.5 + 1e-9; b += 0.1) expect(cateto(7, b)!).toBeGreaterThan(0);
  });
});

describe('migración de respuestas guardadas con la versión 2.2', () => {
  it('convierte «pitagoras/reto» en «misiones.pitagoras/problema» sin perder respuestas', () => {
    const viejo = estadoInicial('DEMO-01', 'demo', 'v0') as unknown as Record<string, any>;
    delete viejo.misiones;
    viejo.pitagoras = {
      pasoActual: 4,
      completados: [true, true, true, true, false, false, false, false],
      situacion: { incognita: 'si alcanza', datos: {}, porqueNoNecesario: '' },
      exploracion: { mediciones: [{ a: 1, b: 1, c: Math.SQRT2 }], relacion: 'igual', respuestas: {}, contraste: 'baja' },
      prediccion: { opcion: 'disminuye', porque: 'se inclina' },
      reto: { esquemaTexto: 'x', dibujo: null, decision: 'acercar', parteA: { valor: '6,71', unidad: 'm', decision: 'no_alcanza' }, parteB: { valor: '1,66', unidad: 'm' } },
      justificacion: { pertinencia: 'ángulo recto' },
      comprobacion: { marcas: {}, nota: '' },
      reflexion: {},
    };
    const n = migrarEstado(viejo as never);
    const p = n.misiones.pitagoras!;
    expect('pitagoras' in n).toBe(false);
    expect(p.pasoActual).toBe(5); // «Problema» pasó de paso 5 a paso 6 al agregar «Ejercicios»
    expect(p.completados.slice(0, 5)).toEqual([true, true, true, true, false]);
    expect(p.situacion.incognita).toBe('si alcanza');
    expect(p.exploracion.contraste).toBe('baja');
    expect(p.problema.respuestas.A).toEqual({ valor: '6,71', unidad: 'm', opcion: 'no_alcanza', herramienta: '' });
    expect(p.problema.respuestas.B.valor).toBe('1,66');
    expect(p.problema.decision).toBe('acercar');
    expect(p.justificacion.pertinencia).toBe('ángulo recto');
    expect('reto' in p).toBe(false);
  });
  it('migrar dos veces no cambia nada', () => {
    const e = estadoInicial('DEMO-01', 'demo', 'v0');
    const una = migrarEstado(e);
    expect(migrarEstado(JSON.parse(JSON.stringify(una)))).toEqual(una);
  });
});
