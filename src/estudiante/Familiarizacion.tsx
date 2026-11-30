import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, CampoTexto, EntradaNumericaUnidad } from '../componentes/basicos';
import { LienzoDibujo } from '../componentes/LienzoDibujo';
import { leerNumero, normalizarUnidad } from '../matematica/numeros';
import { useSesion } from './SesionContext';

const PISTA_PRACTICA =
  'Esta es una pista de práctica. En las misiones, las pistas van de lo general a lo específico y nunca dan el resultado final.';

/** Módulo 0: navegación y prueba de controles, sin puntuación (Tabla 4). */
export function Familiarizacion() {
  const { estado, actualizar, registrarEvento } = useSesion();
  const f = estado.familiarizacion;
  const [pista, setPista] = useState(f.usoPista);
  const [comentario, setComentario] = useState('');

  const numeroOk = leerNumero(f.valor.valor) !== null && normalizarUnidad(f.valor.unidad) === 'm';
  const dibujoOk = Boolean(f.dibujo) || f.texto.trim().length > 0;

  const cambiar = (c: Partial<typeof f>) => actualizar((e) => ({ ...e, familiarizacion: { ...e.familiarizacion, ...c } }));

  return (
    <main id="contenido">
      <h1>0. Familiarización</h1>
      <Aviso tipo="info">Esta práctica no tiene calificación. Sirve para conocer los controles antes de las misiones.</Aviso>

      <section className="tarjeta" aria-labelledby="f1">
        <h2 id="f1">1. Escribir un resultado con su unidad</h2>
        <p>
          Escribe <strong>2,5</strong> en la casilla del número y elige <strong>m</strong> como unidad. Puedes usar coma o punto.
        </p>
        <EntradaNumericaUnidad
          etiqueta="Resultado"
          valor={f.valor.valor}
          unidad={f.valor.unidad}
          onValor={(v) => cambiar({ valor: { ...f.valor, valor: v } })}
          onUnidad={(u) => cambiar({ valor: { ...f.valor, unidad: u } })}
        />
        {numeroOk && <Aviso tipo="ok">Bien: el número y la unidad quedaron registrados por separado.</Aviso>}
      </section>

      <section className="tarjeta" aria-labelledby="f2">
        <h2 id="f2">2. Representar con un dibujo o con palabras</h2>
        <p>
          Dibuja un triángulo con la herramienta «Línea recta», o descríbelo con palabras. Las dos formas son válidas en todas las
          misiones.
        </p>
        <div className="rejilla dos">
          <LienzoDibujo inicial={f.dibujo} etiqueta="Lienzo de práctica" onGuardar={(png) => cambiar({ dibujo: png })} />
          <CampoTexto
            etiqueta="O descríbelo con palabras"
            ayuda="Ej.: un triángulo con un ángulo recto abajo a la izquierda"
            valor={f.texto}
            onCambio={(v) => cambiar({ texto: v })}
          />
        </div>
      </section>

      <section className="tarjeta" aria-labelledby="f3">
        <h2 id="f3">3. Pedir una pista</h2>
        <button
          type="button"
          className="boton secundario"
          onClick={() => {
            setPista(true);
            cambiar({ usoPista: true });
            registrarEvento({ modulo: 'familiarizacion', paso: 'pista', tipo: 'pista', detalle: { nivel: 1 } });
          }}
        >
          Ver pista de práctica
        </button>
        {pista && <div className="pista">{PISTA_PRACTICA}</div>}
      </section>

      <section className="tarjeta" aria-labelledby="f4">
        <h2 id="f4">4. Observar el guardado</h2>
        <p>
          Arriba a la derecha verás <em>«Guardado en este equipo (cifrado)»</em> con la hora. Si cierras la pestaña por error,
          vuelve a entrar con tu credencial: tu trabajo seguirá ahí.
        </p>
        <CampoTexto
          etiqueta="¿Algo de los controles fue confuso? (opcional)"
          valor={comentario}
          onCambio={setComentario}
          filas={2}
        />
      </section>

      <div className="acciones extremos">
        <Link className="boton discreto" to="/estudiante">
          Volver a mis misiones
        </Link>
        <Link
          className="boton"
          to="/estudiante"
          aria-disabled={!(numeroOk && dibujoOk)}
          onClick={(e) => {
            if (!(numeroOk && dibujoOk)) {
              e.preventDefault();
              return;
            }
            cambiar({ completada: true });
            registrarEvento({
              modulo: 'familiarizacion',
              paso: 'cierre',
              tipo: 'paso_completado',
              detalle: comentario.trim() ? { comentarioControles: comentario.trim() } : {},
            });
          }}
        >
          Terminar práctica
        </Link>
      </div>
      {!(numeroOk && dibujoOk) && (
        <p className="texto-suave" style={{ textAlign: 'right', fontSize: '0.88rem' }}>
          Para terminar, completa los puntos 1 y 2.
        </p>
      )}
    </main>
  );
}
