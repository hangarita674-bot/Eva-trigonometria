# Guía Matemática · ficha técnica para el protocolo

## Funcionamiento de EVA 0.5

En modo real la Guía usa las pistas programadas de las misiones. El docente puede activar cada tema y ajustar su límite, nivel máximo e indicaciones desde el panel. Para autorizar cada consulta, Supabase recibe el tema y el nivel y comprueba la sesión, el límite por participante y que no haya una prueba A/B en curso. La aplicación prepara la pista en el navegador y registra contadores de uso. El texto de las respuestas y los valores elegidos se quedan en el navegador.

El diseño opcional de 0.4 que se describe a continuación queda como antecedente. EVA 0.5 no requiere desplegar esa función ni configurar una clave de IA.


En la demostración, las pistas se rotulan «Simulación programada · no es IA». La sección que sigue documenta un diseño histórico. Su activación requeriría una decisión posterior, porque el proveedor externo puede generar costos. EVA 0.5 usa solo pistas programadas.

## Qué hace y qué no hace

| Hace | No hace |
|---|---|
| Ayuda en las misiones formativas: Pitágoras, ley de senos, ley de cosenos, Herón e integradora. Aparece en los pasos Ejercicios, Problema, Justificación y Comprobación. | No aparece en el pretest A ni en el postest B. Esas pantallas no contienen el componente. Además, el servidor rechaza consultas de quien tenga una prueba en curso. |
| Hace preguntas orientadoras y da pistas en tres niveles: 1 pregunta, 2 qué revisar, 3 ejemplo con otros números. | No entrega el resultado ni el desarrollo completo. |
| Explica conceptos de otra manera y ayuda a valorar si un resultado es razonable. | No califica ni asigna puntajes de la rúbrica. |
| Ofrece «Pedir ayuda» y «Continuar sin la Guía». | No accede a enunciados reservados, solucionarios ni puntuaciones. |

## Qué datos viajan al proveedor (exactamente)

El estudiante **no escribe** a la Guía. Elige en menús, y la plataforma arma una consulta estructurada. Solo se admiten estos campos:

| Campo | Valores posibles |
|---|---|
| `tema` | pitagoras, senos, cosenos, heron, integradora |
| `paso` | ejercicios, problema, justificacion, comprobacion |
| `dificultad` | identificar_datos, elegir_procedimiento, entender_concepto, representar, razonabilidad, pista, otra_explicacion |
| `concepto` | lista cerrada de 13 conceptos (hipotenusa y catetos, lado y ángulo opuesto, ángulo comprendido, semiperímetro…) |
| `nivelPista` | 1, 2 o 3 (limitado por el nivel máximo que fija el docente) |
| `datos` | hasta 6 números **del enunciado** de la misión o del ejercicio, con nombre técnico y unidad |
| `resultado` | solo si el estudiante lo marca, y solo en «¿Mi resultado es razonable?»: un número y su unidad, sin explicaciones |

**Nunca viajan:** código TA-xx, nombre, correo, credencial, respuestas abiertas, justificaciones, historiales ni datos de otras personas.

Controles (todos con pruebas automáticas, ver `src/pruebas/ejercicios-y-guia.test.ts`):

1. **Sin texto libre.** Los campos son listas cerradas y números. El validador (`supabase/functions/_shared/consulta.ts`) rechaza cualquier campo adicional.
2. **Filtro de datos personales como segunda barrera.**
   - Bloquea códigos de participante, correos, teléfonos y documentos (números de 7 o más cifras) y enlaces.
   - Se aplica en el navegador **y otra vez en el servidor**.
3. **Mensaje armado en el servidor.** Las instrucciones al modelo se construyen en el servidor y prohíben dar la solución.
4. **Limpieza de la respuesta.** Si apareciera un identificador en la respuesta del proveedor, se reemplaza por «[omitido]».
5. **Transparencia.** El estudiante puede ver «exactamente qué se enviará» antes de consultar.

## Dónde se procesa y qué se guarda

```
Navegador ──(consulta estructurada + token de sesión)──► Función de servidor «guia-matematica» (Supabase)
                                                          │ valida otra vez, verifica sesión y permisos
                                                          │ la clave del proveedor solo existe aquí
                                                          ▼
                                                   Proveedor de IA (API de Anthropic, modelo Claude Haiku 5.5)
```

**En nuestro sistema (Supabase):**
- configuración por misión (`eva.guia_config`);
- contador de consultas por participante, para aplicar el límite (`eva.guia_contador`; no sale del sistema);
- registro agregado de uso: tema, dificultad, nivel, resultado y milisegundos (`eva.guia_uso`). Este registro no lleva usuario, código ni texto.

**En la respuesta de cada misión** queda la modalidad de ayuda disponible («pistas programadas», «Guía simulada» o «Guía con IA») y contadores: consultas por tipo y nivel, «continuar sin la Guía» y consultas bloqueadas. Las conversaciones no se guardan. Así puede describirse la intervención y distinguirse la retroalimentación programada de la generada por la Guía.

**Con el proveedor:** solo la consulta estructurada. Antes de activar, la investigadora debe verificar las condiciones vigentes de retención y uso de datos de la API en la política comercial del proveedor e incorporarlas al protocolo.

## Costos estimados

Estimación con precios publicados en diciembre de 2026. Verificar en la página oficial de precios antes de activar.

| Componente | Costo |
|---|---|
| Modelo Claude Haiku 5.5 | USD 0,10 por millón de tokens de entrada y USD 0,50 por millón de salida (prompts de hasta 100 000 tokens) |
| Una consulta (≈ 600 tokens de entrada y 250 de salida) | ≈ USD 0,0002 |
| Estudio completo: 15 estudiantes × 5 misiones × 15 consultas = 1 125 consultas | ≈ USD 0,25 |
| Supabase, plan gratuito | USD 0. Incluye 500 000 invocaciones de funciones al mes. Los proyectos gratuitos se pausan tras una semana sin actividad: durante el trabajo de campo conviene el plan Pro (USD 25 al mes) o mantener actividad semanal. |

## Activación (no realizada)

1. Revisión y visto bueno del director. Actualizar el manuscrito:
   - el apartado 8.9, que hoy dice que no habrá tutor de IA;
   - el 9.11 (tratamiento de datos);
   - el Apéndice F y la descripción de la intervención.
2. Crear el servidor (ver `docs/instalacion-servidor.md`) y desplegar la función: `supabase functions deploy guia-matematica`.
3. Guardar la clave del proveedor **solo** como secreto del servidor: `supabase secrets set ANTHROPIC_API_KEY=…`. Nunca en el código, en GitHub ni en el navegador.
4. Configurar cada misión en `eva.guia_config`:
   - activo;
   - nivel máximo;
   - límite de consultas;
   - indicaciones.
5. En `src/config.ts` poner `guiaIA: true` y `MODO = 'real'` (cambio revisable en el repositorio).
6. Probar con participantes ficticios antes de cualquier uso real.

## Texto técnico sugerido para el manuscrito (apartado 8.9)

> Durante las misiones formativas, el EVA ofrece un asistente pedagógico («Guía Matemática») que responde a consultas estructuradas, formadas a partir de menús. El estudiante elige el tipo de dificultad, el concepto y el nivel de pista, y la consulta solo incluye los datos numéricos del enunciado. El asistente no recibe texto libre, códigos de participante ni respuestas de investigación. Ofrece preguntas orientadoras y pistas graduadas sin entregar la solución. No está disponible durante el pretest ni el postest y no asigna calificaciones. La plataforma registra la modalidad de ayuda disponible y contadores de uso, sin conversaciones, para describir la intervención.
