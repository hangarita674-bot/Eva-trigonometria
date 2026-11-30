import { useState } from 'react';

/**
 * Pistas graduadas: se revelan una a una, por decisión del estudiante.
 * Cada solicitud se registra como contexto del proceso (no como puntaje).
 */
export function PistaGraduada({
  titulo = 'Pistas',
  pistas,
  reveladasIniciales = 0,
  onSolicitar,
}: {
  titulo?: string;
  pistas: readonly string[];
  reveladasIniciales?: number;
  onSolicitar: (nivel: number) => void;
}) {
  const [reveladas, setReveladas] = useState(reveladasIniciales);
  const siguiente = reveladas + 1;
  const nombres = ['comprensión', 'representación', 'procedimiento'];
  return (
    <div className="tarjeta suave" aria-live="polite">
      <h3>{titulo}</h3>
      <p className="texto-suave" style={{ fontSize: '0.9rem' }}>
        Úsalas si las necesitas. Van de lo general a lo específico y ninguna da el resultado.
      </p>
      {pistas.slice(0, reveladas).map((p, i) => (
        <div className="pista" key={i}>
          <strong>
            Pista {i + 1} ({nombres[i] ?? 'apoyo'}):
          </strong>{' '}
          {p}
        </div>
      ))}
      {reveladas < pistas.length ? (
        <button
          type="button"
          className="boton secundario pequeno"
          onClick={() => {
            setReveladas(siguiente);
            onSolicitar(siguiente);
          }}
        >
          Ver pista {siguiente} de {pistas.length}
        </button>
      ) : (
        <p className="texto-suave" style={{ fontSize: '0.9rem', marginTop: 8 }}>
          Ya viste todas las pistas. Si sigues con dudas, escribe en tu justificación qué te genera duda.
        </p>
      )}
    </div>
  );
}
