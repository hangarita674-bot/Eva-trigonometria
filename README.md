# EVA Trigonometría aplicada · versión 0.5 (prototipo funcional en desarrollo)

Entorno virtual de aprendizaje para la investigación doctoral *Entorno virtual de aprendizaje para resolver problemas de trigonometría aplicada con adultos de jornada nocturna: investigación basada en diseño* (Colegio Aulas Colombianas San Luis IED, Bogotá · Doctorado en Educación, UTEL).

**Dirección pública:** https://hangarita674-bot.github.io/Eva-trigonometria/
**Presentación para el director:** https://hangarita674-bot.github.io/Eva-trigonometria/#/presentacion

> **Estado:** la publicación predeterminada sigue en modo demostración con datos ficticios. EVA 0.5 incorpora un modo real configurable con Supabase Free. Los instrumentos reservados y sus solucionarios se cargan exclusivamente en el proyecto protegido.

## Qué incluye esta versión

Classroom organiza el curso (paquete listo para publicar a mano: `docs/classroom-paquete.md`); la plataforma es el espacio de las misiones.

| Componente | Estado |
|---|---|
| Misión 1 · Pitágoras | Implementada y probada en Chrome con datos ficticios |
| Misiones 2–5 · Senos, cosenos, Herón, integradora | Versión preliminar probada: recorrido completo automático; pendiente de revisión docente y pilotaje |
| Ruta de 9 pasos: situación, predicción, video, exploración, **ejercicios progresivos (5 por misión, con errores frecuentes diagnosticados)**, reto con interpretación, justificación, comprobación, reflexión y transferencia | Implementada; respuestas calculadas por código y verificadas |
| Videos | Pitágoras, senos y Herón (Matemáticas profe Alex), pendientes de revisión docente; cosenos e integradora con explicación en texto |
| GeoGebra | Pitágoras, senos, cosenos y Herón creados y verificados dentro de GeoGebra; explorador propio si falla |
| **Pruebas A y B** | Pantallas, guardado con control de versión, duración efectiva, entrega, habilitación docente, calificación manual de 4 dimensiones con historial, exportación y comparación descriptiva. Servidor protegido. Rúbrica de 0 a 3 en cuatro dimensiones por problema, con máximo de 48 puntos. La demostración usa problemas ficticios |
| **Guía Matemática** | Pistas programadas gratuitas, configurables por misión desde el panel en modo real. Supabase autoriza las consultas sin recibir el texto de las respuestas. Ficha técnica: `docs/guia-matematica.md` |
| Panel docente con menú lateral | Acceso docente verificado, panel principal, participantes, evidencias, contenidos, evaluación, bitácora IBD, Guía y configuración |
| Guardado cifrado, respaldo y PWA | Copia local en ambos modos, sincronización por cuenta y recuperación con un archivo cifrado del investigador en modo real |

Manuales: `docs/manual-estudiante.md`, `docs/manual-docente.md`. Servidor: `docs/instalacion-servidor.md`. Pruebas: `docs/resultados-pruebas.md`. Publicación: `docs/publicacion-y-actualizacion.md`.

## Seguridad y datos
- No hay participantes, credenciales, hashes ni claves en el código. En modo demostración, «Crear participante de demostración» genera un participante DEMO-0n y una credencial que se muestra una sola vez; en el navegador queda solo su hash (PBKDF2).
- El código seudónimo no sirve para entrar: hace falta la credencial individual.
- Las respuestas se guardan cifradas en el navegador: una copia con la clave del estudiante y otra con la clave pública del investigador de demostración, generada en ese mismo navegador.
- La Guía funciona con pistas programadas. Las respuestas abiertas se califican manualmente.
- Una prueba automática revisa que el repositorio no contenga claves privadas, registros de participantes ni endpoints (`src/pruebas/separacion-y-documentacion.test.ts`).

## Verificación, pilotaje y publicación

- La validación técnica incluye datos ficticios, permisos SQL, guardado, recuperación y recorridos en Chromium. Los resultados de cada ejecución están en `docs/resultados-pruebas.md` y en los registros del pull request.
- La Guía da pistas programadas gratuitas. GitHub Pages y Supabase Free son los servicios de funcionamiento de esta versión.
- Las misiones 2 a 5 requieren revisión didáctica. Quedan pendientes el pilotaje con los equipos del colegio, la reproducción de los videos externos en el lugar y la verificación de separación con las marcas oficiales. Estas pruebas técnicas no miden aprendizaje.
- El workflow de PR solo prueba. GitHub Pages usa la demostración por defecto. La publicación real exige selección manual desde `main` y configuración explícita, descrita en `docs/instalacion-servidor.md`.

## Separación de los instrumentos

Conserva los instrumentos A y B y sus solucionarios en Supabase, con las pruebas cerradas hasta su aplicación. Para verificar que las misiones no reutilicen material reservado, prepara un archivo local `marcas-pruebas.json` con frases distintivas de ambas formas y sus soluciones, además de números y conjuntos exclusivos cuando corresponda. Usa `frases` para la lista de textos, `numeros` para valores individuales y `conjuntos` para listas de valores. Guárdalo fuera del repositorio o dentro de `.reservado/`, excluida por Git. La CI omite expresamente esta verificación oficial. La ejecución local estricta exige las marcas y comprueba el árbol de Git y la compilación.

```bash
npm run build
MARCAS_RESERVADAS_ARCHIVO=/ruta/privada/marcas-pruebas.json npm run test:reservadas
```

## Comandos

```bash
npm install
npm run dev          # desarrollo local
npm test             # pruebas unitarias y de contenido (Vitest)
npm run build        # compilación en dist/
npm run test:e2e     # pruebas en navegador (Playwright)
npm run test:informe # ejecuta las pruebas y actualiza el informe técnico
```

Las pruebas en navegador usan una copia local de GeoGebra (`GGB_PAQUETE`, paquete node-geogebra 1.3.2) porque el entorno de pruebas no tiene internet; sin ella, prueban el explorador alternativo.

## Estructura

```
src/
  config.ts            modo, interruptores de funciones, versión
  demo/                participantes y clave de demostración generados en el navegador
  seguridad/           cifrado (WebCrypto) y credenciales
  datos/               tipos, IndexedDB, cola de guardado, respaldos, proveedores
  matematica/          números, tolerancias y revisión formativa
  misiones/            matemática, exploradores y simuladores de cada misión
  contenido/           tipos y carga de la configuración de actividades
  componentes/         video, GeoGebra, exploradores, pistas, lienzo
  estudiante/          pantallas del estudiante y misión genérica
  docente/             panel docente y editor de actividades
  presentacion/        página para el director (#/presentacion)
  pruebas/             pruebas unitarias y de contenido
public/contenido/      actividades.json y construcciones GeoGebra (.ggb)
e2e/                   pruebas en navegador
scripts/               construcciones GeoGebra e informe de pruebas
docs/                  documentación técnica y verificaciones
```
