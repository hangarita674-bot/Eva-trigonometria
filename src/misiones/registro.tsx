/**
 * Piezas de interfaz propias de cada misión: explorador manipulable,
 * columnas calculadas de la tabla de mediciones y simuladores.
 */
import type { ComponentType } from 'react';
import type { IdMision } from '../contenido/tipos';
import { ExploradorEscalera, ExploradorLibre } from '../componentes/ExploradorTriangulo';
import type { RespuestaParte } from '../datos/tipos';
import { formatear, leerNumero } from '../matematica/numeros';
import { rad } from '../matematica/revision';
import {
  ClasificadorHerramientas,
  ExploradorCosenos,
  ExploradorHeron,
  ExploradorSenos,
  SimuladorAbono,
  SimuladorLote,
  SimuladorMangueras,
  SimuladorPoste,
} from './exploradores';
import { MATEMATICA } from './matematica';

type Datos = Record<string, number>;
type Medicion = Record<string, number>;

export interface UIMision {
  /** Columnas calculadas a partir de lo que anotó el estudiante. */
  columnas?: (m: Medicion) => [string, string][];
  Explorador?: ComponentType<{ onRegistrar: (m: Medicion) => void }>;
  /** Exploración que reemplaza a GeoGebra (misión integradora). */
  ExploracionPropia?: ComponentType<{ respuestas: Record<string, string>; onResponder: (id: string, valor: string) => void }>;
  Contraste?: ComponentType<{ d: Datos; onUsar: (detalle: Record<string, number>) => void }>;
  Comprobacion?: ComponentType<{ d: Datos; respuestas: Record<string, RespuestaParte>; onUsar: (detalle: Record<string, number>) => void }>;
  textoComprobacion?: string;
}

const n = (r?: RespuestaParte) => (r ? leerNumero(r.valor) : null);

export const UI: Record<IdMision, UIMision> = {
  pitagoras: {
    columnas: (m) => [
      ['a² + b²', formatear(m.a * m.a + m.b * m.b, 2)],
      ['c²', formatear(m.c * m.c, 2)],
    ],
    Explorador: ({ onRegistrar }) => <ExploradorLibre onRegistrar={(x) => onRegistrar({ ...x })} />,
    Contraste: ({ d }) => <ExploradorEscalera longitud={d.hipotenusa} />,
    Comprobacion: ({ d, onUsar }) => (
      <ExploradorEscalera longitud={d.hipotenusa} alturaObjetivo={d.alturaObjetivo} baseInicial={d.catetoConocido} onCambio={(base, altura) => onUsar({ base, altura })} />
    ),
    textoComprobacion: 'Coloca la base de la escalera a la distancia que calculaste en la parte B y observa si llega al aviso.',
  },
  senos: {
    columnas: (m) => [
      ['a / sen A', formatear(m.a / Math.sin(rad(m.A)), 2)],
      ['b / sen B', formatear(m.b / Math.sin(rad(m.B)), 2)],
    ],
    Explorador: ExploradorSenos,
    Contraste: ({ d, onUsar }) => <SimuladorPoste base={d.base} anguloA={d.anguloA} anguloB={40} onCambio={(B, AP) => onUsar({ B, AP })} />,
    Comprobacion: ({ d, onUsar }) => (
      <SimuladorPoste base={d.base} anguloA={d.anguloA} anguloB={d.anguloB} rollo={d.rollo} amarres={d.amarres} conCable onCambio={(B, AP) => onUsar({ B, AP })} />
    ),
    textoComprobacion: 'La simulación reproduce la triangulación con los ángulos medidos. Compara la distancia que muestra con la tuya y revisa si el cable alcanza.',
  },
  cosenos: {
    columnas: (m) => [
      ['a² + b²', formatear(m.a * m.a + m.b * m.b, 2)],
      ['c²', formatear(m.c * m.c, 2)],
      ['2ab · cos θ', formatear(2 * m.a * m.b * Math.cos(rad(m.angulo)), 2)],
    ],
    Explorador: ExploradorCosenos,
    Contraste: ({ d, onUsar }) => <SimuladorMangueras lado1={d.lado1} lado2={d.lado2} angulo={d.angulo} onCambio={(angulo, c) => onUsar({ angulo, c })} />,
    Comprobacion: ({ d, respuestas, onUsar }) => {
      const t = n(respuestas.B);
      return (
        <SimuladorMangueras
          lado1={d.lado1}
          lado2={d.lado2}
          angulo={t !== null && t > 10 && t < 170 ? t : d.angulo}
          disponible={d.disponible}
          onCambio={(angulo, c) => onUsar({ angulo, c })}
        />
      );
    },
    textoComprobacion: 'La simulación empieza en el ángulo que calculaste en la parte B. Ábrelo y ciérralo un poco: ¿dónde deja de alcanzar la manguera?',
  },
  heron: {
    columnas: (m) => [
      ['s', formatear((m.a + m.b + m.c) / 2, 2)],
      ['Área', m.area > 0 ? `${formatear(m.area, 2)} m²` : 'no hay triángulo'],
    ],
    Explorador: ExploradorHeron,
    Contraste: ({ d, onUsar }) => <SimuladorLote a={d.lado1} b={d.lado2} c={d.lado3} onCambio={(c, area) => onUsar({ c, area: area ?? 0 })} />,
    Comprobacion: ({ d, onUsar }) => {
      const area = MATEMATICA.heron.referencias(d)[0].valor;
      return <SimuladorAbono area={area} cobertura={d.cobertura} onCambio={(bultos) => onUsar({ bultos })} />;
    },
    textoComprobacion: 'Elige en la simulación la cantidad de bultos de tu respuesta y observa si cubren todo el lote.',
  },
  integradora: {
    ExploracionPropia: ({ respuestas, onResponder }) => <ClasificadorHerramientas respuestas={respuestas} onResponder={onResponder} />,
  },
};
