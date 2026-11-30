import { describe, expect, it } from 'vitest';
import { guardarEstado, leerEstado, listarRegistros } from '../datos/almacen';
import { estadoInicial, estadoMisionInicial } from '../datos/tipos';
import { claveDemo, crearParticipanteDemo, importarRegistroDemo, participantesDemo } from '../demo/demo';
import { derivarClaveAES, descifrarDeInvestigador, hashCredencial } from '../seguridad/cripto';

describe('modo demostración generado en el navegador (sin secretos en el código)', () => {
  it('crea participantes DEMO con credencial mostrada una vez; solo se guarda el hash', async () => {
    const a = await crearParticipanteDemo(1000);
    const b = await crearParticipanteDemo(1000);
    expect(a.codigo).toBe('DEMO-01');
    expect(b.codigo).toBe('DEMO-02');
    const lista = await participantesDemo();
    const crudo = JSON.stringify(lista);
    expect(crudo).not.toContain(a.credencial.replace(/-/g, ''));
    expect(crudo).not.toContain(a.credencial);
    const r = lista.find((p) => p.codigo === 'DEMO-01')!;
    expect(await hashCredencial(a.credencial.replace(/-/g, ''), r.sal, r.iteraciones)).toBe(r.hash);
  });
  it('importar el registro de un respaldo no duplica ni sobrescribe', async () => {
    const [r] = await participantesDemo();
    expect(await importarRegistroDemo(r)).toBe('ya_existia');
    expect(await importarRegistroDemo({ ...r, hash: 'otro' })).toBe('conflicto');
  });
  it('la clave de investigador de demostración se crea una vez por navegador', async () => {
    const k1 = await claveDemo();
    const k2 = await claveDemo();
    expect(k1.publica.idClave).toBe(k2.publica.idClave);
    expect(k1.publica.idClave.startsWith('DEMO-')).toBe(true);
    expect(k1.privada.extractable).toBe(false);
  });
});

describe('guardado local cifrado (IndexedDB)', () => {
  it('guarda, confirma y recupera el estado; nada queda en claro; el investigador puede descifrar', async () => {
    const { publica, privada } = await claveDemo();
    const clave = await derivarClaveAES('KX7PM29QT4WZ', btoa('sal-de-prueba-16'), 1000);
    const e = estadoInicial('DEMO-99', 'demo', 'test');
    const m = estadoMisionInicial();
    m.justificacion.pertinencia = 'Porque hay un ángulo recto entre la pared y el suelo';
    e.misiones.senos = m;
    const reg = await guardarEstado(e, clave, publica);
    const leido = await leerEstado('DEMO-99', clave);
    expect(leido?.misiones.senos?.justificacion.pertinencia).toContain('ángulo recto');
    expect(JSON.stringify(await listarRegistros())).not.toContain('ángulo recto');
    const inv = await descifrarDeInvestigador<typeof e>(privada, reg.paraInvestigador);
    expect(inv.misiones.senos?.justificacion.pertinencia).toContain('ángulo recto');
  });
});
