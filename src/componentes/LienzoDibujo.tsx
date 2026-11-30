import { useEffect, useRef, useState } from 'react';

type Herramienta = 'trazo' | 'recta';
interface Trazo {
  tipo: Herramienta;
  puntos: [number, number][];
}

const ANCHO = 640;
const ALTO = 360;

/**
 * Lienzo simple para esquemas. Siempre va acompañado de una alternativa en
 * texto (lo decide el componente que lo usa), porque no todos pueden o
 * quieren dibujar con el ratón o el dedo.
 */
export function LienzoDibujo({
  inicial,
  onGuardar,
  etiqueta,
}: {
  inicial: string | null;
  onGuardar: (png: string | null) => void;
  etiqueta: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [trazos, setTrazos] = useState<Trazo[]>([]);
  const [herr, setHerr] = useState<Herramienta>('recta');
  const actual = useRef<Trazo | null>(null);
  const fondo = useRef<HTMLImageElement | null>(null);

  // Cargar dibujo guardado como fondo.
  useEffect(() => {
    if (!inicial) return;
    const img = new Image();
    img.onload = () => {
      fondo.current = img;
      pintar([]);
    };
    img.src = inicial;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pintar(lista: Trazo[], extra?: Trazo | null) {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ANCHO, ALTO);
    // cuadrícula suave
    ctx.strokeStyle = '#eef0f3';
    ctx.lineWidth = 1;
    for (let x = 0; x <= ANCHO; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ALTO); ctx.stroke();
    }
    for (let y = 0; y <= ALTO; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ANCHO, y); ctx.stroke();
    }
    if (fondo.current) ctx.drawImage(fondo.current, 0, 0, ANCHO, ALTO);
    ctx.strokeStyle = '#1d2430';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const t of extra ? [...lista, extra] : lista) {
      if (t.puntos.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(...t.puntos[0]);
      if (t.tipo === 'recta') ctx.lineTo(...t.puntos[t.puntos.length - 1]);
      else for (const p of t.puntos.slice(1)) ctx.lineTo(...p);
      ctx.stroke();
    }
  }

  useEffect(() => pintar(trazos), [trazos]); // eslint-disable-line react-hooks/exhaustive-deps

  function punto(e: React.PointerEvent<HTMLCanvasElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * ANCHO, ((e.clientY - r.top) / r.height) * ALTO];
  }

  function exportar(lista: Trazo[]) {
    pintar(lista);
    const vacio = lista.length === 0 && !fondo.current;
    onGuardar(vacio ? null : canvas.current!.toDataURL('image/png'));
  }

  return (
    <div className="lienzo-contenedor">
      <div className="herramientas" role="toolbar" aria-label="Herramientas de dibujo">
        <button type="button" className="boton secundario pequeno" aria-pressed={herr === 'recta'} onClick={() => setHerr('recta')}>
          Línea recta
        </button>
        <button type="button" className="boton secundario pequeno" aria-pressed={herr === 'trazo'} onClick={() => setHerr('trazo')}>
          Trazo libre
        </button>
        <button
          type="button"
          className="boton secundario pequeno"
          disabled={!trazos.length}
          onClick={() => {
            const l = trazos.slice(0, -1);
            setTrazos(l);
            exportar(l);
          }}
        >
          Deshacer
        </button>
        <button
          type="button"
          className="boton secundario pequeno"
          onClick={() => {
            fondo.current = null;
            setTrazos([]);
            exportar([]);
          }}
        >
          Borrar todo
        </button>
      </div>
      <canvas
        ref={canvas}
        width={ANCHO}
        height={ALTO}
        role="img"
        aria-label={etiqueta}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          actual.current = { tipo: herr, puntos: [punto(e)] };
        }}
        onPointerMove={(e) => {
          if (!actual.current) return;
          const p = punto(e);
          if (actual.current.tipo === 'recta') actual.current.puntos = [actual.current.puntos[0], p];
          else actual.current.puntos.push(p);
          pintar(trazos, actual.current);
        }}
        onPointerUp={() => {
          const t = actual.current;
          actual.current = null;
          if (!t || t.puntos.length < 2) return;
          const l = [...trazos, t];
          setTrazos(l);
          exportar(l);
        }}
      />
    </div>
  );
}
