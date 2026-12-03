# Resultados de las pruebas automatizadas

Ejecución del 3 de diciembre de 2026 a las 2:40 p. m. (hora de Bogotá). Se usa exclusivamente material ficticio.

## Resumen

| Tipo | Pruebas registradas | Correctas | Omitidas | Fallidas |
|---|---:|---:|---:|---:|
| Unitarias, contenido y SQL | 145 | 141 | 4 | 0 |
| Chromium | 23 | 23 | 0 | 0 |

Comprobaciones con marcas custodiadas ejecutadas: 0. Consulta el archivo de custodia usado para distinguir un ensayo sintético de las marcas oficiales.

## Navegador

| Archivo | Prueba | Resultado | Duración |
|---|---|---|---:|
| actualizacion.spec.ts | publicar una versión nueva: aviso, actualización y respuestas intactas | Correcta | 2.4 s |
| flujo.spec.ts | el código de investigación y una credencial falsa no permiten entrar | Correcta | 0.3 s |
| flujo.spec.ts | misión completa de Pitágoras en tres partes, con video, GeoGebra, simulación y panel docente | Correcta | 5.1 s |
| flujo.spec.ts | el docente edita una actividad, registra el cambio y la deshabilita: su enlace deja de abrirla | Correcta | 1.4 s |
| flujo.spec.ts | si GeoGebra no carga, aparece el explorador alternativo y la misión sigue | Correcta | 0.4 s |
| guardado.spec.ts | cerrar el navegador (perfil persistente) y volver a abrirlo: las respuestas siguen ahí | Correcta | 0.9 s |
| guardado.spec.ts | cierre brusco inmediatamente después de escribir: se mide qué se conserva (Se perdió solo la última edición sin guardar (< 0,4 s)) | Correcta | 1.5 s |
| guardado.spec.ts | sin conexión: se sigue trabajando, se guarda y se recupera al recargar sin red | Correcta | 1.0 s |
| guardado.spec.ts | guardados consecutivos: 60 cambios rápidos en varios campos y recarga inmediata | Correcta | 2.7 s |
| guardado.spec.ts | cambiar de computador: el respaldo descargado se carga en otro equipo con la misma credencial | Correcta | 1.5 s |
| guardado.spec.ts | la misma sesión abierta en dos pestañas muestra una advertencia | Correcta | 0.6 s |
| guia-y-pruebas.spec.ts | la Guía funciona en la misión, muestra lo que envía y no transmite el código ni el texto del estudiante | Correcta | 0.7 s |
| guia-y-pruebas.spec.ts | pruebas A/B: sin Guía ni recursos; habilitar, responder, recargar, entregar, calificar y exportar | Correcta | 4.2 s |
| guia-y-pruebas.spec.ts | panel docente: menú lateral, bitácora IBD y configuración de la Guía | Correcta | 1.0 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de senos: medición indirecta» y lectura en el panel docente | Correcta | 4.3 s |
| misiones.spec.ts | recorrido completo de la misión «Ley de cosenos: distancias entre extremos» y lectura en el panel docente | Correcta | 4.5 s |
| misiones.spec.ts | recorrido completo de la misión «Fórmula de Herón: áreas triangulares» y lectura en el panel docente | Correcta | 4.3 s |
| misiones.spec.ts | recorrido completo de la misión «Misión integradora» y lectura en el panel docente | Correcta | 4.0 s |
| misiones.spec.ts | estado de cada misión visible en el tablero y en la página de presentación | Correcta | 5.7 s |
| supabase.spec.ts | modo real: acceso por rol, evidencia cifrada sin conexión, recuperación y panel docente | Correcta | 21.5 s |
| vistas.spec.ts | vistas en telefono | Correcta | 1.4 s |
| vistas.spec.ts | vistas en tableta | Correcta | 2.8 s |
| vistas.spec.ts | vistas en computador | Correcta | 2.3 s |

## Unitarias, contenido y SQL

| Archivo | Pruebas registradas | Correctas | Omitidas | Fallidas |
|---|---:|---:|---:|---:|
| src/pruebas/almacen.test.ts | 4 | 4 | 0 | 0 |
| src/pruebas/cola.test.ts | 3 | 3 | 0 | 0 |
| src/pruebas/ejercicios-y-guia.test.ts | 22 | 22 | 0 | 0 |
| src/pruebas/evaluacion.test.ts | 5 | 5 | 0 | 0 |
| src/pruebas/matematica.test.ts | 13 | 13 | 0 | 0 |
| src/pruebas/recuperacion.test.ts | 1 | 1 | 0 | 0 |
| src/pruebas/separacion-y-documentacion.test.ts | 35 | 31 | 4 | 0 |
| src/pruebas/servicio-pruebas.test.ts | 22 | 22 | 0 | 0 |
| src/pruebas/verificacion-mision.test.ts | 40 | 40 | 0 | 0 |

## Alcance

- Se comprueban cálculos de las cinco misiones, cinco ejercicios progresivos por misión, unidades, redondeo y mensajes ante errores. Se conservan los criterios de A/B y la rúbrica de 48 puntos.
- SQL ejecuta las migraciones contra PostgreSQL local (PGlite). La prueba de interfaz en modo real usa una API de ensayo. La validación previa con Supabase Free alojado está documentada en el PR #1.
- GeoGebra: paquete local configurado en esta ejecución. En las pruebas el video externo se sustituye por un reproductor de ensayo.
- Quedan pendientes la separación con las marcas oficiales si no se suministraron, la revisión didáctica de las misiones 2 a 5 y el pilotaje en los equipos del colegio.
- Estas pruebas verifican el funcionamiento de la plataforma. El aprendizaje y los tiempos de trabajo reales se estudian durante el pilotaje.
