# EVA Trigonometría aplicada · versión 0.3 (prototipo funcional en desarrollo)

Entorno virtual de aprendizaje para la investigación doctoral *Entorno virtual de aprendizaje para resolver problemas de trigonometría aplicada con adultos de jornada nocturna: investigación basada en diseño* (Colegio Aulas Colombianas San Luis IED, Bogotá · Doctorado en Educación, UTEL).

**Dirección pública:** https://hangarita674-bot.github.io/Eva-trigonometria/
**Presentación para el director:** https://hangarita674-bot.github.io/Eva-trigonometria/#/presentacion

> **Estado:** prototipo funcional en desarrollo, en **modo demostración**. La intervención con estudiantes no se ha realizado. No se almacenan ni transmiten datos reales: los participantes ficticios y la clave del investigador de demostración se generan en el navegador de quien prueba. El pretest A, el postest B, sus solucionarios y la rúbrica **no** están en este repositorio público.

## Qué incluye esta versión

Classroom sigue siendo el organizador del curso. La plataforma es el espacio de las misiones.

| Misión | Ciclo | Estado |
|---|---|---|
| 1. Pitágoras: la escalera y el aviso | 1 | Implementada y probada (recorrido en Chrome, video y GeoGebra) |
| 2. Ley de senos: el poste al otro lado del canal | 1 | Versión preliminar probada (recorrido completo automático; video pendiente de revisión docente) |
| 3. Ley de cosenos: riego en la huerta | 2 | Versión preliminar probada (sin video configurado: explicación en texto) |
| 4. Fórmula de Herón: la huerta comunitaria | 2 | Versión preliminar probada (sin video configurado: explicación en texto) |
| 5. Misión integradora: plan del parque | 2 | Versión preliminar probada (clasificador de herramientas en lugar de GeoGebra) |

Cada misión sigue la ruta situación → predicción → video → exploración → problema → justificación → comprobación → reflexión, en tres partes de 15 a 25 min que se pueden retomar. Las construcciones GeoGebra (`public/contenido/geogebra/`) se crearon y verificaron dentro de GeoGebra (ver `docs/geogebra-modulo-1.md` y `scripts/geogebra/crear-construcciones.mjs`). Si GeoGebra o YouTube no cargan, hay explorador propio y explicación en texto.

| Función | Estado |
|---|---|
| Revisión formativa de resultados (tolerancias, unidades, errores frecuentes, sin revelar el resultado) | Implementada y probada en las 5 misiones |
| Guardado cifrado en el navegador, sin conexión, aviso de dos pestañas, respaldo para cambiar de computador | Implementado y probado |
| Actualización de la PWA por aviso, sin borrar respuestas | Implementada y probada (`e2e/actualizacion.spec.ts`) |
| Panel docente y editor de actividades con versiones y registro de cambios | Implementado (modo demostración) |
| Envío a servidor (Apps Script / Sheets) | **En desarrollo, desactivado**; requisitos en `docs/requisitos-servidor.md` |
| Pretest A, postest B, rúbrica | Fuera del repositorio público, para una implementación con acceso protegido |
| Foto del cuaderno | Preparada y desactivada |

Resultados de la última ejecución de pruebas: `docs/resultados-pruebas.md`. Publicación y actualización: `docs/publicacion-y-actualizacion.md`.

## Seguridad y datos
- No hay participantes, credenciales, hashes ni claves en el código. En modo demostración, «Crear participante de demostración» genera un participante DEMO-0n y una credencial que se muestra una sola vez; en el navegador queda solo su hash (PBKDF2).
- El código seudónimo no sirve para entrar: hace falta la credencial individual.
- Las respuestas se guardan cifradas en el navegador: una copia con la clave del estudiante y otra con la clave pública del investigador de demostración, generada en ese mismo navegador.
- Sin servicios de IA ni calificación automática de respuestas abiertas.
- Una prueba automática revisa que el repositorio no contenga claves privadas, registros de participantes ni endpoints (`src/pruebas/separacion-y-documentacion.test.ts`).

## Separación entre misiones y pruebas A y B
Los instrumentos A y B no forman parte de este código. Para comprobar que ninguna misión reutiliza sus enunciados, datos o resultados, la prueba de separación lee marcas reservadas desde `.reservado/marcas-pruebas.json` (carpeta excluida por `.gitignore`, solo en el equipo de la investigadora) o desde el secreto `MARCAS_RESERVADAS` de GitHub Actions. Sin esas marcas, la prueba se omite y lo informa.

## Comandos

```bash
npm install
npm run dev          # desarrollo local
npm test             # pruebas unitarias y de contenido (Vitest)
npm run build        # compilación en dist/
npm run test:e2e     # pruebas en navegador (Playwright)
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
