import { useId, type ReactNode } from 'react';
import type { EstadoGuardado } from '../estudiante/SesionContext';
import { FUNCIONES, MODO } from '../config';
import type { Revision } from '../matematica/pitagoras';

export function BandaModo() {
  if (MODO !== 'demo') return null;
  return (
    <div className="banda-demo" role="note">
      Modo demostración · datos ficticios · nada se envía fuera de este equipo · instrumentos en borrador, sin validación experta
    </div>
  );
}

export function IndicadorGuardado({ estado }: { estado: EstadoGuardado }) {
  let texto = 'Sin cambios';
  let clase = '';
  switch (estado.tipo) {
    case 'pendiente':
      texto = 'Cambios por guardar…';
      clase = 'pendiente';
      break;
    case 'guardando':
      texto = 'Guardando en este equipo…';
      clase = 'guardando';
      break;
    case 'guardado':
      texto = `Guardado en este equipo (cifrado) · ${estado.hora}`;
      clase = 'guardado';
      break;
    case 'error':
      texto = `No se pudo guardar: ${estado.mensaje}`;
      clase = 'error';
      break;
  }
  return (
    <span className={`estado-guardado ${clase}`} role="status" aria-live="polite">
      <span className="punto" aria-hidden="true" />
      <span>
        {texto}
        {!FUNCIONES.envioServidor && estado.tipo === 'guardado' && (
          <span className="oculto-visual"> No se ha enviado a ningún servidor.</span>
        )}
      </span>
    </span>
  );
}

export function CampoTexto({
  etiqueta,
  ayuda,
  valor,
  onCambio,
  filas = 4,
}: {
  etiqueta: string;
  ayuda?: string;
  valor: string;
  onCambio: (v: string) => void;
  filas?: number;
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta}
        {ayuda && (
          <span className="ayuda" id={idAyuda}>
            {' '}
            {ayuda}
          </span>
        )}
      </label>
      <textarea
        id={id}
        rows={filas}
        value={valor}
        aria-describedby={ayuda ? idAyuda : undefined}
        onChange={(e) => onCambio(e.target.value)}
      />
    </div>
  );
}

export function EntradaNumericaUnidad({
  etiqueta,
  valor,
  unidad,
  onValor,
  onUnidad,
}: {
  etiqueta: string;
  valor: string;
  unidad: string;
  onValor: (v: string) => void;
  onUnidad: (u: string) => void;
}) {
  const id = useId();
  return (
    <div className="fila">
      <div className="campo">
        <label htmlFor={`${id}-v`}>{etiqueta}</label>
        <input
          id={`${id}-v`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ej.: 3,25"
          value={valor}
          onChange={(e) => onValor(e.target.value)}
        />
      </div>
      <div className="campo" style={{ flex: '0 1 150px' }}>
        <label htmlFor={`${id}-u`}>Unidad</label>
        <select id={`${id}-u`} value={unidad} onChange={(e) => onUnidad(e.target.value)}>
          <option value="">Elegir…</option>
          <option value="m">m</option>
          <option value="cm">cm</option>
          <option value="km">km</option>
          <option value="m²">m²</option>
        </select>
      </div>
    </div>
  );
}

export function MensajeRevision({ revision }: { revision: Revision | null }) {
  return (
    <div aria-live="polite">
      {revision && (
        <div className={`aviso ${revision.tipo === 'coherente' ? 'ok' : 'revisar'}`}>{revision.mensaje}</div>
      )}
    </div>
  );
}

export function Aviso({ tipo, children }: { tipo: 'info' | 'ok' | 'revisar' | 'error' | 'demo'; children: ReactNode }) {
  return <div className={`aviso ${tipo}`}>{children}</div>;
}
