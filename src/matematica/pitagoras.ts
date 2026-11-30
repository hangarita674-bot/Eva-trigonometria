import {
  aMetros,
  dentroDeTolerancia,
  leerNumero,
  normalizarUnidad,
  TOLERANCIA_POR_DEFECTO,
  type Tolerancia,
} from './numeros';

/** Hipotenusa a partir de los dos catetos. */
export function hipotenusa(a: number, b: number): number {
  return Math.hypot(a, b);
}

/** Cateto a partir de la hipotenusa y el otro cateto. null si no existe. */
export function cateto(hip: number, otro: number): number | null {
  if (!(hip > otro) || otro < 0) return null;
  return Math.sqrt(hip * hip - otro * otro);
}

export type TipoMensaje = 'coherente' | 'revisar' | 'falta';

export interface Revision {
  tipo: TipoMensaje;
  codigo: string;
  mensaje: string;
}

export interface DatosReto {
  hipotenusa: number; // escalera
  catetoConocido: number; // distancia de la base a la pared (parte A)
  alturaObjetivo: number; // altura del aviso (parte B)
  distractor: number;
}

function cerca(x: number, y: number, tol = 0.06) {
  return Math.abs(x - y) <= Math.max(tol, Math.abs(y) * 0.01);
}

function f(n: number, d = 2) {
  return n.toLocaleString('es-CO', { maximumFractionDigits: d });
}
interface Lectura {
  metros: number | null;
  revisionPrevia: Revision | null;
}

function leerRespuesta(valor: string, unidad: string): Lectura {
  if (!valor.trim()) {
    return {
      metros: null,
      revisionPrevia: { tipo: 'falta', codigo: 'vacio', mensaje: 'Escribe tu resultado antes de revisarlo.' },
    };
  }
  const n = leerNumero(valor);
  if (n === null) {
    return {
      metros: null,
      revisionPrevia: {
        tipo: 'falta',
        codigo: 'no_numero',
        mensaje: 'Escribe solo el número en la casilla del resultado (por ejemplo 3,25) y la unidad en su propia casilla.',
      },
    };
  }
  const u = normalizarUnidad(unidad);
  if (u === '') {
    return {
      metros: null,
      revisionPrevia: {
        tipo: 'falta',
        codigo: 'sin_unidad',
        mensaje: '¿En qué unidad está tu resultado? Una longitud sin unidad no se puede interpretar.',
      },
    };
  }
  if (u === 'm²') {
    return {
      metros: null,
      revisionPrevia: {
        tipo: 'revisar',
        codigo: 'unidad_area',
        mensaje: 'Buscas una longitud (una altura), no una superficie. Revisa la unidad: ¿m o m²?',
      },
    };
  }
  const m = u === 'otra' ? null : aMetros(n, u);
  if (m === null) {
    return {
      metros: null,
      revisionPrevia: { tipo: 'falta', codigo: 'unidad_desconocida', mensaje: 'Usa m, cm o km para la unidad.' },
    };
  }
  return { metros: m, revisionPrevia: null };
}

/** Valores de referencia calculados a partir de los datos (nunca escritos a mano). */
export function referencias(d: DatosReto) {
  const alturaA = cateto(d.hipotenusa, d.catetoConocido);
  const baseB = cateto(d.hipotenusa, d.alturaObjetivo);
  if (alturaA === null || baseB === null) throw new Error('Datos del reto inválidos');
  return { alturaA, alcanza: alturaA >= d.alturaObjetivo, baseB };
}

/** Parte A: altura que alcanza la escalera con la base a la distancia dada. */
export function revisarParteA(valor: string, unidad: string, d: DatosReto, tol: Tolerancia = TOLERANCIA_POR_DEFECTO): Revision {
  const { metros, revisionPrevia } = leerRespuesta(valor, unidad);
  if (revisionPrevia || metros === null) return revisionPrevia!;
  const escalera = d.hipotenusa;
  const baseAnden = d.catetoConocido;
  const { alturaA } = referencias(d);
  if (dentroDeTolerancia(metros, alturaA, tol)) {
    return {
      tipo: 'coherente',
      codigo: 'coherente',
      mensaje:
        'Tu valor es coherente con la relación entre los tres lados. Ahora interprétalo: compáralo con la altura del aviso y decide.',
    };
  }
  if (cerca(metros, hipotenusa(escalera, baseAnden))) {
    return {
      tipo: 'revisar',
      codigo: 'sumo_cuadrados',
      mensaje:
        'Obtuviste un valor mayor que la escalera. En tu esquema, ¿la escalera es un cateto o es el lado opuesto al ángulo recto?',
    };
  }
  if (cerca(metros, escalera ** 2 - baseAnden ** 2, 0.5)) {
    return {
      tipo: 'revisar',
      codigo: 'sin_raiz',
      mensaje: 'Ese número corresponde a un área (m²). ¿Qué operación te lleva de un área a la longitud del lado?',
    };
  }
  if (cerca(metros, escalera ** 2 + baseAnden ** 2, 0.5)) {
    return {
      tipo: 'revisar',
      codigo: 'sin_raiz',
      mensaje: 'Ese número corresponde a un área (m²) y además es mayor que la escalera al cuadrado. Revisa qué lado es la escalera y qué operación te lleva de un área a una longitud.',
    };
  }
  if (metros >= escalera) {
    return {
      tipo: 'revisar',
      codigo: 'mayor_que_hipotenusa',
      mensaje:
        'La escalera no puede llegar más alto que su propia longitud. Revisa qué lado del triángulo es la escalera.',
    };
  }
  if (cerca(metros, escalera - baseAnden)) {
    return {
      tipo: 'revisar',
      codigo: 'resto_longitudes',
      mensaje:
        'Parece que restaste las longitudes directamente. La relación del triángulo rectángulo se cumple entre las áreas de los cuadrados sobre los lados, no entre los lados.',
    };
  }
  return {
    tipo: 'revisar',
    codigo: 'no_coincide',
    mensaje: 'Tu resultado no corresponde a las medidas de la situación. Vuelve a tu esquema: marca el ángulo recto y la escalera.',
  };
}

