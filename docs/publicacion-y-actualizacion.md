# Publicación y actualización en GitHub Pages

Dirección fija: https://hangarita674-bot.github.io/Eva-trigonometria/

La dirección se conserva entre versiones. **Pruebas del pull request** ejecuta la compilación, Vitest y Chromium. El workflow de Pages es independiente. Con el modo de demostración, cada cambio aprobado en `main` puede publicar esa compilación. Con `VITE_EVA_MODO=real`, la publicación exige ejecutar manualmente el workflow desde `main` y seleccionar el modo.

## Configuración del repositorio

1. En *Settings → Pages → Build and deployment*, elige *GitHub Actions*.
2. Para autorizar el modo real, sigue la [guía de instalación](instalacion-servidor.md) y usa solo las variables públicas allí descritas.
3. Ejecuta el control de separación en el equipo de custodia, fuera de GitHub. Sigue el comando `npm run test:reservadas` del README.

## Cambiar una actividad sin programar
1. Abrir la plataforma → *Panel docente* → desbloquear → sección **Gestión de contenidos**.
2. Editar, **Registrar cambio** (la versión sube, p. ej. 1.0 → 1.1) y revisar con **Vista previa en este equipo**.
3. **Descargar actividades.json**.
4. En GitHub: abrir `public/contenido/actividades.json` → lápiz (*Edit*) o *Add file → Upload files* → reemplazar → crea una rama y prepara un pull request para revisión.
5. Comprueba **Pruebas del pull request**. Tras la aprobación y la publicación correspondiente, la nueva versión queda en la misma dirección.

## Qué ven los estudiantes cuando hay una versión nueva
- La plataforma funciona como aplicación instalable (PWA). Busca versiones nuevas al volver a la pestaña y cada 30 minutos.
- Si hay una, aparece el aviso «Hay una versión nueva de la plataforma» (nunca durante una misión). Al pulsar **Actualizar ahora** se guarda el trabajo y se recarga.
- Las respuestas están en IndexedDB del navegador; la actualización solo cambia los archivos de la aplicación. Esto se comprueba en `e2e/actualizacion.spec.ts`: se guarda trabajo con la versión 1, se publica la 2 en la misma dirección, se actualiza y el trabajo sigue ahí.
- Una dirección mal escrita (p. ej. `/Eva-trigonometria/mision/senos`) se redirige al inicio de la plataforma (`public/404.html`).

## Enlaces para Classroom
Cada misión tiene su enlace propio, por ejemplo `https://hangarita674-bot.github.io/Eva-trigonometria/#/mision/senos`. El panel docente los lista en la pestaña «Enlaces para Classroom».

## Antes de usar la plataforma con estudiantes reales
Completa las comprobaciones con las marcas reservadas y el pilotaje descritos en la guía de instalación. Entrega las credenciales por un canal privado y custodia la clave privada del investigador fuera del repositorio.
