const porId = (id) => document.getElementById(id);
const sesion = document.querySelector('meta[name="eva-sesion"]').content;
const estado = porId('estado');
const contenedor = porId('resultado');
let marcasImportadas;
let ultimoInforme;

function elemento(etiqueta, texto, atributos = {}) {
  const nodo = document.createElement(etiqueta);
  if (texto) nodo.textContent = texto;
  for (const [nombre, valor] of Object.entries(atributos)) nodo.setAttribute(nombre, valor);
  return nodo;
}

function limpiarInforme() {
  ultimoInforme = undefined;
  contenedor.replaceChildren();
  porId('informe').hidden = true;
  estado.textContent = '';
}

function textoPrivado(atributos) {
  return elemento('textarea', '', { rows: '4', spellcheck: 'false', autocorrect: 'off', autocomplete: 'off', ...atributos });
}

function lineas(texto) {
  return texto.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function fraseDistintiva(frase) {
  const texto = frase.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return texto.length >= 24 && texto.split(' ').length >= 4;
}

const fuentes = ['Enunciados de A', 'Solucionario de A', 'Enunciados de B', 'Solucionario de B'];
porId('fuentes').classList.add('fuentes');
const campos = fuentes.map((nombre, i) => {
  const grupo = elemento('fieldset');
  const abrir = elemento('input', '', { id: `fuente-${i}`, type: 'file', accept: '.txt,text/plain' });
  const campo = textoPrivado({ id: `frases-${i}` });
  const estadoFuente = elemento('p', '', { role: 'status' });
  abrir.addEventListener('change', async () => {
    const archivo = abrir.files[0];
    if (!archivo) return;
    try {
      if (!/\.txt$/i.test(archivo.name) || archivo.size > 250_000) throw new Error();
      const texto = await archivo.text();
      if (texto.includes('\u0000') || texto.includes('\uFFFD')) throw new Error();
      const candidatas = texto.split(/\r?\n[ \t]*\r?\n/)
        .flatMap((parrafo) => parrafo.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+(?=[¿¡\p{Lu}\d])/u))
        .map((x) => x.trim())
        .filter(fraseDistintiva);
      campo.value = [...new Set(candidatas)].slice(0, 24).join('\n');
      estadoFuente.textContent = candidatas.length
        ? 'Revisa las frases sugeridas. Conserva fragmentos distintivos y quita encabezados o instrucciones comunes.'
        : 'No encontré frases candidatas. Pega fragmentos distintivos en el recuadro.';
      porId('confirmado').checked = false;
      limpiarInforme();
    } catch {
      estadoFuente.textContent = 'Selecciona una copia en texto UTF‑8 (.txt) o pega fragmentos en el recuadro.';
    } finally {
      abrir.value = '';
    }
  });
  grupo.append(elemento('legend', nombre), elemento('label', `Abrir texto · ${nombre}`, { for: abrir.id }), abrir,
    elemento('label', `Frases · ${nombre}`, { for: campo.id }), campo, estadoFuente);
  porId('fuentes').append(grupo);
  return campo;
});

for (const campo of [...campos, porId('conjuntos'), porId('numeros')]) {
  campo.spellcheck = false;
  campo.setAttribute('autocomplete', 'off');
  campo.setAttribute('autocorrect', 'off');
  campo.addEventListener('input', () => {
    porId('confirmado').checked = false;
    limpiarInforme();
  });
}

function numero(valor) {
  const limpio = valor.trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(limpio) || !Number.isFinite(Number(limpio))) {
    throw new Error('Usa solo números. Para decimales se admite coma o punto. Separa los valores de cada conjunto con punto y coma.');
  }
  return Number(limpio);
}

function prepararMarcas() {
  const grupos = campos.map((campo) => lineas(campo.value));
  if (grupos.some((g) => g.length === 0)) throw new Error('Incluye frases en los cuatro recuadros de enunciados y solucionarios.');
  const frases = [...new Set(grupos.flat())];
  if (frases.length < 6 || frases.some((frase) => !fraseDistintiva(frase))) {
    throw new Error('Conserva al menos seis frases distintas de cuatro palabras y 24 caracteres o más.');
  }
  const conjuntos = lineas(porId('conjuntos').value).map((linea) => [...new Set(linea.split(';').map(numero))]);
  if (!conjuntos.some((c) => c.length >= 3) || conjuntos.some((c) => c.length < 2)) {
    throw new Error('Incluye al menos un conjunto de tres valores distintos. Cada conjunto debe tener por lo menos dos valores.');
  }
  if (!porId('confirmado').checked) throw new Error('Marca la casilla de revisión cuando confirmes que las marcas representan A y B.');
  return { frases, conjuntos, numeros: [...new Set(lineas(porId('numeros').value).map(numero))] };
}

porId('quitar').addEventListener('click', () => {
  marcasImportadas = undefined;
  porId('existente').value = '';
  porId('archivo-listo').textContent = '';
  porId('quitar').hidden = true;
  porId('crear').open = true;
  limpiarInforme();
});

