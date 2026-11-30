# Publicación y actualización en GitHub Pages

Dirección fija: https://hangarita674-bot.github.io/Eva-trigonometria/

La dirección no cambia entre versiones. Cada vez que se sube un cambio a la rama `main`, GitHub Actions (`.github/workflows/pages.yml`) ejecuta las pruebas unitarias, compila y publica. Si alguna prueba falla, **no se publica** y la versión anterior sigue en línea.

## Configuración única del repositorio
1. *Settings → Pages → Build and deployment → Source: GitHub Actions*.
2. (Recomendado) *Settings → Secrets and variables → Actions → New repository secret*: nombre `MARCAS_RESERVADAS`, valor: el contenido de `.reservado/marcas-pruebas.json`. Así la prueba de separación con las pruebas A y B también se ejecuta antes de cada publicación, sin que esas marcas queden en el código público.

## Cambiar una actividad sin programar
1. Abrir la plataforma → *Panel docente* → desbloquear → pestaña **Actividades**.
2. Editar, **Registrar cambio** (la versión sube, p. ej. 1.0 → 1.1) y revisar con **Vista previa en este equipo**.
3. **Descargar actividades.json**.
4. En GitHub: abrir `public/contenido/actividades.json` → lápiz (*Edit*) o *Add file → Upload files* → reemplazar → *Commit changes* en `main`.
5. En la pestaña *Actions* esperar el visto bueno verde (2–3 min). La nueva versión queda en la misma dirección.

## Qué ven los estudiantes cuando hay una versión nueva
- La plataforma funciona como aplicación instalable (PWA). Busca versiones nuevas al volver a la pestaña y cada 30 minutos.
- Si hay una, aparece el aviso «Hay una versión nueva de la plataforma» (nunca durante una misión). Al pulsar **Actualizar ahora** se guarda el trabajo y se recarga.
- Las respuestas están en IndexedDB del navegador; la actualización solo cambia los archivos de la aplicación. Esto se comprueba en `e2e/actualizacion.spec.ts`: se guarda trabajo con la versión 1, se publica la 2 en la misma dirección, se actualiza y el trabajo sigue ahí.
- Una dirección mal escrita (p. ej. `/Eva-trigonometria/mision/senos`) se redirige al inicio de la plataforma (`public/404.html`).

## Enlaces para Classroom
Cada misión tiene su enlace propio, por ejemplo `https://hangarita674-bot.github.io/Eva-trigonometria/#/mision/senos`. El panel docente los lista en la pestaña «Enlaces para Classroom».

## Antes de usar la plataforma con estudiantes reales
El modo real está desactivado (`src/config.ts`). Activarlo exige antes: revisión de permisos, autenticación, control de acceso, cifrado y manejo de errores del servidor (`docs/requisitos-servidor.md`), credenciales individuales entregadas fuera de la plataforma y una clave de investigador real que nunca se sube al repositorio.
