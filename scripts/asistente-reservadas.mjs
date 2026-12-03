import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const npm = process.env.npm_execpath;
if (process.env.GITHUB_ACTIONS === 'true' || !npm) {
  console.error('Abre el asistente local con npm run asistente:reservadas.');
  process.exit(1);
}

const UI = new URL('./asistente-reservadas/', import.meta.url);
const sesion = randomBytes(24).toString('hex');
const portada = readFileSync(new URL('inicio.html', UI), 'utf8').replace('__SESION__', sesion);

function ejecutar(nombre, env = {}, stdio = 'ignore') {
  return new Promise((resolve) => {
    const proceso = spawn(process.execPath, [npm, 'run', nombre], { stdio, env: { ...process.env, ...env } });
    proceso.on('error', () => resolve(1));
    proceso.on('exit', (codigo) => resolve(codigo ?? 1));
  });
}

console.log('Preparando la compilación local de EVA. Todavía no selecciones documentos privados.');
const build = await ejecutar('build', {
  VITE_EVA_MODO: 'demo', VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '',
  VITE_SUPABASE_ANON_KEY: '', VITE_EVA_CLAVE_PUBLICA: '',
}, 'inherit');
if (build !== 0) process.exit(build);

function responder(res, codigo, tipo, contenido) {
  res.writeHead(codigo, {
    'Content-Type': tipo,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  res.end(contenido);
}
const json = (res, codigo, valor) => responder(res, codigo, 'application/json; charset=utf-8', JSON.stringify(valor));

let ocupado = false;
const servidor = createServer(async (req, res) => {
  const host = `127.0.0.1:${servidor.address().port}`;
  if (req.headers.host !== host) return json(res, 403, { error: 'Usa la dirección local que indicó el asistente.' });
  if (req.method === 'GET') {
    if (req.url === '/') return responder(res, 200, 'text/html; charset=utf-8', portada);
    if (req.url === '/pantalla.js') return responder(res, 200, 'text/javascript; charset=utf-8', readFileSync(new URL('pantalla.js', UI)));
    if (req.url === '/estilo.css') return responder(res, 200, 'text/css; charset=utf-8', readFileSync(new URL('estilo.css', UI)));
  }
  if (req.method !== 'POST' || req.headers['x-eva-sesion'] !== sesion ||
      (req.headers.origin && req.headers.origin !== `http://${host}`)) return json(res, 403, { error: 'Abre nuevamente el asistente.' });
  if (ocupado) return json(res, 409, { error: 'Espera a que termine la comprobación actual.' });
  if (req.url === '/cerrar') {
    json(res, 200, { cerrado: true });
    servidor.close();
    return;
  }
  if (req.url !== '/verificar') return json(res, 404, { error: 'Acción desconocida.' });

  ocupado = true;
  let temporal;
  try {
    const fragmentos = [];
    let tamano = 0;
    for await (const parte of req) {
      tamano += parte.byteLength;
      if (tamano > 512_000) {
        json(res, 413, { error: 'El archivo de marcas supera el tamaño admitido.' });
        return;
      }
      fragmentos.push(parte);
    }

    temporal = mkdtempSync(join(tmpdir(), 'eva-reservadas-'));
    const rutaMarcas = join(temporal, 'marcas-pruebas.json');
    const rutaInforme = join(temporal, 'informe-separacion.json');
    writeFileSync(rutaMarcas, Buffer.concat(fragmentos), { mode: 0o600 });
    const codigo = await ejecutar('test:reservadas', {
      MARCAS_RESERVADAS_ARCHIVO: rutaMarcas, EVA_INFORME_RESERVADAS: rutaInforme,
    });
    const informe = JSON.parse(readFileSync(rutaInforme, 'utf8'));
    json(res, 200, { ...informe, procesoExitoso: codigo === 0 });
  } catch {
    json(res, 500, { error: 'No se pudo ejecutar la verificación local. Cierra el asistente y ábrelo de nuevo.' });
  } finally {
    if (temporal) rmSync(temporal, { recursive: true, force: true });
    ocupado = false;
  }
});

servidor.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${servidor.address().port}/`;
  console.log(`Abre esta dirección en el navegador de este equipo: ${url}`);
  if (process.env.EVA_NO_ABRIR_NAVEGADOR === '1') return;
  const [comando, ...args] = process.platform === 'win32'
    ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', url];
  spawn(comando, args, { stdio: 'ignore' }).on('error', () => {});
});
