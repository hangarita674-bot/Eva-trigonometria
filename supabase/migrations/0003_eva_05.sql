-- Las cuentas docentes y de participante tienen funciones distintas.
create or replace function eva.codigo_actual() returns text
language sql stable security definer set search_path = eva, pg_temp as $$
  select codigo from eva.participantes where user_id = auth.uid() and activo and not eva.es_docente();
$$;
revoke execute on function eva.codigo_actual, eva.es_docente from public, anon;

-- La sesión formativa completa incluye familiarización, cinco misiones y eventos.
-- Las filas anteriores permanecen disponibles para el docente.
alter table eva.evidencias_formativas
  add column revision integer not null default 0,
  add column envio uuid,
  add column cuenta uuid references auth.users(id) on delete set null;

alter table eva.evidencias_formativas drop constraint evidencias_formativas_modalidad_ayuda_check;
alter table eva.evidencias_formativas add check
  (modalidad_ayuda in ('pistas_programadas', 'pistas_y_guia_simulada', 'pistas_y_guia_ia', 'pistas_y_guia_programada'));

revoke update, delete on eva.participantes from authenticated;
grant update (activo) on eva.participantes to authenticated;

revoke insert, update on eva.evidencias_formativas from authenticated;
create policy evidencias_copia_propia on eva.evidencias_formativas for select to authenticated
  using (mision = 'sesion' and cuenta = auth.uid() and codigo = eva.codigo_actual());

create function eva.guardar_evidencia(p_revision integer, p_envio uuid, p_version text,
  p_modalidad text, p_cifrado jsonb)
returns integer language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_codigo text := eva.codigo_actual();
  v_actual eva.evidencias_formativas;
begin
  if v_codigo is null then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  if p_envio is null or p_revision is null or p_revision < 0 or
     coalesce(length(p_version), 0) not between 1 and 100 or
     jsonb_typeof(p_cifrado) is distinct from 'object' or
     pg_column_size(p_cifrado) > 2097152 or
     not (p_cifrado ?& array['estudiante', 'investigador']) or
     p_cifrado #>> '{estudiante,alg}' is distinct from 'AES-GCM' or
     p_cifrado #>> '{investigador,formato}' is distinct from 'EVA-sobre-v1' then
    raise exception 'evidencia_invalida';
  end if;
  -- Serializa también la primera escritura, cuando aún no existe una fila.
  perform 1 from eva.participantes where codigo = v_codigo and user_id = auth.uid() and activo for update;
  if not found then raise exception 'acceso_denegado' using errcode = '42501'; end if;

  select * into v_actual from eva.evidencias_formativas where codigo = v_codigo and mision = 'sesion';
  if found then
    if v_actual.cuenta is distinct from auth.uid() then
      raise exception 'acceso_denegado' using errcode = '42501';
    end if;
    if v_actual.envio = p_envio then return v_actual.revision; end if;
  end if;
  if coalesce(v_actual.revision, 0) <> p_revision then
    raise exception 'conflicto_evidencia' using errcode = '40001';
  end if;

  insert into eva.evidencias_formativas
    (codigo, mision, version_actividad, modalidad_ayuda, cifrado, recibido_en, revision, envio, cuenta)
  values
    (v_codigo, 'sesion', p_version, p_modalidad, p_cifrado, now(), p_revision + 1, p_envio, auth.uid())
  on conflict (codigo, mision) do update set
    version_actividad = excluded.version_actividad, modalidad_ayuda = excluded.modalidad_ayuda,
    cifrado = excluded.cifrado, recibido_en = excluded.recibido_en,
    revision = excluded.revision, envio = excluded.envio;
  return p_revision + 1;
end $$;

-- Las transiciones quedan auditadas. El índice también protege cambios SQL simultáneos.
revoke update on eva.pruebas, eva.intentos from authenticated;
create unique index pruebas_una_habilitada on eva.pruebas (estado) where estado = 'habilitada';

