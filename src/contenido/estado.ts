import type { EstadoDesarrollo } from './tipos';

export const ETIQUETA_ESTADO: Record<EstadoDesarrollo, string> = {
  probada: 'Versión implementada y probada',
  preliminar: 'Versión implementada y probada',
  en_desarrollo: 'En desarrollo',
};

export const DESCRIPCION_ESTADO: Record<EstadoDesarrollo, string> = {
  probada: 'Todos sus pasos funcionan, se verificaron con pruebas automáticas y se revisaron visualmente.',
  preliminar: 'Recorrido completo y matemática verificada con pruebas automáticas; sus textos, video y tiempos aún requieren revisión docente.',
  en_desarrollo: 'Todavía no se puede recorrer: se muestra solo su propósito.',
};