porId('existente').addEventListener('change', async () => {
  marcasImportadas = undefined;
  limpiarInforme();
  const mensaje = porId('archivo-listo');
  porId('quitar').hidden = true;
  const archivo = porId('existente').files[0];
  if (!archivo) {
    mensaje.textContent = '';
    return;
  }
  try {
    if (archivo.size > 512_000) throw new Error();
    marcasImportadas = JSON.parse(await archivo.text());
    if (!marcasImportadas || typeof marcasImportadas !== 'object' || Array.isArray(marcasImportadas)) throw new Error();
    mensaje.textContent = 'Archivo privado seleccionado. Pulsa Verificar separación para validarlo.';
    porId('crear').open = false;
    porId('quitar').hidden = false;
  } catch {
    marcasImportadas = undefined;
    porId('existente').value = '';
    mensaje.textContent = 'Selecciona un archivo JSON de marcas o prepara uno nuevo.';
  }
});

function descargar(nombre, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = elemento('a', '', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

porId('guardar').addEventListener('click', () => {
  try {
    descargar('marcas-pruebas.json', JSON.stringify(prepararMarcas(), null, 2) + '\n', 'application/json');
    estado.textContent = 'Se descargaron las marcas privadas. Guárdalas en tu carpeta de custodia, fuera de EVA.';
  } catch (e) {
    estado.textContent = e.message;
  }
});

async function solicitar(ruta, datos) {
  const r = await fetch(ruta, {
    method: 'POST',
    headers: { 'X-EVA-Sesion': sesion, 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  const respuesta = await r.json();
  if (!r.ok) throw new Error(respuesta.error);
  return respuesta;
}

function fraseFinal(informe) {
  if (!informe.procesoExitoso) {
    return informe.comprobaciones.some((p) => !['Aprobada', 'Revisar'].includes(p.estado))
      ? 'La separación no se pudo aprobar. Revisa los resultados de las cuatro comprobaciones.'
      : 'Los cuatro resultados están disponibles, pero falló un control adicional del repositorio. Consulta la ejecución desde la terminal.';
  }
  if (informe.comprobaciones.some((p) => p.estado === 'Revisar')) {
    return 'Sin coincidencias que bloqueen. Revisa los avisos numéricos señalados antes de dar por cerrada la comprobación.';
  }
  return 'No se detectaron coincidencias con las marcas seleccionadas.';
}

const descripcion = (c) => `${c.marca} · ${c.tipo} · ${c.ruta}${c.lugar ? ` · ${c.lugar}` : ''}`;

function presentar(informe) {
  contenedor.replaceChildren();
  for (const p of informe.comprobaciones) {
    const clase = p.estado === 'Aprobada' ? '' : p.estado === 'Revisar' ? 'revision' : 'error';
    const bloque = elemento('article', '', { class: `resultado ${clase}` });
    bloque.append(elemento('h3', `${p.numero}. ${p.titulo} · ${p.estado}`), elemento('p', p.detalle));
    if (p.coincidencias.length) {
      const lista = elemento('ul');
      for (const c of p.coincidencias) lista.append(elemento('li', descripcion(c)));
      bloque.append(lista);
    }
    contenedor.append(bloque);
  }
  porId('informe').hidden = false;
  estado.textContent = fraseFinal(informe);
}

porId('verificar').addEventListener('click', async () => {
  limpiarInforme();
  const boton = porId('verificar');
  try {
    const marcas = marcasImportadas ?? prepararMarcas();
    boton.disabled = true;
    porId('cerrar').disabled = true;
    document.querySelector('section[aria-label=Preparación]').inert = true;
    estado.textContent = 'Comprobando los archivos locales de EVA…';
    ultimoInforme = await solicitar('/verificar', marcas);
    presentar(ultimoInforme);
  } catch (e) {
    estado.textContent = e.message || 'No se pudo iniciar la comprobación.';
  } finally {
    boton.disabled = false;
    porId('cerrar').disabled = false;
    document.querySelector('section[aria-label=Preparación]').inert = false;
  }
});

porId('informe').addEventListener('click', () => {
  if (!ultimoInforme) return;
  const partes = ['Informe local de separación · EVA', new Date().toLocaleString('es-CO'), '', fraseFinal(ultimoInforme), ''];
  for (const p of ultimoInforme.comprobaciones) {
    partes.push(`${p.numero}. ${p.titulo} · ${p.estado}`, p.detalle, ...p.coincidencias.map((c) => '  ' + descripcion(c)), '');
  }
  partes.push('F identifica una frase, C un conjunto y N un número de tu archivo privado, en el orden en que aparecen.', '');
  descargar('informe-separacion.txt', partes.join('\n'), 'text/plain;charset=utf-8');
});

porId('cerrar').addEventListener('click', async () => {
  try {
    await solicitar('/cerrar', {});
    marcasImportadas = undefined;
    ultimoInforme = undefined;
    for (const campo of document.querySelectorAll('input, textarea')) campo.value = '';
    document.querySelector('main').replaceChildren(elemento('h1', 'Asistente cerrado'),
      elemento('p', 'Ya puedes cerrar esta pestaña.'));
  } catch {
    estado.textContent = 'Cierra esta pestaña y la ventana que abrió el asistente.';
  }
});
