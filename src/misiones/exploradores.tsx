/**
 * Exploradores y simuladores propios de las misiones 2 a 5. Funcionan sin
 * conexión y con teclado (deslizadores nativos). Son la alternativa
 * manipulable cuando GeoGebra no carga.
 */
import { useState } from 'react';
import { Deslizador } from '../componentes/ExploradorTriangulo';
import { formatear, formatearDato } from '../matematica/numeros';
import { grados, rad } from '../matematica/revision';
import { heron } from './matematica';

type P = [number, number];
const AZUL = '#1f4e79', NARANJA = '#b5651d', VERDE = '#1e6b45', TEXTO = '#1d2430';

/** Ajusta una figura a la caja 400×280 conservando proporciones. */
function encajar(puntos: P[], ancho = 400, alto = 280, margen = 36): (p: P) => P {
  const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const k = Math.min((ancho - 2 * margen) / Math.max(maxX - minX, 1e-6), (alto - 2 * margen) / Math.max(maxY - minY, 1e-6));
  const ox = (ancho - k * (maxX - minX)) / 2, oy = (alto - k * (maxY - minY)) / 2;
  return ([x, y]) => [ox + k * (x - minX), alto - (oy + k * (y - minY))];
}

const medio = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function Lado({ a, b, color, texto, dx = 0, dy = -8 }: { a: P; b: P; color: string; texto: string; dx?: number; dy?: number }) {
  const m = medio(a, b);
  return (
    <g>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth="3" strokeLinecap="round" />
      <text x={m[0] + dx} y={m[1] + dy} fontSize="14" fill={color} textAnchor="middle" fontWeight="600">{texto}</text>
    </g>
  );
}

