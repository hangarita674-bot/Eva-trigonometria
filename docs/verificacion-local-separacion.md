# Verificar A y B en el computador de custodia

El asistente compara marcas que tú eliges con los archivos de EVA. Los instrumentos originales, los solucionarios, el archivo de marcas y el informe se guardan únicamente en el equipo de custodia. Durante la comprobación se crea una copia temporal de las marcas en este equipo. El asistente la elimina al terminar normalmente. Puedes usarlo sin una cuenta de GitHub, una cuenta de Supabase ni las contraseñas de EVA. Usa un navegador local de confianza y una carpeta que no se sincronice con servicios externos.

## Abrir el asistente

1. Instala [Node.js 24 LTS](https://nodejs.org/es/download) si aún no está en el equipo. Requiere internet para esta instalación y para descargar las dependencias de EVA por primera vez.
2. Descarga y descomprime el [ZIP de la rama eva-0.5](https://github.com/hangarita674-bot/Eva-trigonometria/archive/refs/heads/eva-0.5.zip). Abre la carpeta descomprimida.
3. En Windows, abre **verificar-separacion.cmd**. En macOS, abre **verificar-separacion.command**. Si tu equipo requiere la terminal o usas Linux, abre una terminal en la carpeta descomprimida, ejecuta `npm ci` una vez y luego `npm run asistente:reservadas`.
4. Espera a que se abra **Verificar la separación de A y B**. Si no se abre el navegador, copia en la barra de direcciones la dirección que muestra la ventana del asistente. Empieza por `http://127.0.0.1:`. Puedes desconectar internet una vez abierta la página, antes de seleccionar material de custodia.

## Elegir el archivo o preparar las marcas

- **Ya tienes un JSON privado.** En **Si ya tienes un archivo privado de marcas, ábrelo aquí**, selecciona ese JSON. Si es de una versión anterior, comprueba que tenga al menos seis frases distintivas y un conjunto de al menos tres valores distintos, con algún valor poco habitual.
- **Vas a crearlo.** Abre **Preparar un archivo nuevo**. En cada uno de los cuatro recuadros, selecciona una copia en texto `.txt` UTF‑8 o pega fragmentos directamente. Para Word, usa **Guardar una copia** como texto sin formato. Para un PDF con texto seleccionable, copia solo los fragmentos al recuadro. En un PDF escaneado, transcribe los fragmentos desde el original. Los originales no se modifican.
- Conserva al menos seis frases distintas en total y una o más de cada recuadro. Elige fragmentos con contexto, magnitudes o redacción propia de un problema o su solución. Termina cada fragmento con una palabra completa. Omite títulos, fórmulas aisladas e instrucciones como «muestra tus cálculos». El asistente sugiere frases cuando abres un texto. Tú confirmas la selección.
- En **Conjuntos de datos por problema**, escribe una línea por problema y separa los valores con punto y coma. Usa datos que juntos caractericen ese problema. Incluye al menos un conjunto de tres valores distintos con algún valor poco habitual. En **Valores individuales** puedes añadir números inusuales, uno por línea. Evita constantes y números habituales usados en muchas actividades. Para decimales usa coma o punto y escribe los valores sin separadores de miles.
- Marca la casilla de revisión. Si prefieres reutilizar las marcas, usa **Descargar marcas privadas** y guarda el archivo en la carpeta de custodia. Si luego quieres volver a preparar el archivo, pulsa **Quitar archivo seleccionado**.

## Ejecutar y entender el resultado

Pulsa **Verificar separación**. Aparecen cuatro renglones de comprobación.

| Comprobación | Qué busca |
|---|---|
| 1. Las marcas están listas | Valida el archivo y los mínimos de frases y conjuntos. Tú confirmas que las marcas representen ambas pruebas y sus soluciones. |
| 2. Frases en el repositorio y los archivos públicos | Compara los fragmentos con los archivos de texto. En una copia ZIP revisa los archivos incluidos. En un clon revisa los archivos rastreados por Git y los de `public`. |
| 3. Frases en el paquete compilado | Revisa el texto y JavaScript de la compilación local del código del PR en modo demostración. |
| 4. Datos y conjuntos en las misiones y en la copia compilada | Busca por problema o ejercicio los datos estructurados y las cantidades expresadas con unidades, en el archivo de actividades de origen y su copia de compilación. |

Las frases se comparan después de normalizar espacios y puntuación. Una frase coincidente o un conjunto de tres o más valores distintos con algún valor poco habitual se indica como **Coincidencias**. El conjunto debe aparecer en el mismo problema o ejercicio. Un valor suelto poco habitual, un par o un conjunto formado solo por números frecuentes se indica como **Revisar**. Los números individuales frecuentes se ignoran. Los estados **Error** o **No ejecutada** requieren corregir la entrada o completar la ejecución. El asistente busca marcas seleccionadas y texto legible. No hace reconocimiento de imágenes, búsqueda de paráfrasis ni equivalencias de unidades ni evaluación de todas las constantes del JavaScript.

Si ves una coincidencia, el informe muestra su ubicación y un código. **F** es una frase, **C** un conjunto y **N** un número. El número que sigue a la letra indica su posición en el archivo privado. Pulsa **Descargar informe** para guardar una copia de texto sin transcribir los enunciados ni los valores de custodia. Guarda ese informe localmente. Al terminar pulsa **Cerrar asistente**.

## Ejecutar desde la terminal

Puedes usar el mismo comprobador si ya tienes las marcas en JSON. El formato admite las listas `frases`, `conjuntos` y `numeros`. Para la ruta de ejemplo elige siempre una carpeta de custodia. El comando deja un informe JSON local en `resultados/informe-separacion.json`, que Git ignora.

macOS o Linux:

```bash
npm run build
MARCAS_RESERVADAS_ARCHIVO="/ruta/privada/marcas-pruebas.json" npm run test:reservadas
```

PowerShell en Windows:

```powershell
npm run build
$env:MARCAS_RESERVADAS_ARCHIVO = "C:\Custodia\marcas-pruebas.json"
npm run test:reservadas
```

Para el PR, puedes comunicar solo si quedaron **Aprobadas**, **Revisar**, **Coincidencias**, **Error** o **No ejecutada**. Conserva el material reservado y el informe detallado en el equipo de custodia. Una ejecución que use ejemplos ficticios verifica el funcionamiento del asistente.
