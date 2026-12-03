import { VERSION_EVA } from '../config';
import type { SobreAES, SobreInvestigador } from '../seguridad/cripto';
import type { RegistroParticipante } from '../seguridad/credenciales';
import { obtenerRegistros } from './proveedores';
import { leerRegistro, leerRegistroReal } from './almacen';

export interface ArchivoRespaldo {
  formato: 'EVA-respaldo-v1';
  codigo: string;
  modo: string;
  generado: string;
  versionEva: string;
  /** Copia para el investigador: solo su clave privada la abre. */
  sobre: SobreInvestigador;
  /** Copia para continuar en otro computador: solo la credencial del estudiante la abre. */
  sobreEstudiante?: SobreAES;
  /** Datos de verificación del participante (hash, nunca la credencial) para continuar en otro equipo. */
  registro?: RegistroParticipante;
}

export function descargarJSON(nombre: string, contenido: unknown) {
  const blob = new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function crearRespaldo(codigo: string, cuenta?: string, actualizadoMinimo?: string): Promise<ArchivoRespaldo> {
  const r = cuenta ? await leerRegistroReal(cuenta) : await leerRegistro(codigo);
  if (!r) throw new Error('Todavía no hay nada guardado en este equipo.');
  if (actualizadoMinimo && r.actualizado < actualizadoMinimo) {
    throw new Error('El respaldo aún no incluye el último cambio. Vuelve a intentar el guardado.');
  }
  return {
    formato: 'EVA-respaldo-v1',
    codigo: r.codigo,
    modo: r.modo,
    generado: new Date().toISOString(),
    versionEva: VERSION_EVA,
    sobre: r.paraInvestigador,
    sobreEstudiante: r.paraEstudiante,
    registro: (await obtenerRegistros()).find((x) => x.codigo === codigo),
  };
}

export function nombreRespaldo(codigo: string, modo: string): string {
  const f = new Date();
  const fecha = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  const hora = `${String(f.getHours()).padStart(2, '0')}${String(f.getMinutes()).padStart(2, '0')}`;
  return `respaldo-${modo === 'demo' ? 'DEMO-' : ''}${codigo}-${fecha}-${hora}.json`;
}
