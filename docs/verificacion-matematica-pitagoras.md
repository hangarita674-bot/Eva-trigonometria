# Verificación matemática · Misión 1 (Pitágoras), versión 1.0 (Etapa 2.2)

Todos los valores se recalculan automáticamente en `src/pruebas/verificacion-mision.test.ts` a partir de `public/contenido/actividades.json`. La prueba se ejecuta antes de cada publicación en GitHub Pages: si alguien cambia los datos y quedan incoherentes, la publicación se detiene.

## Datos de la situación (ficticios, de diseño propio)
| Dato | Valor | Papel |
|---|---|---|
| Escalera | 7 m | Hipotenusa |
| Distancia de la base a la pared (parte A) | 2 m | Cateto conocido |
| Altura del aviso | 6,8 m | Altura objetivo (parte B) |
| Altura de la pared | 8,5 m | Dato no necesario (distractor). Se eligió un valor que no coincide con datos de las pruebas A y B (comprobado con el material reservado, fuera del repositorio) |

## Resultados
| Paso | Cálculo | Resultado | Verificado |
|---|---|---|---|
| Parte A: altura alcanzada | h = √(7² − 2²) = √(49 − 4) = √45 = 3√5 | ≈ 6,7082 m | h² = 45 |
| Decisión | 6,7082 m < 6,8 m | **No alcanza**: faltan ≈ 9,2 cm | Sí |
| Parte B: distancia máxima | d = √(7² − 6,8²) = √(49 − 46,24) = √2,76 | ≈ 1,6613 m | d² = 2,76 |
| Sentido de la parte B | 1,66 m < 2 m | La base debe **acercarse** | Sí |
| Comprobación inversa A | 2² + (√45)² = 4 + 45 | 49 = 7² | Sí |
| Comprobación inversa B | 1,6613² + 6,8² = 2,76 + 46,24 | 49 = 7² | Sí |
| Ejemplo de la explicación en texto | √(2² + 3²) = √13 | ≈ 3,61 m (3,6056) | Sí |
| Explorador de la escalera | base 1 m → 6,93 m; base 3 m → 6,32 m | La altura disminuye al alejar la base | Sí |

## Tolerancias de la revisión formativa (solo misiones, nunca pruebas)
| Parte | Criterio | Margen efectivo | Acepta | Rechaza |
|---|---|---|---|---|
| A | El mayor entre ±0,05 m y ±1 % | ±0,067 m | 6,7 · 6,71 · 670,8 cm | 6,6 |
| B | ±0,02 m (unos centímetros deciden el resultado) | ±0,02 m | 1,66 · 1,65 | 1,7 (se sugiere revisar el redondeo) |

## Errores frecuentes que se diagnostican sin revelar el resultado
| Respuesta | Interpretación | Mensaje (resumen) |
|---|---|---|
| 7,28 m (A) / 9,76 m (B) | Sumó cuadrados: trató la escalera como cateto | ¿La escalera es un cateto o el lado opuesto al ángulo recto? |
| 45 (A) / 2,76 (B) | Olvidó la raíz | Ese número es un área; falta volver a una longitud |
| 5 m (A) / 0,2 m (B) | Restó longitudes | La relación se cumple entre los cuadrados, no entre los lados |
| ≥ 7 m (A) | Cateto mayor que la hipotenusa | La escalera no puede llegar más alto que su longitud |
| 2 m (B) | Repitió el dato de la parte A | ¿La base debe acercarse o alejarse? |
| Sin unidad o en m² | Falta de interpretación | Pide la unidad o señala que se busca una longitud |

`autocomprobarReto()` confirma que, con estos datos, cada error recibe su propio diagnóstico y ninguno se confunde con la respuesta correcta. El panel usa la misma comprobación antes de registrar datos nuevos.

## Separación respecto de las pruebas
La misión no reutiliza datos ni resultados de las pruebas A y B. Lo comprueba una prueba automática que lee las marcas reservadas desde fuera del repositorio público (`.reservado/`, excluida por `.gitignore`, o el secreto `MARCAS_RESERVADAS` de GitHub Actions).

## Preguntas de comprensión después del video
| Pregunta | Opción pertinente | Distractores y el error que representan |
|---|---|---|
| ¿Qué lado representa c en c² = a² + b²? | El lado opuesto al ángulo recto | «Cualquiera de los tres lados», «el más corto» |
| ¿Cuándo se usa directamente el teorema? | Triángulo con un ángulo de 90° | «En cualquier triángulo», «tres lados iguales» (no tiene ángulo recto) |
| Áreas de 4 m² y 9 m² sobre los catetos | 13 m² (= 4 + 9; c = √13 ≈ 3,61 m) | 5 m² (suma de lados 2 + 3), 25 m² ((2 + 3)²) |

## Construcción GeoGebra
Comprobada dentro de GeoGebra al crearla: c² = a² + b² en (2, 3), (1, 6), (4,5; 2,5) y (6, 6). Ver `docs/geogebra-modulo-1.md`.

## Simulación de la comprobación
El explorador de la escalera dibuja el aviso a 6,8 m. Con la base a 2 m indica «no alcanza el aviso» (altura 6,71 m). Con 1,66 m indica «alcanza el aviso» (altura √(49 − 2,7556) ≈ 6,8003 m). La prueba de extremo a extremo comprueba los dos mensajes.