function Tabla({ filas }: { filas: [string, string][] }) {
  return (
    <table className="tabla-medidas" aria-label="Valores actuales">
      <tbody>
        {filas.map(([k, v]) => (
          <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------------- Ley de senos ---------------- */
function triangulo(A: number, B: number, c: number) {
  const C = 180 - A - B;
  if (C <= 0.5) return null;
  const a = (c * Math.sin(rad(A))) / Math.sin(rad(C));
  const b = (c * Math.sin(rad(B))) / Math.sin(rad(C));
  const pA: P = [0, 0], pB: P = [c, 0], pC: P = [b * Math.cos(rad(A)), b * Math.sin(rad(A))];
  return { C, a, b, pA, pB, pC };
}

export function ExploradorSenos({ onRegistrar }: { onRegistrar: (m: Record<string, number>) => void }) {
  const [A, setA] = useState(50);
  const [B, setB] = useState(65);
  const [c, setC] = useState(6);
  const t = triangulo(A, B, c);
  return (
    <div className="explorador">
      {t ? (
        (() => {
          const f = encajar([t.pA, t.pB, t.pC]);
          const [a, b, cc] = [f(t.pA), f(t.pB), f(t.pC)];
          return (
            <svg viewBox="0 0 400 280" role="img" aria-label={`Triángulo con ángulos A ${A}°, B ${B}° y C ${formatear(t.C, 0)}°; lados a ${formatear(t.a, 2)}, b ${formatear(t.b, 2)}, c ${formatear(c, 1)}`}>
              <polygon points={`${a} ${b} ${cc}`} fill="#e6eef6" />
              <Lado a={b} b={cc} color={AZUL} texto={`a = ${formatear(t.a, 2)}`} dx={18} />
              <Lado a={a} b={cc} color={VERDE} texto={`b = ${formatear(t.b, 2)}`} dx={-18} />
              <Lado a={a} b={b} color={NARANJA} texto={`c = ${formatear(c, 1)}`} dy={20} />
              <text x={a[0] - 6} y={a[1] + 18} fontSize="13" fill={TEXTO}>A = {A}°</text>
              <text x={b[0] - 40} y={b[1] + 18} fontSize="13" fill={TEXTO}>B = {B}°</text>
              <text x={cc[0] - 20} y={cc[1] - 8} fontSize="13" fill={TEXTO}>C = {formatear(t.C, 0)}°</text>
            </svg>
          );
        })()
      ) : (
        <div className="aviso revisar">Con A + B = {A + B}° no se forma un triángulo: los tres ángulos deben sumar 180°.</div>
      )}
      <Deslizador etiqueta="Ángulo A (°)" valor={A} min={15} max={140} paso={1} onCambio={setA} />
      <Deslizador etiqueta="Ángulo B (°)" valor={B} min={15} max={140} paso={1} onCambio={setB} />
      <Deslizador etiqueta="Lado c (m)" valor={c} min={2} max={10} onCambio={setC} />
      {t && (
        <Tabla
          filas={[
            ['a / sen A', formatear(t.a / Math.sin(rad(A)), 3)],
            ['b / sen B', formatear(t.b / Math.sin(rad(B)), 3)],
            ['c / sen C', formatear(c / Math.sin(rad(t.C)), 3)],
          ]}
        />
      )}
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={!t} onClick={() => t && onRegistrar({ A, B, a: t.a, b: t.b })}>
          Registrar esta medición
        </button>
      </div>
    </div>
  );
}

/** Triangulación del poste: base y ángulo en A fijos; se mueve el ángulo en B. */
export function SimuladorPoste({
  base,
  anguloA,
  anguloB,
  rollo,
  amarres,
  conCable = false,
  onCambio,
}: {
  base: number;
  anguloA: number;
  anguloB: number;
  rollo?: number;
  amarres?: number;
  conCable?: boolean;
  onCambio?: (B: number, AP: number) => void;
}) {
  const [B, setB] = useState(anguloB);
  const t = triangulo(anguloA, B, base);
  const f = t ? encajar([t.pA, t.pB, t.pC]) : null;
  const total = t && amarres !== undefined ? t.b + amarres : null;
  return (
    <div className="explorador">
      {t && f ? (
        <svg viewBox="0 0 400 280" role="img" aria-label={`Poste visto desde A con ${anguloA}° y desde B con ${B}°; distancia de A al poste ${formatear(t.b, 2)} m`}>
          <rect x="0" y={f(t.pA)[1] - 6} width="400" height="40" fill="#dbe9f4" />
          <text x="8" y={f(t.pA)[1] + 26} fontSize="12" fill={AZUL}>orilla</text>
          <Lado a={f(t.pA)} b={f(t.pB)} color={TEXTO} texto={`AB = ${formatearDato(base)} m`} dy={20} />
          <Lado a={f(t.pA)} b={f(t.pC)} color={NARANJA} texto={`AP = ${formatear(t.b, 2)} m`} dx={-34} />
          <line x1={f(t.pB)[0]} y1={f(t.pB)[1]} x2={f(t.pC)[0]} y2={f(t.pC)[1]} stroke={AZUL} strokeWidth="2" strokeDasharray="5 4" />
          <circle cx={f(t.pC)[0]} cy={f(t.pC)[1]} r="7" fill={NARANJA} />
          <text x={f(t.pC)[0] + 10} y={f(t.pC)[1] - 6} fontSize="13" fill={TEXTO}>poste P</text>
          <text x={f(t.pA)[0] - 4} y={f(t.pA)[1] - 10} fontSize="13" fill={TEXTO}>A ({anguloA}°)</text>
          <text x={f(t.pB)[0] - 52} y={f(t.pB)[1] - 10} fontSize="13" fill={TEXTO}>B ({B}°)</text>
        </svg>
      ) : (
        <div className="aviso revisar">Con esos ángulos no se forma un triángulo.</div>
      )}
      <Deslizador
        etiqueta="Ángulo medido en B (°)"
        valor={B}
        min={20}
        max={Math.min(150, 179 - anguloA)}
        paso={1}
        onCambio={(v) => {
          setB(v);
          const n = triangulo(anguloA, v, base);
          if (n) onCambio?.(v, n.b);
        }}
      />
      {t && (
        <p aria-live="polite">
          Distancia de A al poste: <strong>{formatear(t.b, 2)} m</strong> · ángulo en el poste: {formatear(t.C, 0)}°
          {conCable && total !== null && rollo !== undefined && (
            <>
              {' · '}cable con amarres: <strong>{formatear(total, 2)} m</strong>{' '}
              <strong style={{ color: total <= rollo ? 'var(--ok)' : 'var(--error)' }}>
                {total <= rollo ? `alcanza el rollo de ${formatearDato(rollo)} m` : `no alcanza el rollo de ${formatearDato(rollo)} m`}
              </strong>
            </>
          )}
        </p>
      )}
    </div>
  );
}

/* ---------------- Ley de cosenos ---------------- */
function abiertos(a: number, b: number, theta: number) {
  const O: P = [0, 0], X: P = [b, 0], Y: P = [a * Math.cos(rad(theta)), a * Math.sin(rad(theta))];
  const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(rad(theta)));
  return { O, X, Y, c };
}

function DibujoAbierto({ a, b, theta, etiquetas }: { a: number; b: number; theta: number; etiquetas: [string, string, string] }) {
  const g = abiertos(a, b, theta);
  const f = encajar([g.O, g.X, g.Y, [0, 0.01]]);
  const [o, x, y] = [f(g.O), f(g.X), f(g.Y)];
  return (
    <svg viewBox="0 0 400 280" role="img" aria-label={`Dos lados de ${formatear(a, 1)} y ${formatear(b, 1)} con ${formatear(theta, 0)}° entre ellos; tercer lado ${formatear(g.c, 2)}`}>
      <polygon points={`${o} ${x} ${y}`} fill="#e6eef6" />
      <Lado a={o} b={y} color={VERDE} texto={etiquetas[0]} dx={-26} />
      <Lado a={o} b={x} color={AZUL} texto={etiquetas[1]} dy={20} />
      <line x1={x[0]} y1={x[1]} x2={y[0]} y2={y[1]} stroke={NARANJA} strokeWidth="3" strokeDasharray="7 4" />
      <text x={(x[0] + y[0]) / 2 + 12} y={(x[1] + y[1]) / 2} fontSize="14" fill={NARANJA} fontWeight="600">{etiquetas[2]}</text>
      <text x={o[0] + 14} y={o[1] - 10} fontSize="13" fill={TEXTO}>{formatear(theta, 0)}°</text>
    </svg>
  );
}

export function ExploradorCosenos({ onRegistrar }: { onRegistrar: (m: Record<string, number>) => void }) {
  const [a, setA] = useState(5);
  const [b, setB] = useState(7);
  const [t, setT] = useState(60);
  const g = abiertos(a, b, t);
  return (
    <div className="explorador">
      <DibujoAbierto a={a} b={b} theta={t} etiquetas={[`a = ${formatear(a, 1)}`, `b = ${formatear(b, 1)}`, `c = ${formatear(g.c, 2)}`]} />
      <Deslizador etiqueta="Lado a (m)" valor={a} min={2} max={10} onCambio={setA} />
      <Deslizador etiqueta="Lado b (m)" valor={b} min={2} max={10} onCambio={setB} />
      <Deslizador etiqueta="Ángulo entre a y b (°)" valor={t} min={10} max={170} paso={1} onCambio={setT} />
      <Tabla
        filas={[
          ['c²', `${formatear(g.c ** 2, 2)}`],
          ['a² + b²', `${formatear(a * a + b * b, 2)}`],
          ['2ab · cos θ', `${formatear(2 * a * b * Math.cos(rad(t)), 2)}`],
          ['a² + b² − 2ab · cos θ', `${formatear(a * a + b * b - 2 * a * b * Math.cos(rad(t)), 2)}`],
        ]}
      />
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={() => onRegistrar({ a, b, angulo: t, c: g.c })}>
          Registrar esta medición
        </button>
      </div>
    </div>
  );
}

export function SimuladorMangueras({
  lado1,
  lado2,
  angulo,
  disponible,
  onCambio,
}: {
  lado1: number;
  lado2: number;
  angulo: number;
  disponible?: number;
  onCambio?: (angulo: number, c: number) => void;
}) {
  const [t, setT] = useState(angulo);
  const g = abiertos(lado1, lado2, t);
  const alcanza = disponible !== undefined && g.c <= disponible + 1e-9;
  return (
    <div className="explorador">
      <DibujoAbierto a={lado1} b={lado2} theta={t} etiquetas={[`${formatearDato(lado1)} m`, `${formatearDato(lado2)} m`, `${formatear(g.c, 2)} m`]} />
      <Deslizador
        etiqueta="Ángulo entre las mangueras (°)"
        valor={t}
        min={10}
        max={170}
        paso={0.5}
        onCambio={(v) => {
          setT(v);
          onCambio?.(v, abiertos(lado1, lado2, v).c);
        }}
      />
      <p aria-live="polite">
        Distancia entre los extremos: <strong>{formatear(g.c, 2)} m</strong>
        {disponible !== undefined && (
          <>
            {' · '}
            <strong style={{ color: alcanza ? 'var(--ok)' : 'var(--error)' }}>
              {alcanza ? `la manguera de ${formatearDato(disponible)} m alcanza` : `la manguera de ${formatearDato(disponible)} m no alcanza`}
            </strong>
          </>
        )}
      </p>
    </div>
  );
}

/* ---------------- Fórmula de Herón ---------------- */
function DibujoLados({ a, b, c }: { a: number; b: number; c: number }) {
  const h = heron(a, b, c);
  if (h.area === null) {
    return (
      <div className="aviso revisar" role="status">
        Con {formatear(a, 1)}, {formatear(b, 1)} y {formatear(c, 1)} m no se forma un triángulo: el lado mayor debe ser menor que la suma de los otros dos.
      </div>
    );
  }
  // Lado c horizontal; vértice por intersección de circunferencias
  const x = (b * b + c * c - a * a) / (2 * c);
  const y = Math.sqrt(Math.max(b * b - x * x, 0));
  const pts: P[] = [[0, 0], [c, 0], [x, y]];
  const f = encajar(pts);
  const [p0, p1, p2] = pts.map(f);
  return (
    <svg viewBox="0 0 400 280" role="img" aria-label={`Triángulo de lados ${formatear(a, 1)}, ${formatear(b, 1)} y ${formatear(c, 1)}; área ${formatear(h.area, 2)}`}>
      <polygon points={`${p0} ${p1} ${p2}`} fill="#e5f2ea" />
      <Lado a={p1} b={p2} color={AZUL} texto={`a = ${formatear(a, 1)}`} dx={22} />
      <Lado a={p0} b={p2} color={VERDE} texto={`b = ${formatear(b, 1)}`} dx={-22} />
      <Lado a={p0} b={p1} color={NARANJA} texto={`c = ${formatear(c, 1)}`} dy={20} />
      <text x={(p0[0] + p1[0] + p2[0]) / 3} y={(p0[1] + p1[1] + p2[1]) / 3 + 5} fontSize="14" textAnchor="middle" fill={TEXTO} fontWeight="600">
        {formatear(h.area, 2)} m²
      </text>
    </svg>
  );
}

export function ExploradorHeron({ onRegistrar }: { onRegistrar: (m: Record<string, number>) => void }) {
  const [a, setA] = useState(6);
  const [b, setB] = useState(8);
  const [c, setC] = useState(11);
  const h = heron(a, b, c);
  return (
    <div className="explorador">
      <DibujoLados a={a} b={b} c={c} />
      <Deslizador etiqueta="Lado a (m)" valor={a} min={1} max={20} onCambio={setA} />
      <Deslizador etiqueta="Lado b (m)" valor={b} min={1} max={20} onCambio={setB} />
      <Deslizador etiqueta="Lado c (m)" valor={c} min={1} max={20} onCambio={setC} />
      <Tabla
        filas={[
          ['Semiperímetro s', formatear(h.s, 2)],
          ['s(s − a)(s − b)(s − c)', formatear(h.producto, 2)],
          ['Área', h.area === null ? 'no hay triángulo' : `${formatear(h.area, 2)} m²`],
        ]}
      />
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={() => onRegistrar({ a, b, c, area: h.area ?? 0 })}>
          Registrar esta medición
        </button>
      </div>
    </div>
  );
}

/** Dos lados fijos; se cambia el tercero y se observa el área. */
export function SimuladorLote({ a, b, c, onCambio }: { a: number; b: number; c: number; onCambio?: (c: number, area: number | null) => void }) {
  const min = Math.abs(a - b) + 0.1, max = a + b - 0.1;
  const [x, setX] = useState(Math.min(Math.max(c, min), max));
  const h = heron(a, b, x);
  return (
    <div className="explorador">
      <DibujoLados a={a} b={b} c={x} />
      <Deslizador
        etiqueta="Tercer lado (m)"
        valor={x}
        min={Number(min.toFixed(1))}
        max={Number(max.toFixed(1))}
        onCambio={(v) => {
          setX(v);
          onCambio?.(v, heron(a, b, v).area);
        }}
      />
      <p aria-live="polite">
        Área: <strong>{h.area === null ? '—' : `${formatear(h.area, 2)} m²`}</strong>
      </p>
    </div>
  );
}

/** Comprobación de Herón: área calculada y cobertura de los bultos elegidos. */
export function SimuladorAbono({ area, cobertura, onCambio }: { area: number; cobertura: number; onCambio?: (n: number) => void }) {
  const [n, setN] = useState(1);
  const cubierto = n * cobertura;
  const pct = Math.min(100, (cubierto / area) * 100);
  return (
    <div className="explorador">
      <Deslizador
        etiqueta="Bultos de abono"
        valor={n}
        min={1}
        max={Math.ceil(area / cobertura) + 3}
        paso={1}
        onCambio={(v) => {
          setN(v);
          onCambio?.(v);
        }}
      />
      <div aria-hidden="true" style={{ height: 22, borderRadius: 6, background: '#eceef1', overflow: 'hidden', margin: '8px 0' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: cubierto >= area ? 'var(--ok)' : 'var(--aviso)' }} />
      </div>
      <p aria-live="polite">
        {formatearDato(n)} bultos cubren <strong>{formatearDato(cubierto)} m²</strong> de {formatear(area, 2)} m² ·{' '}
        <strong style={{ color: cubierto >= area ? 'var(--ok)' : 'var(--error)' }}>{cubierto >= area ? 'cubren todo el lote' : 'no cubren todo el lote'}</strong>
      </p>
    </div>
  );
}

/* ---------------- Misión integradora: decidir con qué herramienta ---------------- */
export const CONFIGURACIONES = [
  { id: 'c1', texto: 'Se conocen los dos lados que forman un ángulo recto y se busca el tercero.', pertinente: 'pitagoras', porque: 'Hay un ángulo recto y se conocen dos lados: la relación entre los cuadrados de los lados resuelve la situación.' },
  { id: 'c2', texto: 'Se conocen dos ángulos y el lado entre ellos; se busca otro lado.', pertinente: 'senos', porque: 'Con dos ángulos se obtiene el tercero, y cada lado se relaciona con el seno de su ángulo opuesto.' },
  { id: 'c3', texto: 'Se conocen dos lados y el ángulo que forman (no es recto); se busca el lado opuesto a ese ángulo.', pertinente: 'cosenos', porque: 'Dos lados y el ángulo comprendido: la ley de cosenos da el tercer lado.' },
  { id: 'c4', texto: 'Se conocen los tres lados y se busca la superficie.', pertinente: 'heron', porque: 'Con los tres lados, Herón da el área sin necesitar la altura.' },
  { id: 'c5', texto: 'Se conocen los tres lados y se busca un ángulo.', pertinente: 'cosenos', porque: 'Despejando el coseno del ángulo en la ley de cosenos se obtiene el ángulo a partir de los tres lados.' },
] as const;

export function ClasificadorHerramientas({
  respuestas,
  onResponder,
}: {
  respuestas: Record<string, string>;
  onResponder: (id: string, herramienta: string) => void;
}) {
  const opciones = [
    ['pitagoras', 'Teorema de Pitágoras'],
    ['senos', 'Ley de senos'],
    ['cosenos', 'Ley de cosenos'],
    ['heron', 'Fórmula de Herón'],
  ] as const;
  return (
    <div>
      {CONFIGURACIONES.map((c, i) => {
        const elegida = respuestas[`clasif_${c.id}`];
        return (
          <fieldset key={c.id}>
            <legend>
              Situación {i + 1}. {c.texto}
            </legend>
            <div className="fila" style={{ alignItems: 'center' }}>
              {opciones.map(([id, t]) => (
                <label className="opcion" key={id} style={{ flex: '1 1 160px' }}>
                  <input type="radio" name={`clasif-${c.id}`} checked={elegida === id} onChange={() => onResponder(`clasif_${c.id}`, id)} />
                  {t}
                </label>
              ))}
            </div>
            {elegida && (
              <div className={`aviso ${elegida === c.pertinente ? 'ok' : 'revisar'}`} aria-live="polite">
                {elegida === c.pertinente ? c.porque : 'Mira qué datos se conocen: ¿hay un ángulo recto? ¿Se conoce un ángulo con su lado opuesto, o el ángulo entre dos lados? ¿Se pide un lado, un ángulo o una superficie?'}
              </div>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}

export { grados };