export function revisarDecisionA(decision: '' | 'alcanza' | 'no_alcanza', d: DatosReto): Revision {
  if (!decision) {
    return { tipo: 'falta', codigo: 'sin_decision', mensaje: 'Indica si la escalera alcanza el aviso.' };
  }
  const { alcanza } = referencias(d);
  if ((decision === 'alcanza') === alcanza) {
    return {
      tipo: 'coherente',
      codigo: 'decision_coherente',
      mensaje: 'Tu decisión es coherente con la comparación entre la altura alcanzada y la altura del aviso.',
    };
  }
  return {
    tipo: 'revisar',
    codigo: 'decision_incoherente',
    mensaje: 'Compara de nuevo los dos números: la altura que alcanza la escalera y la altura a la que está el aviso. ¿Cuál es mayor?',
  };
}

/** Parte B: distancia máxima de la base para alcanzar la altura objetivo. */
export function revisarParteB(valor: string, unidad: string, d: DatosReto, tol: Tolerancia = { absoluta: 0.02, relativa: 0 }): Revision {
  const { metros, revisionPrevia } = leerRespuesta(valor, unidad);
  if (revisionPrevia || metros === null) return revisionPrevia!;
  const escalera = d.hipotenusa;
  const alturaAviso = d.alturaObjetivo;
  const baseAnden = d.catetoConocido;
  const { baseB } = referencias(d);
  if (dentroDeTolerancia(metros, baseB, tol)) {
    return {
      tipo: 'coherente',
      codigo: 'coherente',
      mensaje:
        'Tu valor es coherente con la situación. ¿Qué significa en la práctica? ¿La base debe quedar a esa distancia, a más o a menos?',
    };
  }
  if (cerca(metros, baseB, 0.1)) {
    return {
      tipo: 'revisar',
      codigo: 'redondeo',
      mensaje:
        'Estás muy cerca. Revisa el redondeo: aquí unos pocos centímetros deciden si la escalera llega. Conserva al menos dos decimales.',
    };
  }
  if (cerca(metros, hipotenusa(escalera, alturaAviso))) {
    return {
      tipo: 'revisar',
      codigo: 'sumo_cuadrados',
      mensaje: 'Tu valor es mayor que la escalera. ¿Qué lado del triángulo es la escalera en este caso?',
    };
  }
  if (cerca(metros, escalera ** 2 - alturaAviso ** 2, 0.1)) {
    return {
      tipo: 'revisar',
      codigo: 'sin_raiz',
      mensaje: 'Ese número es un área (m²). Falta un paso para obtener la longitud.',
    };
  }
  if (cerca(metros, escalera - alturaAviso, 0.05)) {
    return {
      tipo: 'revisar',
      codigo: 'resto_longitudes',
      mensaje: 'Parece que restaste las longitudes directamente. Revisa la relación entre los cuadrados de los lados.',
    };
  }
  if (cerca(metros, baseAnden, 0.01)) {
    return {
      tipo: 'revisar',
      codigo: 'repite_dato',
      mensaje: `Con la base a ${f(baseAnden)} m ya viste lo que pasa en la parte A. ¿La base debe acercarse o alejarse de la pared?`,
    };
  }
  return {
    tipo: 'revisar',
    codigo: 'no_coincide',
    mensaje: 'Tu resultado no corresponde a la situación. Dibuja el nuevo triángulo: ¿qué lados conoces ahora?',
  };
}

/**
 * Autocomprobación de la revisión formativa para unos datos dados: el valor
 * correcto se reconoce como coherente y cada error frecuente recibe su propio
 * diagnóstico (sin confundirse con la respuesta correcta). Se usa en las
 * pruebas y en el panel antes de publicar datos nuevos.
 */
export function autocomprobarReto(d: DatosReto, tolA: Tolerancia, tolB: Tolerancia): string[] {
  const fallas: string[] = [];
  const { alturaA, baseB } = referencias(d);
  const fx = (n: number) => n.toFixed(4).replace('.', ',');
  const casosA: [number, string][] = [
    [alturaA, 'coherente'],
    [hipotenusa(d.hipotenusa, d.catetoConocido), 'sumo_cuadrados'],
    [d.hipotenusa - d.catetoConocido, 'resto_longitudes'],
    [d.hipotenusa ** 2 - d.catetoConocido ** 2, 'sin_raiz'],
  ];
  for (const [v, esperado] of casosA) {
    const r = revisarParteA(fx(v), 'm', d, tolA);
    if (r.codigo !== esperado) fallas.push(`Parte A: ${fx(v)} m debería diagnosticarse como «${esperado}» y se diagnostica como «${r.codigo}».`);
  }
  const casosB: [number, string][] = [
    [baseB, 'coherente'],
    [hipotenusa(d.hipotenusa, d.alturaObjetivo), 'sumo_cuadrados'],
    [d.hipotenusa ** 2 - d.alturaObjetivo ** 2, 'sin_raiz'],
    [d.catetoConocido, 'repite_dato'],
  ];
  for (const [v, esperado] of casosB) {
    const r = revisarParteB(fx(v), 'm', d, tolB);
    if (r.codigo !== esperado) fallas.push(`Parte B: ${fx(v)} m debería diagnosticarse como «${esperado}» y se diagnostica como «${r.codigo}».`);
  }
  return fallas;
}
