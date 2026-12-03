# Guardado y recuperación de respuestas

En modo real, EVA conserva una copia cifrada en el equipo y sincroniza otra con Supabase cuando la sesión está abierta y vuelve la conexión. Para retomar en otro equipo, inicia sesión con el mismo código y credencial. Si se editó desde dos equipos, descarga el respaldo local antes de cargar la versión del servidor. La [guía de instalación](instalacion-servidor.md) describe la configuración y recuperación.

El procedimiento que sigue corresponde al modo demostración. Cada respuesta se guarda cifrada en el equipo y el traslado a otro navegador se hace mediante un archivo de respaldo.

## Cómo funciona
1. Cada cambio entra en una cola (`src/datos/cola.ts`). Como máximo 400 ms después se escribe en IndexedDB. La espera no se reinicia si la persona sigue escribiendo: aunque escriba sin parar, se guarda al menos cada 0,4 s.
2. Las escrituras son secuenciales: un guardado viejo nunca puede pisar uno nuevo.
3. Cada escritura se relee para confirmarla. Solo entonces aparece «Guardado en este equipo (cifrado) · hora».
4. También se guarda al cambiar de paso, al ocultar la pestaña (`visibilitychange`), al salir de la página (`pagehide`) y con «Guardar y salir».
5. Si una escritura falla, el cambio sigue pendiente en memoria y se reintenta con el siguiente cambio. La pantalla dice «No se pudo guardar» con el motivo.

## Qué pasa en cada situación

| Situación | Qué ocurre | Probado |
|---|---|---|
| Se cierra el navegador normalmente | Todo lo que mostraba «Guardado» se conserva. Al volver a entrar con la credencial, el estudiante sigue en el mismo paso | Sí: perfil de Chrome persistente, cerrar y reabrir |
| Cierre brusco (apagón, cerrar justo al terminar de escribir) | Se conserva lo ya guardado. **Se pierde la edición hecha en los últimos 0,4 s** si el navegador se cierra antes de escribirla | Sí: se escribió y se cerró de inmediato; se recuperó la versión guardada anterior |
| Se recarga la página | Hay que volver a escribir la credencial (la clave solo vive en memoria). El trabajo sigue ahí | Sí |
| Falla la conexión a internet | Se sigue trabajando y guardando normalmente; aparece un aviso de «Sin conexión». El video y GeoGebra necesitan red; la explicación en texto y el explorador propio funcionan sin ella | Sí: modo sin conexión de Chrome |
| Se recarga sin conexión | La aplicación abre desde su caché (PWA) **si ya se había abierto antes en ese equipo**, y el trabajo sigue ahí | Sí |
| Primera visita sin conexión | La aplicación no puede abrir: necesita cargarse una vez con internet | No aplica (limitación) |
| Muchos cambios seguidos | Se guarda el último estado, sin mezclas ni retrocesos | Sí: 60 cambios rápidos y recarga inmediata; además, prueba unitaria con 50 escrituras de duración aleatoria |
| Misma sesión en dos pestañas | Ambas muestran una advertencia; si se escribe en las dos, la última en guardar reemplaza a la otra | Sí (advertencia) |
| Cambio de computador | El trabajo **no viaja solo**. En el equipo A: «Descargar respaldo cifrado». En el equipo B, en la pantalla de acceso: «Vengo de otro computador: cargar mi respaldo» y después la misma credencial (en modo demostración el respaldo lleva el registro del participante, solo con el hash de la credencial). Se muestra la fecha de cada versión antes de reemplazar | Sí: dos perfiles distintos; otro participante no puede cargar ese respaldo |
| Otro estudiante usa el mismo computador | Cada uno ve solo su trabajo: está cifrado con su credencial | Sí |
| Se publica una versión nueva de la plataforma | Aparece un aviso (nunca durante una misión); al actualizar se guarda primero y las respuestas siguen en el navegador | Sí: `e2e/actualizacion.spec.ts`, versión 1 → versión 2 en la misma dirección |
| Navegación privada o perfil que se borra al cerrar | **Se pierde** lo guardado al cerrar la ventana | No probado: depende de la configuración del equipo |
| Computadores con software que restaura el disco al reiniciar (p. ej. «congeladores» de sala) | **Se pierde** lo guardado al reiniciar | No probado: verificar en la sala del colegio |

## Recomendaciones para la aplicación en el colegio
1. Antes del Ciclo 1, probar en un computador de la sala: entrar, escribir, cerrar el navegador, reiniciar el equipo y volver a entrar.
2. Al final de cada sesión, pedir que cada estudiante descargue su respaldo y lo entregue (USB o carpeta), mientras el envío al servidor siga desactivado.
3. Pedir que trabajen en una sola pestaña.
