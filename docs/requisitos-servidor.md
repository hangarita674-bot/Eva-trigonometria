# Requisitos antes de activar el almacenamiento real (Apps Script + Sheets)

EVA 0.5 usa [Supabase](instalacion-servidor.md) para el almacenamiento real. Esta página conserva el diseño anterior de Apps Script y Sheets como antecedente.


El envío está **desactivado** (`FUNCIONES.envioServidor = false`). Antes de activarlo deben cumplirse y revisarse los siguientes puntos.

| Control | Diseño propuesto | Estado |
|---|---|---|
| Sin endpoint de lectura pública | El script solo expone `doPost` para **recibir** sobres cifrados. No hay `doGet` que devuelva datos. | Por implementar |
| Datos cifrados de extremo a extremo | El servidor recibe solo el sobre cifrado con la clave pública del investigador. Ni Google ni el script ven las respuestas en claro. | Listo en el cliente |
| Autenticación del estudiante en el servidor | El servidor verifica la credencial contra hashes guardados en propiedades del script, no en el repositorio. | Por implementar |
| Control de alteración | Cada envío lleva código, marca de tiempo y número de versión. El servidor **solo agrega filas**: no sobrescribe ni borra. | Por implementar |
| Límite de abuso | Tamaño máximo por envío y bloqueo (LockService) para evitar escrituras simultáneas. | Por implementar |
| Acceso del investigador | Hoja de cálculo privada en la cuenta institucional. Los datos se descifran solo en el panel, con la clave privada. | Por implementar |
| Manejo de errores | El estudiante ve «Recibido por el servidor» solo con un acuse firmado. Mientras tanto, los datos siguen guardados localmente y en cola. | Por implementar |
| Clave real del investigador | Se genera en el panel, sin conexión. La clave privada se guarda fuera del repositorio. | Por implementar (generador ya probado en pruebas) |
