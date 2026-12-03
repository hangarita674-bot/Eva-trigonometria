# Instalación de EVA 0.5 con Supabase Free

La compilación predeterminada de GitHub Pages abre la demostración, con datos ficticios. El modo real usa Supabase Auth, PostgreSQL y el navegador. La Guía Matemática ofrece pistas programadas y verifica su configuración y límites en PostgreSQL. Puede funcionar con un proyecto Free, sin desplegar funciones de IA ni contratar servicios.

## Preparar el proyecto

1. Crea o selecciona un proyecto del plan **Free**. Usa primero un proyecto de ensayo con participantes e instrumentos ficticios.
2. Ejecuta en **SQL Editor** las migraciones `0001_eva_pruebas.sql`, `0002_guia_matematica.sql` y `0003_eva_05.sql`, en ese orden. Si el proyecto ya tiene las dos primeras aplicadas, ejecuta solo la tercera. Antes de actualizar, exporta la base. Si las dos pruebas aparecen habilitadas en un proyecto anterior, cierra una antes de aplicar el índice de la 0.5.
3. En la configuración de Data API, agrega `eva` a los esquemas expuestos. Conserva las políticas de fila y los permisos de las migraciones.
4. Habilita Auth por correo y contraseña y desactiva el registro público. Crea cuentas confirmadas en **Authentication → Users**. Así el acceso funciona sin envíos de invitaciones ni recuperación por correo técnico.
5. Registra el UUID de la cuenta docente en `eva.docentes` y el UUID de cada participante con su código en `eva.participantes`. Para estudiantes usa el correo técnico formado por el código en minúsculas y el dominio `@participantes.eva`. Entrega las credenciales de forma privada. Usa una contraseña aleatoria distinta por participante, de al menos 16 caracteres. Mantén un código y un UUID exclusivos por participante y usa una cuenta distinta para el docente.

```sql
insert into eva.docentes (user_id, nombre_visible) values ('<UUID docente>', 'Docente investigador');
insert into eva.participantes (codigo, user_id) values ('<CÓDIGO>', '<UUID participante>');
```

## Configurar GitHub Pages

En **Settings → Secrets and variables → Actions → Variables** configura:

| Variable | Valor |
|---|---|
| `VITE_EVA_MODO` | `real` para una compilación real. Sin esta variable se publica la demostración. |
| `VITE_SUPABASE_URL` | URL HTTPS del proyecto Free. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable. Para un proyecto anterior se admite `VITE_SUPABASE_ANON_KEY`. |
| `VITE_EVA_CLAVE_PUBLICA` | JSON de la clave pública RSA del investigador. |

El panel docente genera el par de claves en el navegador después de verificar el acceso en Supabase. Para la primera generación, ejecuta `npm run dev` en un equipo de confianza con las variables de modo real y de Supabase en `.env.local`. Entra al panel, escribe una frase de paso y genera el par. Añade el JSON público a la variable correspondiente antes de compilar para GitHub Pages. Guarda el archivo privado cifrado y su frase por separado. Las variables `VITE_` forman parte del código descargado por el navegador y deben contener únicamente valores públicos.

La publicación usa la dirección de GitHub Pages del repositorio. El pull request permite revisar el código antes de cambiar lo que ve el público.

## Instrumentos, evidencias y operación

- Carga los cuatro problemas de cada forma y sus solucionarios solo en Supabase desde el SQL Editor. Copia `scripts/plantilla-instrumentos.sql` a `.reservado/instrumentos.sql` y completa el archivo allí. Mantén A y B cerradas hasta la sesión correspondiente.
- El panel muestra participantes activos e inactivos, permite cambiar ese estado, lee las evidencias cifradas con la clave privada local, evalúa A/B con rúbrica e historial y exporta resultados, evidencias y bitácora. El editor de actividades conserva su flujo de borrador y publicación en GitHub. La configuración de la Guía se aplica desde Supabase.
- La sincronización conserva una copia formativa cifrada y versionada por participante. El estudiante puede seguir escribiendo durante una interrupción si la sesión está abierta. Al volver la conexión se reintenta el envío. Para abrir una sesión en otro equipo o tras recargar en modo real se requiere conexión y la misma credencial.
- Ante un conflicto, el estudiante puede descargar la copia local cifrada y abrir la versión del servidor. Asegura la conservación del archivo antes de resolver la diferencia. La clave privada permite recuperar la evidencia formativa para el investigador si el estudiante pierde su credencial. Una contraseña nueva no descifra las copias anteriores del estudiante.
- Antes del piloto, comprueba el plan Free, las cuotas, las exportaciones y el procedimiento de recuperación. Repite con dos cuentas ficticias y una docente en los equipos del colegio. Verifica acceso, aislamiento, reconexión, descarga cifrada, habilitación y entrega de A/B, rúbrica, Guía y exportaciones.
