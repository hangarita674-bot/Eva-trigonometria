import { describe, expect, it } from 'vitest';
import { abrirRecuperacion, crearRecuperacion } from '../datos/recuperacion';
import { estadoInicial } from '../datos/tipos';

describe('recuperación cifrada', () => {
  it('vincula la copia a la cuenta y la revisión que leyó el docente', async () => {
    const estado = estadoInicial('EV-01', 'real', '0.5.0');
    estado.familiarizacion.texto = 'Evidencia ficticia recuperable';
    const file = await crearRecuperacion(estado, 'cuenta-propia', 'envio-original');
    expect(JSON.stringify(file.archivo)).not.toContain(estado.familiarizacion.texto);
    expect(JSON.stringify(file.archivo)).not.toContain(file.codigoTransferencia);
    expect(await abrirRecuperacion(file, 'cuenta-propia', 'EV-01', 'envio-original')).toEqual(estado);
    await expect(abrirRecuperacion(file, 'cuenta-ajena', 'EV-01', 'envio-original')).rejects.toThrow(/no corresponde/);
    await expect(abrirRecuperacion(file, 'cuenta-propia', 'EV-02', 'envio-original')).rejects.toThrow(/no corresponde/);
    await expect(abrirRecuperacion(file, 'cuenta-propia', 'EV-01', 'envio-mas-reciente')).rejects.toThrow(/servidor cambió/);
  });
});
