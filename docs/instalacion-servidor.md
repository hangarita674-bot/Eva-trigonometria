# Instalación del servidor protegido (Supabase)

Este servidor guarda los enunciados de las pruebas A y B y las respuestas de las pruebas. También guarda las calificaciones, la bitácora y el servicio de la Guía. La aplicación pública (GitHub Pages) no contiene nada de esto.

Estado: **diseñado y probado con PostgreSQL local y datos ficticios**. Hay 16 pruebas de permisos y 5 de la Guía en `src/pruebas/servicio-pruebas.test.ts` y `src/pruebas/ejercicios-y-guia.test.ts`. **No se ha creado ningún proyecto real.**

## Por qué Supabase

- **Base de datos PostgreSQL con reglas por fila (RLS).** Cada participante solo ve lo suyo, y los enunciados solo se entregan con la prueba habilitada.
- **Autenticación incluida.** Las contraseñas se guardan cifradas en el servidor, nunca en el navegador.
- **Funciones de servidor.** Ahí vive la clave del proveedor de IA.
- **Plan gratuito suficiente para 15 participantes.**

Google Sheets no se usa como control de seguridad.

## Pasos (los hace la investigadora; no requieren compartir contraseñas)

1. Crear una cuenta en supabase.com y un proyecto. Para estar cerca de Bogotá, elegir la región São Paulo (`sa-east-1`).
2. En **SQL Editor**, ejecutar en orden:
   - `supabase/migrations/0001_eva_pruebas.sql`
   - `supabase/migrations/0002_guia_matematica.sql`
3. En **Settings → API → Exposed schemas**, añadir `eva`.
4. En **Authentication → Providers → Email**:
   - desactivar «Allow new users to sign up» (las cuentas las crea el docente);
   - desactivar la confirmación por correo.
5. **Docente.** Crear el usuario en **Authentication → Users** y luego ejecutar:
   ```sql
   insert into eva.docentes (user_id, nombre_visible) values ('<id del usuario>', 'Docente investigador');
   ```
6. **Participantes TA-01 a TA-15.**
   - Por cada código, crear un usuario con correo técnico `ta-01@participantes.eva` y una credencial aleatoria de 12 caracteres.
   - Entregar la credencial impresa, fuera de la plataforma.
   - Registrar el código:
     ```sql
     insert into eva.participantes (codigo, user_id) values ('TA-01', '<id>');
     ```
   - El código no sirve para entrar: hace falta la credencial.
7. **Instrumentos.** Copiar `scripts/plantilla-instrumentos.sql` a `.reservado/instrumentos.sql` (carpeta excluida de Git). Pegar ahí los enunciados exactos de los Apéndices A y B y las referencias del Apéndice C, y ejecutarlo en el **SQL Editor**. Ese archivo **nunca** se sube a GitHub.
8. **Guía de IA (opcional, ver `docs/guia-matematica.md`):**
   ```
   supabase functions deploy guia-matematica
   supabase secrets set ANTHROPIC_API_KEY=…
   ```
9. **Conectar la aplicación.**
   - En GitHub, en **Settings → Secrets and variables → Actions**, crear `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. La clave «anon» es pública por diseño; la seguridad la dan las reglas por fila.
   - Nunca usar la clave `service_role` en la aplicación.
   - Cambiar `MODO` a `'real'` en `src/config.ts`.

## Antes de recibir datos reales (lista de verificación)

- [ ] Prueba completa con 2 o 3 participantes ficticios en los computadores del colegio. Cubre: habilitar, responder, cortar la conexión, recargar, entregar, calificar y exportar.
- [ ] Revisión de permisos: un participante no ve respuestas de otro, ni solucionarios, ni pruebas cerradas. Repetir en el servidor real las consultas de `servicio-pruebas.test.ts`.
- [ ] Copias de seguridad: en el plan gratuito, exportar a diario con «Exportar resultados (CSV)» y el respaldo del panel. El plan Pro incluye copias diarias.
- [ ] Procedimiento de recuperación de credenciales olvidadas: el docente asigna una nueva credencial en Authentication.
- [ ] Visto bueno del director e institución.

## Pendiente de desarrollo antes del modo real

- Pantalla de inicio de sesión contra el servidor, con código y credencial. Hoy el acceso del estudiante funciona con el registro local del modo demostración.
- Inicio de sesión del docente contra el servidor en el panel.
- Envío de las evidencias formativas cifradas a `eva.evidencias_formativas`. La tabla y sus reglas ya existen.
