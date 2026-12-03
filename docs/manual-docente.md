# Manual del docente-investigador

Panel: `#/docente`. En modo demostración se abre con «Abrir con la clave de demostración de este navegador». En modo real, entra con la cuenta docente de Supabase. Carga el archivo cifrado de la clave del investigador y escribe su frase de paso. La frase y la clave privada se procesan en el navegador. Consulta `docs/instalacion-servidor.md`.

## Menú lateral

| Sección | Para qué |
|---|---|
| **Panel principal** | Participantes con datos, misiones habilitadas, pruebas pendientes de calificar, avance por misión, alertas (videos sin revisar, servidor sin configurar, almacenamiento) |
| **Participantes** | Reunir copias desde Supabase, leer las de demostración en este equipo o importar respaldos. Activar o desactivar acceso en modo real, preparar recuperación y exportar JSON |
| **Respuestas de misiones** | Ver, por participante y misión, los 9 pasos, el registro de proceso y la **modalidad de ayuda** disponible (pistas programadas y Guía programada) con contadores de uso |
| **Gestión de contenidos** | Editar situaciones, videos, GeoGebra, preguntas, pistas y datos sin programar. Cada cambio registra versión, evidencia y justificación. Incluye vista previa como estudiante y un **solucionario formativo** recalculado automáticamente |
| **Evaluación A y B** | Habilitar, cerrar o finalizar cada prueba (con motivo e historial). Abrir cada respuesta. Calificar las 4 dimensiones de 0 a 3 por problema. El máximo es 48 puntos por prueba. Incluye rúbrica, observaciones y confirmación. Historial de cambios de calificación. Exportar CSV. Comparación descriptiva A→B, sin atribuir causalidad |
| **Investigación (IBD)** | Bitácora por momento (antes, Ciclo 1, rediseño, Ciclo 2, después): incidencias, ajustes, justificación, versión anterior y nueva. Registro de cambios de actividades |
| **Guía Matemática** | Activar o desactivar por misión, nivel máximo de pista, límite de consultas, indicaciones pedagógicas. Indicadores de uso sin conversaciones |
| **Configuración** | Enlaces para Classroom, exportación de estados de pruebas, calificaciones y bitácora, estado de seguridad y servicios |

## Secuencia de la investigación
1. **Antes de la intervención**
   1. Familiarización (Tema 0).
   2. Habilitar la prueba **A**.
   3. Al terminar la sesión, **Cerrar A**.
2. **Ciclo 1:** Pitágoras y ley de senos.
3. **Rediseño:** revisar evidencias, registrar en la bitácora y aplicar ajustes en «Gestión de contenidos». Cada ajuste genera versión nueva y justificación.
4. **Ciclo 2:** ley de cosenos, Herón e integradora.
5. **Después de la intervención**
   1. Habilitar la prueba **B** y luego cerrarla.
   2. Calificar.
   3. Reflexión y entrevistas voluntarias.

## Calificación
- La plataforma **no califica**. Para cada problema, elige el nivel 0–3 de cada dimensión y escribe una observación si hace falta.
- **Guardar borrador** deja el puntaje sin confirmar; **Confirmar puntaje** lo confirma.
- Cada cambio queda en el historial.
- Si hay un segundo evaluador, cada uno califica con su propia cuenta. El acuerdo (kappa ponderado) se calcula aparte con la exportación.
- El solucionario de A y B se ve solo en el panel y solo en el servidor protegido. No asignar el nivel solo por el resultado numérico.

## Recuperación después de restablecer una credencial

1. Conserva el mismo código y UUID de Auth. Restablece la contraseña por el procedimiento administrativo acordado. Una nueva cuenta, aunque tenga el mismo código, no puede abrir un archivo de recuperación de la cuenta original.
2. En **Participantes**, actualiza desde Supabase. Si el estudiante tiene cambios que quedaron en un equipo sin conexión, pídele el respaldo cifrado de ese equipo y cárgalo con **Importar respaldos**. El panel necesita la clave privada correspondiente a la huella de ese archivo.
3. Abre **Respuestas de misiones** para confirmar que es el registro correcto. En la fila de ese participante, pulsa **Preparar recuperación**. El archivo se descarga cifrado. Entrega el archivo y el código por canales privados separados. Si la revisión del servidor cambió, actualiza los datos y prepara otro archivo.
4. El estudiante entra con la credencial nueva y completa la sección de recuperación. Confirma que aparece «Copia cifrada sincronizada» y verifica la evidencia desde otro equipo, con esa misma credencial.
5. Retira el archivo de transferencia según el protocolo institucional. Conserva las copias originales cifradas, el archivo de clave privada y su frase en ubicaciones separadas. Practica la recuperación del archivo privado desde su copia de custodia antes del piloto.

El archivo de recuperación restaura evidencias de las misiones. Las respuestas de A/B que llegaron a Supabase siguen asociadas al mismo UUID. Un borrador local de A/B que nunca se sincronizó solo se abre con la credencial anterior. Si falta el dispositivo y no hubo un respaldo formativo ni se sincronizó, el panel no dispone de ese trabajo.

## Buenas prácticas
- No publicar enunciados de A/B en Classroom ni en ningún archivo compartido.
- Registrar en la bitácora solo lo ocurrido. Las pruebas técnicas no son evidencia de campo.
- Exportar resultados y respaldo del panel al final de cada sesión.
