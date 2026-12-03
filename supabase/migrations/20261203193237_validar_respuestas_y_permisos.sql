-- Solo los seis campos de trabajo, en texto. NOT VALID conserva registros
-- anteriores y exige la forma correcta en las escrituras nuevas.
alter table eva.respuestas_prueba add constraint respuestas_prueba_campos_texto check (
  jsonb_typeof(campos) = 'object'
  and campos - array['datos', 'representacion', 'procedimiento', 'calculos', 'resultado', 'comprobacion'] = '{}'::jsonb
  and not jsonb_path_exists(campos, '$.* ? (@.type() != "string")')
) not valid;

alter table eva.evidencias_formativas add constraint evidencias_sesion_sobres check (
  mision <> 'sesion' or (
    jsonb_typeof(cifrado) = 'object'
    and cifrado - array['estudiante', 'investigador'] = '{}'::jsonb
    and jsonb_typeof(cifrado->'estudiante') = 'object'
    and jsonb_typeof(cifrado->'investigador') = 'object'
    and (cifrado->'estudiante') - array['alg', 'iv', 'datos'] = '{}'::jsonb
    and (cifrado->'investigador') - array['formato', 'idClave', 'claveEnvuelta', 'iv', 'datos'] = '{}'::jsonb
  )
) not valid;

-- Los únicos cambios de bitácora que hace el panel son entradas nuevas, con
-- autor y fecha asignados por la base. El trigger conserva su ejecución interna.
revoke insert, update, delete on eva.bitacora from authenticated;
grant insert (ciclo, tipo, mision, descripcion, evidencia, justificacion, version_anterior, version_nueva)
  on eva.bitacora to authenticated;
revoke execute on function eva.registrar_calificacion() from public, anon, authenticated;
