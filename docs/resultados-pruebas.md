# Resultados de las pruebas automatizadas

Ejecución: 30 de noviembre de 2026 a las 3:53 p. m. (hora de Bogotá). Generado por `scripts/informe-pruebas.mjs` a partir de los informes de Vitest y Playwright: no se edita a mano.

## Resumen

| Tipo | Pruebas | Correctas | Fallidas |
|---|---|---|---|
| Unitarias y de contenido (Vitest) | 91 | 90 | 0 |
| En navegador Chrome (Playwright) | 19 | 19 | 0 |

## Pruebas en navegador

| Archivo | Prueba | Resultado | Duración |
|---|---|---|---|
| actualizacion.spec.ts | publicar una versión nueva: aviso, actualización y respuestas intactas | Correcta | 8.0 s |
| flujo.spec.ts | el código de investigación y una credencial falsa no permiten entrar | Correcta | 0.4 s |
| flujo.spec.ts | misión completa de Pitágoras en tres partes, con video, GeoGebra, simulación y panel docente | Correcta | 5.3 s |
| flujo.spec.ts | el docente edita una actividad, registra el cambio y la deshabilita: su enlace deja de abrirla | Correcta | 1.6 s |
| flujo.spec.ts | si GeoGebra no carga, aparece el explorador alternativo y la misión sigue | Correcta | 0.6 s |
| guardado.spec.ts | cerrar el navegador (perfil persistente) y volver a abrirlo: las respuestas siguen ahí | Correcta | 1.8 s |
| guardado.spec.ts | cierre brusco inmediatamente después de escribir: se mide qué se conserva (observado: Se perdió solo la última edición sin guardar (< 0,4 s)) | Correcta | 1.7 s |
| guardado.spec.ts | sin conexión: se sigue trabajando, se guarda y se recupera al recargar sin red | Correcta | 1.1 s |
| guardado.spec.ts | guardados consecutivos: 60 cambios rápidos en varios campos y recarga inmediata | Correcta | 2.5 s |
| guardado.spec.ts | cambiar de computador: el respaldo descargado se carga en otro equipo con la misma credencial | Correcta | 2.7 s |
| guardado.spec.ts | la misma sesión abierta en dos pestañas muestra una advertencia | Correcta | 1.0 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de senos: medición indirecta» y lectura en el panel docente | Correcta | 4.5 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de cosenos: distancias entre extremos» y lectura en el panel docente | Correcta | 3.7 s |
| misiones.spec.ts | recorrido completo de la misión «Fórmula de Herón: áreas triangulares» y lectura en el panel docente | Correcta | 4.0 s |
| misiones.spec.ts | recorrido completo de la misión «Misión integradora» y lectura en el panel docente | Correcta | 3.5 s |
| misiones.spec.ts | estado de cada misión visible en el tablero y en la página de presentación | Correcta | 5.9 s |
| vistas.spec.ts | vistas en telefono | Correcta | 1.4 s |
| vistas.spec.ts | vistas en tableta | Correcta | 2.6 s |
| vistas.spec.ts | vistas en computador | Correcta | 2.6 s |

## Pruebas unitarias y de contenido

| Archivo | Pruebas | Correctas |
|---|---|---|
| src/pruebas/almacen.test.ts | 4 | 4 |
| src/pruebas/cola.test.ts | 3 | 3 |
| src/pruebas/matematica.test.ts | 13 | 13 |
| src/pruebas/separacion-y-documentacion.test.ts | 31 | 30 |
| src/pruebas/verificacion-mision.test.ts | 40 | 40 |

## Condiciones y límites de estas pruebas

- Navegador: Google Chrome en Linux, en el entorno de desarrollo. **No** se probó en los computadores del colegio.
- El entorno no tiene acceso a YouTube ni a geogebra.org. GeoGebra se sirvió desde su paquete oficial (Math Apps 5.4.916.2) con el mismo código que en producción. El reproductor de YouTube se reemplazó por una página que lo indica: **la reproducción del video real no se probó**.
- Datos: exclusivamente ficticios (credenciales de demostración).
- Los tiempos por parte (15 a 25 min) son estimaciones de diseño. Las pruebas automáticas no los miden; se validan en el pilotaje.
