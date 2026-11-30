/**
 * Cola de guardado.
 *
 * Garantías:
 * 1. Las escrituras son SECUENCIALES: nunca hay dos guardados en paralelo, así
 *    que un guardado antiguo no puede terminar después de uno nuevo y pisarlo.
 * 2. Solo se escribe la versión MÁS RECIENTE: si llegan 50 cambios seguidos
 *    mientras se guarda, después se escribe una sola vez el último estado.
 * 3. Si una escritura falla, el estado vuelve a quedar pendiente (no se pierde
 *    de la memoria) y el error se informa.
 */
export class ColaGuardado<T> {
  private pendiente: T | null = null;
  private enCurso: Promise<void> | null = null;
  private readonly escribir: (valor: T) => Promise<void>;

  constructor(escribir: (valor: T) => Promise<void>) {
    this.escribir = escribir;
  }

  encolar(valor: T) {
    this.pendiente = valor;
  }

  get hayPendiente(): boolean {
    return this.pendiente !== null;
  }

  get ocupada(): boolean {
    return this.enCurso !== null;
  }

  /** Escribe todo lo pendiente; resuelve cuando ya no queda nada por guardar. */
  async vaciar(): Promise<void> {
    // Esperar la escritura en curso, si la hay.
    while (this.enCurso) {
      try {
        await this.enCurso;
      } catch {
        /* el error ya se informó a quien inició esa escritura */
      }
    }
    if (this.pendiente === null) return;
    const valor = this.pendiente;
    this.pendiente = null;
    this.enCurso = this.escribir(valor)
      .catch((e) => {
        // No perder el cambio: si no llegó algo más nuevo, se reintenta después.
        if (this.pendiente === null) this.pendiente = valor;
        throw e;
      })
      .finally(() => {
        this.enCurso = null;
      });
    await this.enCurso;
    // Si llegaron cambios durante la escritura, guardarlos también.
    if (this.pendiente !== null) await this.vaciar();
  }
}
