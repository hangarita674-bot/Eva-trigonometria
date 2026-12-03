import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

function ejecutar() {
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.error('La separación oficial solo se ejecuta en el equipo de custodia.');
    return 1;
  }
  const privado = process.env.MARCAS_RESERVADAS_ARCHIVO || '.reservado/marcas-pruebas.json';
  if (!existsSync(privado)) {
    console.error('Selecciona el archivo privado en el asistente o indica MARCAS_RESERVADAS_ARCHIVO.');
    return 1;
  }
  const marcas = realpathSync(privado);
  const dentro = relative(realpathSync('.'), marcas);
  const enRepositorio = !isAbsolute(dentro) && dentro !== '..' && !dentro.startsWith(`..${sep}`);
  if (enRepositorio && !dentro.startsWith(`.reservado${sep}`)) {
    console.error('Mueve el archivo de marcas fuera de la carpeta de EVA o a .reservado.');
    return 1;
  }
  const reporte = resolve(process.env.EVA_INFORME_RESERVADAS || 'resultados/informe-separacion.json');
  if (process.env.EVA_INFORME_RESERVADAS && existsSync(reporte)) {
    console.error('El informe temporal ya existe. Vuelve a abrir el asistente.');
    return 1;
  }
  mkdirSync(dirname(reporte), { recursive: true });
  if (!process.env.EVA_INFORME_RESERVADAS) rmSync(reporte, { force: true });
  const resultado = spawnSync(process.execPath, [
    'node_modules/vitest/vitest.mjs', 'run', 'src/pruebas/separacion-y-documentacion.test.ts',
  ], {
    stdio: 'inherit',
    env: { ...process.env, EVA_EXIGIR_MARCAS: '1', MARCAS_RESERVADAS_ARCHIVO: marcas, EVA_INFORME_RESERVADAS: reporte },
  });
  if (!existsSync(reporte)) {
    console.error('No se generó el informe. Comprueba que las dependencias estén instaladas.');
    return 1;
  }
  const { comprobaciones } = JSON.parse(readFileSync(reporte, 'utf8'));
  for (const p of comprobaciones) {
    console.log(`${p.numero}. ${p.estado} · ${p.titulo} · ${p.coincidencias.length} coincidencia(s)`);
    for (const c of p.coincidencias) console.log(`   ${c.marca} · ${c.ruta}${c.lugar ? ` · ${c.lugar}` : ''}`);
  }
  const completo = comprobaciones.length === 4 && comprobaciones.every((p) => ['Aprobada', 'Revisar'].includes(p.estado));
  if (!completo) console.error('La separación no se pudo aprobar.');
  else if (comprobaciones.some((p) => p.estado === 'Revisar')) console.log('Revisión manual pendiente de los avisos numéricos.');
  return completo && resultado.status === 0 ? 0 : 1;
}

process.exitCode = ejecutar();
