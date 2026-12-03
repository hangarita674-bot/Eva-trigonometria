# Resultados de las pruebas automatizadas

Ejecución: 3 de diciembre de 2026 a las 1:26 p. m. (hora de Bogotá). Generado por `scripts/informe-pruebas.mjs` a partir de los informes de Vitest y Playwright: no se edita a mano.

## Resumen

| Tipo | Pruebas | Correctas | Fallidas |
|---|---|---|---|
| Unitarias y de contenido (Vitest) | 140 | 139 | 0 |
| En navegador Chrome (Playwright) | 22 | 22 | 0 |

## Pruebas en navegador

| Archivo | Prueba | Resultado | Duración |
|---|---|---|---|
| actualizacion.spec.ts | publicar una versión nueva: aviso, actualización y respuestas intactas | Correcta | 8.2 s |
| flujo.spec.ts | el código de investigación y una credencial falsa no permiten entrar | Correcta | 0.5 s |
| flujo.spec.ts | misión completa de Pitágoras en tres partes, con video, GeoGebra, simulación y panel docente | Correcta | 6.1 s |
| flujo.spec.ts | el docente edita una actividad, registra el cambio y la deshabilita: su enlace deja de abrirla | Correcta | 1.9 s |
| flujo.spec.ts | si GeoGebra no carga, aparece el explorador alternativo y la misión sigue | Correcta | 0.7 s |
| guardado.spec.ts | cerrar el navegador (perfil persistente) y volver a abrirlo: las respuestas siguen ahí | Correcta | 1.9 s |
| guardado.spec.ts | cierre brusco inmediatamente después de escribir: se mide qué se conserva (observado: Se perdió solo la última edición sin guardar (< 0,4 s)) | Correcta | 2.1 s |
| guardado.spec.ts | sin conexión: se sigue trabajando, se guarda y se recupera al recargar sin red | Correcta | 1.3 s |
| guardado.spec.ts | guardados consecutivos: 60 cambios rápidos en varios campos y recarga inmediata | Correcta | 3.5 s |
| guardado.spec.ts | cambiar de computador: el respaldo descargado se carga en otro equipo con la misma credencial | Correcta | 2.1 s |
| guardado.spec.ts | la misma sesión abierta en dos pestañas muestra una advertencia | Correcta | 1.0 s |
| guia-y-pruebas.spec.ts | la Guía funciona en la misión, muestra lo que envía y no transmite el código ni el texto del estudiante | Correcta | 1.0 s |
| guia-y-pruebas.spec.ts | pruebas A/B: sin Guía ni recursos; habilitar, responder, recargar, entregar, calificar y exportar | Correcta | 36.6 s |
| guia-y-pruebas.spec.ts | panel docente: menú lateral, bitácora IBD y configuración de la Guía | Correcta | 1.1 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de senos: medición indirecta» y lectura en el panel docente | Correcta | 5.6 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de cosenos: distancias entre extremos» y lectura en el panel docente | Correcta | 5.6 s |
| misiones.spec.ts | recorrido completo de la misión «Fórmula de Herón: áreas triangulares» y lectura en el panel docente | Correcta | 5.0 s |
| misiones.spec.ts | recorrido completo de la misión «Misión integradora» y lectura en el panel docente | Correcta | 4.2 s |
| misiones.spec.ts | estado de cada misión visible en el tablero y en la página de presentación | Correcta | 6.1 s |
| vistas.spec.ts | vistas en telefono | Correcta | 1.5 s |
| vistas.spec.ts | vistas en tableta | Correcta | 2.7 s |
| vistas.spec.ts | vistas en computador | Correcta | 2.8 s |

## Pruebas unitarias y de contenido

| Archivo | Pruebas | Correctas |
|---|---|---|
| src/pruebas/almacen.test.ts | 4 | 4 |
| src/pruebas/cola.test.ts | 3 | 3 |
| src/pruebas/ejercicios-y-guia.test.ts | 22 | 22 |
| src/pruebas/evaluacion.test.ts | 5 | 5 |
| src/pruebas/matematica.test.ts | 13 | 13 |
| src/pruebas/separacion-y-documentacion.test.ts | 37 | 36 |
| src/pruebas/servicio-pruebas.test.ts | 16 | 16 |
| src/pruebas/verificacion-mision.test.ts | 40 | 40 |

## Condiciones y límites de estas pruebas

- Navegador: Google Chrome en Linux, en el entorno de desarrollo. **No** se probó en los computadores del colegio.
- El entorno no tiene acceso a YouTube ni a geogebra.org. GeoGebra se sirvió desde su paquete oficial (Math Apps 5.4.916.2) con el mismo código que en producción. El reproductor de YouTube se reemplazó por una página que lo indica: **la reproducción del video real no se probó**.
- Datos: exclusivamente ficticios (credenciales de demostración).
- Los tiempos por parte (15 a 25 min) son estimaciones de diseño. Las pruebas automáticas no los miden; se validan en el pilotaje.
