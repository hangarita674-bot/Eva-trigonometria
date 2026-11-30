import { describe, expect, it } from 'vitest';
import { ColaGuardado } from '../datos/cola';

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('cola de guardado', () => {
  it('50 cambios seguidos: escrituras nunca simultáneas y el último estado queda guardado', async () => {
    let activos = 0;
    let maxActivos = 0;
    const escritos: number[] = [];
    const cola = new ColaGuardado<number>(async (v) => {
      activos++;
      maxActivos = Math.max(maxActivos, activos);
      await esperar(Math.random() * 8);
      escritos.push(v);
      activos--;
    });
    const promesas: Promise<void>[] = [];
    for (let i = 1; i <= 50; i++) {
      cola.encolar(i);
      if (i % 3 === 0) promesas.push(cola.vaciar());
      await esperar(Math.random() * 3);
    }
    promesas.push(cola.vaciar());
    await Promise.all(promesas);
    expect(maxActivos).toBe(1);
    expect(escritos.at(-1)).toBe(50);
    // Las escrituras van en orden creciente: nunca se escribe un estado viejo después de uno nuevo
    expect([...escritos].sort((a, b) => a - b)).toEqual(escritos);
    expect(cola.hayPendiente).toBe(false);
  });

  it('si una escritura falla, el cambio sigue pendiente y se guarda en el siguiente intento', async () => {
    let fallar = true;
    const escritos: string[] = [];
    const cola = new ColaGuardado<string>(async (v) => {
      if (fallar) throw new Error('disco lleno');
      escritos.push(v);
    });
    cola.encolar('respuesta');
    await expect(cola.vaciar()).rejects.toThrow('disco lleno');
    expect(cola.hayPendiente).toBe(true);
    fallar = false;
    await cola.vaciar();
    expect(escritos).toEqual(['respuesta']);
  });

  it('un cambio que llega durante un fallo no se pierde ni se reemplaza por uno viejo', async () => {
    let n = 0;
    const escritos: string[] = [];
    const cola = new ColaGuardado<string>(async (v) => {
      n++;
      if (n === 1) {
        cola.encolar('nuevo');
        throw new Error('falla');
      }
      escritos.push(v);
    });
    cola.encolar('viejo');
    await expect(cola.vaciar()).rejects.toThrow();
    await cola.vaciar();
    expect(escritos).toEqual(['nuevo']);
  });
});