create or replace function eva.cambiar_estado_prueba(p_prueba text, p_estado text, p_motivo text default '')
returns void language plpgsql security definer set search_path = eva, pg_temp as $$
declare v_anterior text;
begin
  if not eva.es_docente() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  perform 1 from eva.pruebas order by id for update;
  select estado into v_anterior from eva.pruebas where id = p_prueba;
  if not found then raise exception 'prueba_inexistente'; end if;
  if p_estado = 'habilitada' then
    if exists (select 1 from eva.pruebas where id <> p_prueba and estado = 'habilitada') then
      raise exception 'otra_prueba_habilitada';
    end if;
    if (select count(*) from eva.problemas_reservados where prueba_id = p_prueba and btrim(enunciado) <> '') <> 4 then
      raise exception 'instrumento_incompleto';
    end if;
  end if;
  update eva.pruebas set estado = p_estado, actualizado_en = now(), actualizado_por = auth.uid() where id = p_prueba;
  insert into eva.pruebas_historial (prueba_id, estado_anterior, estado_nuevo, motivo, cambiado_por)
    values (p_prueba, v_anterior, p_estado, left(coalesce(p_motivo, ''), 1000), auth.uid());
end $$;

-- El estado de la prueba y del intento se bloquean en el mismo orden al abrir,
-- guardar y entregar. Una entrega confirmada se puede reintentar.
create or replace function eva.obtener_prueba(p_prueba text, p_dispositivo text default '')
returns jsonb language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_codigo text := eva.codigo_actual();
  v_prueba eva.pruebas;
  v_intento eva.intentos;
begin
  if v_codigo is null then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  select * into v_prueba from eva.pruebas where id = p_prueba for share;
  if not found or v_prueba.estado <> 'habilitada' then raise exception 'prueba_no_habilitada' using errcode = '42501'; end if;
  if (select count(*) from eva.problemas_reservados where prueba_id = p_prueba and btrim(enunciado) <> '') <> 4 then
    raise exception 'instrumento_incompleto';
  end if;
  perform 1 from eva.participantes where codigo = v_codigo and user_id = auth.uid() and activo for update;
  if not found then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  insert into eva.intentos (prueba_id, codigo, dispositivo)
    values (p_prueba, v_codigo, left(coalesce(p_dispositivo, ''), 120))
    on conflict (prueba_id, codigo) do nothing;
  select * into v_intento from eva.intentos where prueba_id = p_prueba and codigo = v_codigo for share;
  if v_intento.estado <> 'en_curso' then raise exception 'intento_cerrado' using errcode = '42501'; end if;
  return jsonb_build_object(
    'intento', jsonb_build_object('id', v_intento.id, 'iniciado_en', v_intento.iniciado_en, 'segundos_activos', v_intento.segundos_activos),
    'prueba', jsonb_build_object('id', v_prueba.id, 'nombre', v_prueba.nombre, 'duracion_min', v_prueba.duracion_min, 'instrucciones', v_prueba.instrucciones),
    'problemas', (select jsonb_agg(jsonb_build_object('numero', numero, 'titulo', titulo, 'enunciado', enunciado) order by numero)
                  from eva.problemas_reservados where prueba_id = p_prueba),
    'respuestas', coalesce((select jsonb_agg(jsonb_build_object('numero', numero, 'campos', campos, 'croquis', croquis, 'version', version))
                  from eva.respuestas_prueba where intento_id = v_intento.id), '[]'::jsonb)
  );
end $$;

create or replace function eva.guardar_respuesta(p_intento uuid, p_numero smallint, p_campos jsonb, p_croquis text, p_version integer, p_segundos integer)
returns integer language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_intento eva.intentos;
  v_estado text;
  v_respuesta eva.respuestas_prueba;
