import { useId, useState } from 'react';
import { formatear } from '../matematica/numeros';
import { cateto, hipotenusa } from '../matematica/pitagoras';

/**
 * Explorador propio (alternativa de demostración a GeoGebra).
 * Funciona sin conexión y con teclado: los deslizadores son <input type="range">.
 */

const ESC = 24; // px por metro
const X0 = 48;
const Y0 = 272;

export function Deslizador({
  etiqueta,
  valor,
  min,
  max,
  paso = 0.1,
  onCambio,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso?: number;
  onCambio: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="deslizador">
      <label htmlFor={id}>
        {etiqueta}: <span className="valor">{formatear(valor, paso < 0.1 ? 2 : 1)} m</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        aria-valuetext={`${formatear(valor, paso < 0.1 ? 2 : 1)} metros`}
        onChange={(e) => onCambio(Number(e.target.value))}
      />
    </div>
  );
}

function MarcaAnguloRecto() {
  return <path d={`M${X0 + 14} ${Y0}V${Y0 - 14}H${X0}`} fill="none" stroke="#1d2430" strokeWidth="1.5" />;
}

export function ExploradorLibre({
  onRegistrar,
}: {
  onRegistrar: (m: { a: number; b: number; c: number }) => void;
}) {
  const [a, setA] = useState(4);
  const [b, setB] = useState(6);
  const c = hipotenusa(a, b);
  const xa = X0 + a * ESC;
  const yb = Y0 - b * ESC;
  return (
    <div className="explorador">
      <svg viewBox="0 0 400 300" role="img" aria-label={`Triángulo rectángulo con catetos a = ${formatear(a, 1)} m y b = ${formatear(b, 1)} m; hipotenusa c = ${formatear(c, 2)} m`}>
        <polygon points={`${X0},${Y0} ${xa},${Y0} ${X0},${yb}`} fill="#e6eef6" stroke="#1f4e79" strokeWidth="2.5" />
        <MarcaAnguloRecto />
        <text x={(X0 + xa) / 2} y={Y0 + 20} textAnchor="middle" fontSize="15" fill="#1d2430">a = {formatear(a, 1)} m</text>
        <text x={X0 - 8} y={(Y0 + yb) / 2} textAnchor="end" fontSize="15" fill="#1d2430" transform={`rotate(-90 ${X0 - 8} ${(Y0 + yb) / 2})`}>
          b = {formatear(b, 1)} m
        </text>
        <text x={(X0 + xa) / 2 + 10} y={(Y0 + yb) / 2 - 6} fontSize="15" fontWeight="600" fill="#b5651d">c = {formatear(c, 2)} m</text>
      </svg>
      <Deslizador etiqueta="Cateto a (base)" valor={a} min={1} max={10} onCambio={setA} />
      <Deslizador etiqueta="Cateto b (altura)" valor={b} min={1} max={10} onCambio={setB} />
      <table className="tabla-medidas" aria-label="Medidas actuales">
        <tbody>
          <tr><th scope="row">a²</th><td>{formatear(a * a, 2)} m²</td></tr>
          <tr><th scope="row">b²</th><td>{formatear(b * b, 2)} m²</td></tr>
          <tr><th scope="row">a² + b²</th><td>{formatear(a * a + b * b, 2)} m²</td></tr>
          <tr><th scope="row">c²</th><td>{formatear(c * c, 2)} m²</td></tr>
        </tbody>
      </table>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={() => onRegistrar({ a, b, c })}>
          Registrar esta medición
        </button>
      </div>
    </div>
  );
}

export function ExploradorEscalera({
  longitud,
  alturaObjetivo,
  baseInicial = 1,
  onCambio,
}: {
  longitud: number;
  /** Si se indica, se dibuja el aviso a esa altura y se dice si la escalera lo alcanza. */
  alturaObjetivo?: number;
  baseInicial?: number;
  onCambio?: (base: number, altura: number) => void;
}) {
  const [base, setBase] = useState(Math.min(Math.max(baseInicial, 0.5), longitud - 0.5));
  const altura = cateto(longitud, base) ?? 0;
  const xb = X0 + base * ESC;
  const yh = Y0 - altura * ESC;
  const yObj = alturaObjetivo !== undefined ? Y0 - alturaObjetivo * ESC : null;
  const alcanza = alturaObjetivo !== undefined && altura >= alturaObjetivo - 1e-9;
  return (
    <div className="explorador">
      <svg
        viewBox="0 0 400 300"
        role="img"
        aria-label={`Escalera de ${formatear(longitud, 1)} m con la base a ${formatear(base, 1)} m de la pared; alcanza ${formatear(altura, 2)} m de altura`}
      >
        <rect x={X0 - 14} y={12} width={14} height={Y0 - 12} fill="#d9dde3" />
        {yObj !== null && (
          <g>
            <line x1={X0} y1={yObj} x2={392} y2={yObj} stroke="#a3261c" strokeWidth="1.5" strokeDasharray="6 4" />
            <rect x={X0} y={yObj - 9} width={44} height={9} rx="2" fill="#f0b37e" stroke="#b5651d" />
            <text x={250} y={yObj - 6} fontSize="13" fill="#a3261c">aviso a {formatear(alturaObjetivo!, 1)} m</text>
          </g>
        )}
        <line x1={X0 - 14} y1={Y0} x2={392} y2={Y0} stroke="#8a94a3" strokeWidth="2" />
        <line x1={xb} y1={Y0} x2={X0} y2={yh} stroke="#b5651d" strokeWidth="5" strokeLinecap="round" />
        <MarcaAnguloRecto />
        <line x1={X0} y1={Y0} x2={xb} y2={Y0} stroke="#1f4e79" strokeWidth="2" strokeDasharray="5 4" />
        <text x={(X0 + xb) / 2} y={Y0 + 20} textAnchor="middle" fontSize="15" fill="#1d2430">base {formatear(base, 2)} m</text>
        <text x={X0 + 8} y={Math.max(yh + 18, 30)} fontSize="15" fontWeight="600" fill="#1f4e79">altura {formatear(altura, 2)} m</text>
        <text x={(X0 + xb) / 2 + 14} y={(Y0 + yh) / 2 + 20} fontSize="15" fill="#b5651d">escalera {formatear(longitud, 1)} m</text>
      </svg>
      <Deslizador
        etiqueta="Distancia de la base a la pared"
        valor={base}
        min={0.5}
        max={longitud - 0.5}
        paso={0.01}
        onCambio={(v) => {
          setBase(v);
          onCambio?.(v, cateto(longitud, v) ?? 0);
        }}
      />
      <p aria-live="polite">
        Altura que alcanza: <strong>{formatear(altura, 2)} m</strong>
        {alturaObjetivo !== undefined && (
          <>
            {' · '}
            <strong style={{ color: alcanza ? 'var(--ok)' : 'var(--error)' }}>{alcanza ? 'alcanza el aviso' : 'no alcanza el aviso'}</strong>
          </>
        )}
      </p>
    </div>
  );
}
