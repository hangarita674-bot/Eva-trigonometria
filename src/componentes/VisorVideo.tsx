import { useState } from 'react';
import { idYouTube, type ConfigMision } from '../contenido/tipos';

/**
 * Video de YouTube configurable, siempre con alternativa textual.
 * - Se usa el dominio youtube-nocookie.com (modo de privacidad mejorada).
 * - Si no hay enlace configurado, NO se inventa uno: se muestra el texto.
 * - Si el video no carga (red del colegio, bloqueo), el texto está a un clic.
 */
export function VisorVideo({
  url,
  titulo,
  alternativa,
  fuente,
}: {
  url: string | null;
  titulo: string;
  alternativa: string[];
  fuente?: ConfigMision['video']['fuente'];
}) {
  const id = idYouTube(url);
  const [verTexto, setVerTexto] = useState(!id);

  return (
    <div>
      {id ? (
        <div className="video-marco">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
            title={titulo}
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="aviso info">
          <strong>Video pendiente de configurar por el docente.</strong> Mientras tanto, la explicación está en texto.
        </div>
      )}
      {id && fuente && (
        <p className="texto-suave" style={{ fontSize: '0.85rem', marginTop: 6 }}>
          Video: «{fuente.tituloOriginal}», canal {fuente.canal} (YouTube).
        </p>
      )}
      {id && (
        <div className="acciones">
          <a className="boton secundario pequeno" href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">
            Abrir el video en YouTube
          </a>
          <button type="button" className="boton secundario pequeno" aria-expanded={verTexto} onClick={() => setVerTexto((v) => !v)}>
            {verTexto ? 'Ocultar la explicación en texto' : 'No puedo ver el video: leer la explicación'}
          </button>
        </div>
      )}
      {verTexto && (
        <div className="tarjeta suave explicacion" style={{ marginTop: 12 }}>
          <h3>{titulo}: explicación en texto</h3>
          {alternativa.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
    </div>
  );
}