begin
  select * into v_intento from eva.intentos where id = p_intento;
  if not found or v_intento.codigo is distinct from eva.codigo_actual() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  select estado into v_estado from eva.pruebas where id = v_intento.prueba_id for share;
  select * into strict v_intento from eva.intentos where id = p_intento for update;
  if v_intento.estado <> 'en_curso' then raise exception 'intento_cerrado' using errcode = '42501'; end if;
  if v_estado <> 'habilitada' then raise exception 'prueba_no_habilitada' using errcode = '42501'; end if;
  if p_numero is null or p_numero not between 1 and 4 or
     jsonb_typeof(p_campos) is distinct from 'object' or pg_column_size(p_campos) > 64000 or
     (p_croquis is not null and p_croquis !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$') then
    raise exception 'respuesta_invalida';
  end if;
  select * into v_respuesta from eva.respuestas_prueba where intento_id = p_intento and numero = p_numero;
  if coalesce(v_respuesta.version, 0) is distinct from p_version then
    if v_respuesta.version = p_version + 1 and v_respuesta.campos = p_campos and
       v_respuesta.croquis is not distinct from p_croquis then return v_respuesta.version; end if;
    raise exception 'conflicto_version' using errcode = '40001';
  end if;
  insert into eva.respuestas_prueba (intento_id, numero, campos, croquis, version)
    values (p_intento, p_numero, p_campos, p_croquis, p_version + 1)
  on conflict (intento_id, numero) do update set campos = excluded.campos, croquis = excluded.croquis,
    version = excluded.version, actualizado_en = now();
  update eva.intentos set segundos_activos = greatest(segundos_activos, least(p_segundos, 14400)) where id = p_intento;
  return p_version + 1;
end $$;

create or replace function eva.entregar_prueba(p_intento uuid, p_segundos integer)
returns void language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_intento eva.intentos;
  v_estado text;
begin
  select * into v_intento from eva.intentos where id = p_intento;
  if not found or v_intento.codigo is distinct from eva.codigo_actual() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  select estado into v_estado from eva.pruebas where id = v_intento.prueba_id for share;
  select * into strict v_intento from eva.intentos where id = p_intento for update;
  if v_intento.estado = 'entregado' then return; end if;
  if v_intento.estado <> 'en_curso' then raise exception 'intento_cerrado' using errcode = '42501'; end if;
  if v_estado <> 'habilitada' then raise exception 'prueba_no_habilitada' using errcode = '42501'; end if;
  update eva.intentos set estado = 'entregado', entregado_en = now(),
    segundos_activos = greatest(segundos_activos, least(p_segundos, 14400)) where id = p_intento;
end $$;

create policy guia_config_participante on eva.guia_config for select to authenticated
  using (eva.codigo_actual() is not null);

create function eva.usar_guia(p_tema text, p_nivel integer)
returns text language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_codigo text := eva.codigo_actual();
  v_config eva.guia_config;
begin
  if v_codigo is null then return 'no_participante'; end if;
  perform 1 from eva.pruebas order by id for share;
  perform 1 from eva.participantes where codigo = v_codigo and user_id = auth.uid() and activo for update;
  if not found then return 'no_participante'; end if;
  if exists (
    select 1 from eva.intentos i join eva.pruebas p on p.id = i.prueba_id
    where i.codigo = v_codigo and i.estado = 'en_curso' and p.estado = 'habilitada'
  ) then return 'en_prueba'; end if;
  select * into v_config from eva.guia_config where tema = p_tema for share;
  if not found or not v_config.activo then return 'desactivada'; end if;
  if p_nivel is null or p_nivel not between 1 and v_config.nivel_maximo then return 'nivel'; end if;

  insert into eva.guia_contador (codigo, tema, consultas) values (v_codigo, p_tema, 1)
    on conflict (codigo, tema) do update set consultas = eva.guia_contador.consultas + 1
    where eva.guia_contador.consultas < v_config.limite;
  if not found then return 'limite'; end if;
  return 'ok';
end $$;

-- Compatibilidad de la función opcional de 0.4 con la configuración del servidor.
create or replace function eva.autorizar_guia(p_tema text, p_limite integer)
returns text language sql security definer set search_path = eva, pg_temp as $$
  select eva.usar_guia(p_tema, 1);
$$;

revoke execute on function eva.guardar_evidencia, eva.usar_guia from public, anon;
grant execute on function eva.guardar_evidencia, eva.usar_guia to authenticated;
grant usage, select on sequence eva.bitacora_id_seq to authenticated;

create function eva.configurar_guia(p_config jsonb)
returns void language plpgsql security definer set search_path = eva, pg_temp as $$
begin
  if not eva.es_docente() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  update eva.guia_config as g
    set activo = c.activo, nivel_maximo = c.nivel_maximo,
        limite = c.limite, indicaciones = c.indicaciones, actualizado_en = now()
    from jsonb_to_recordset(p_config) as c(tema text, activo boolean, nivel_maximo smallint, limite int, indicaciones text)
    where g.tema = c.tema
      and (g.activo, g.nivel_maximo, g.limite, g.indicaciones) is distinct from
          (c.activo, c.nivel_maximo, c.limite, c.indicaciones);
end $$;
revoke execute on function eva.configurar_guia from public, anon;
grant execute on function eva.configurar_guia to authenticated;
