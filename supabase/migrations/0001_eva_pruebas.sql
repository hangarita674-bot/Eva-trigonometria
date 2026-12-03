-- EVA Trigonometría aplicada · servicio protegido de pruebas A y B
-- Supabase (PostgreSQL 15+). Todo el acceso pasa por reglas de fila (RLS)
-- y funciones con verificación explícita de rol. Ningún enunciado, solucionario
-- ni calificación está en el código público de la aplicación.
--
-- Roles:
--   docente      -> usuario de Supabase Auth registrado en eva.docentes
--   participante -> usuario de Supabase Auth vinculado a un código anónimo en eva.participantes
-- El código anónimo (p. ej. TA-07) identifica registros; NO sirve para entrar:
-- el acceso es con la credencial individual (contraseña de Supabase Auth).

create schema if not exists eva;
revoke all on schema eva from public;
grant usage on schema eva to authenticated;

-- ── Roles ────────────────────────────────────────────────────────────────
create table eva.docentes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nombre_visible text not null,
  creado_en timestamptz not null default now()
);

create table eva.participantes (
  codigo text primary key check (codigo ~ '^[A-Z]{2,5}-[0-9]{2,3}$'),
  user_id uuid unique references auth.users(id) on delete set null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create or replace function eva.es_docente() returns boolean
language sql stable security definer set search_path = eva, pg_temp as $$
  select exists (select 1 from eva.docentes where user_id = auth.uid());
$$;

create or replace function eva.codigo_actual() returns text
language sql stable security definer set search_path = eva, pg_temp as $$
  select codigo from eva.participantes where user_id = auth.uid() and activo;
$$;

-- ── Pruebas, enunciados reservados y solucionarios ───────────────────────
create table eva.pruebas (
  id text primary key check (id in ('A', 'B')),
  nombre text not null,
  estado text not null default 'cerrada' check (estado in ('cerrada', 'habilitada', 'finalizada')),
  duracion_min integer not null default 60 check (duracion_min between 10 and 240),
  instrucciones text not null default '',
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid
);

create table eva.pruebas_historial (
  id bigint generated always as identity primary key,
  prueba_id text not null references eva.pruebas(id),
  estado_anterior text,
  estado_nuevo text not null,
  motivo text not null default '',
  cambiado_por uuid,
  cambiado_en timestamptz not null default now()
);

-- Enunciados oficiales: nadie los lee con SELECT directo.
-- Solo eva.obtener_prueba() los entrega a un participante con la prueba habilitada.
create table eva.problemas_reservados (
  prueba_id text not null references eva.pruebas(id),
  numero smallint not null check (numero between 1 and 4),
  contenido text not null check (contenido in ('pitagoras', 'senos', 'cosenos', 'heron')),
  titulo text not null,
  enunciado text not null,
  primary key (prueba_id, numero)
);

-- Solucionarios y anclas: uso exclusivo del evaluador.
create table eva.solucionarios (
  prueba_id text not null references eva.pruebas(id),
  numero smallint not null check (numero between 1 and 4),
  referencia text not null,
  anclas text not null default '',
  primary key (prueba_id, numero)
);

-- ── Intentos y respuestas ────────────────────────────────────────────────
create table eva.intentos (
  id uuid primary key default gen_random_uuid(),
  prueba_id text not null references eva.pruebas(id),
  codigo text not null references eva.participantes(codigo),
  iniciado_en timestamptz not null default now(),
  entregado_en timestamptz,
  estado text not null default 'en_curso' check (estado in ('en_curso', 'entregado', 'anulado')),
  segundos_activos integer not null default 0 check (segundos_activos >= 0),
  dispositivo text not null default '',
  incidencias text not null default '',
  unique (prueba_id, codigo)
);

create table eva.respuestas_prueba (
  intento_id uuid not null references eva.intentos(id) on delete cascade,
  numero smallint not null check (numero between 1 and 4),
  -- seis campos: datos, representacion, procedimiento, calculos, resultado, comprobacion
  campos jsonb not null default '{}'::jsonb,
  croquis text, -- imagen PNG en data URL (opcional, tamaño limitado)
  version integer not null default 1,
  actualizado_en timestamptz not null default now(),
  primary key (intento_id, numero),
  check (croquis is null or length(croquis) < 400000)
);

-- ── Calificación manual con historial ────────────────────────────────────
create table eva.calificaciones (
  intento_id uuid not null references eva.intentos(id) on delete cascade,
  numero smallint not null check (numero between 1 and 4),
  dimension text not null check (dimension in ('comprension', 'representacion', 'procedimiento', 'calculo')),
  puntaje smallint not null check (puntaje between 0 and 3),
  observacion text not null default '',
  evaluador uuid not null,
  confirmada boolean not null default false,
  actualizado_en timestamptz not null default now(),
  primary key (intento_id, numero, dimension, evaluador)
);

create table eva.calificaciones_historial (
  id bigint generated always as identity primary key,
  intento_id uuid not null,
  numero smallint not null,
  dimension text not null,
  evaluador uuid not null,
  puntaje_anterior smallint,
  puntaje_nuevo smallint,
  observacion text,
  confirmada boolean,
  cambiado_en timestamptz not null default now()
);

create or replace function eva.registrar_calificacion() returns trigger
language plpgsql security definer set search_path = eva, pg_temp as $$
begin
  insert into eva.calificaciones_historial (intento_id, numero, dimension, evaluador, puntaje_anterior, puntaje_nuevo, observacion, confirmada)
  values (new.intento_id, new.numero, new.dimension, new.evaluador,
          case when tg_op = 'UPDATE' then old.puntaje end, new.puntaje, new.observacion, new.confirmada);
  return new;
end $$;
create trigger calificaciones_historial after insert or update on eva.calificaciones
  for each row execute function eva.registrar_calificacion();

-- ── Bitácora de investigación basada en diseño ───────────────────────────
create table eva.bitacora (
  id bigint generated always as identity primary key,
  ciclo text not null check (ciclo in ('antes', 'ciclo1', 'rediseno', 'ciclo2', 'despues')),
  tipo text not null check (tipo in ('incidencia', 'ajuste', 'observacion', 'decision')),
  mision text,
  descripcion text not null,
  evidencia text not null default '',
  justificacion text not null default '',
  version_anterior text not null default '',
  version_nueva text not null default '',
  autor uuid not null default auth.uid(),
  creado_en timestamptz not null default now()
);

-- ── Evidencias formativas (misiones), cifradas en el navegador ───────────
create table eva.evidencias_formativas (
  codigo text not null references eva.participantes(codigo),
  mision text not null,
  version_actividad text not null,
  modalidad_ayuda text not null check (modalidad_ayuda in ('pistas_programadas', 'pistas_y_guia_simulada', 'pistas_y_guia_ia')),
  cifrado jsonb not null,
  recibido_en timestamptz not null default now(),
  primary key (codigo, mision)
);

-- ── Reglas de fila ───────────────────────────────────────────────────────
alter table eva.docentes enable row level security;
alter table eva.participantes enable row level security;
alter table eva.pruebas enable row level security;
alter table eva.pruebas_historial enable row level security;
alter table eva.problemas_reservados enable row level security;
alter table eva.solucionarios enable row level security;
alter table eva.intentos enable row level security;
alter table eva.respuestas_prueba enable row level security;
alter table eva.calificaciones enable row level security;
alter table eva.calificaciones_historial enable row level security;
alter table eva.bitacora enable row level security;
alter table eva.evidencias_formativas enable row level security;

-- docentes: cada docente se ve a sí mismo; los docentes ven la lista
create policy docentes_lectura on eva.docentes for select using (eva.es_docente());
-- participantes: el docente gestiona; el participante ve solo su fila
create policy participantes_docente on eva.participantes for all using (eva.es_docente()) with check (eva.es_docente());
create policy participantes_propio on eva.participantes for select using (user_id = auth.uid());
-- pruebas: cualquiera autenticado ve nombre y estado (no contienen enunciados); solo docentes cambian
create policy pruebas_lectura on eva.pruebas for select using (eva.es_docente() or eva.codigo_actual() is not null);
create policy pruebas_docente on eva.pruebas for update using (eva.es_docente()) with check (eva.es_docente());
create policy pruebas_historial_docente on eva.pruebas_historial for select using (eva.es_docente());
-- enunciados: el docente puede leerlos para revisar; los participantes NUNCA por SELECT
create policy problemas_docente on eva.problemas_reservados for select using (eva.es_docente());
create policy solucionarios_docente on eva.solucionarios for select using (eva.es_docente());
-- intentos y respuestas: el participante solo los suyos; el docente todos
create policy intentos_docente on eva.intentos for select using (eva.es_docente());
create policy intentos_propio on eva.intentos for select using (codigo = eva.codigo_actual());
create policy intentos_docente_upd on eva.intentos for update using (eva.es_docente()) with check (eva.es_docente());
create policy respuestas_docente on eva.respuestas_prueba for select using (eva.es_docente());
create policy respuestas_propio on eva.respuestas_prueba for select
  using (exists (select 1 from eva.intentos i where i.id = intento_id and i.codigo = eva.codigo_actual()));
-- calificaciones e historial: solo docentes, y cada uno escribe con su propio identificador
create policy calificaciones_lectura on eva.calificaciones for select using (eva.es_docente());
create policy calificaciones_escritura on eva.calificaciones for insert with check (eva.es_docente() and evaluador = auth.uid());
create policy calificaciones_cambio on eva.calificaciones for update using (eva.es_docente() and evaluador = auth.uid()) with check (evaluador = auth.uid());
create policy calificaciones_historial_docente on eva.calificaciones_historial for select using (eva.es_docente());
create policy bitacora_docente on eva.bitacora for all using (eva.es_docente()) with check (eva.es_docente());
create policy evidencias_docente on eva.evidencias_formativas for select using (eva.es_docente());
create policy evidencias_propio on eva.evidencias_formativas for insert with check (codigo = eva.codigo_actual());
create policy evidencias_propio_upd on eva.evidencias_formativas for update using (codigo = eva.codigo_actual()) with check (codigo = eva.codigo_actual());

grant select, update on eva.pruebas to authenticated;
grant select on eva.docentes, eva.participantes, eva.pruebas_historial, eva.problemas_reservados, eva.solucionarios,
  eva.intentos, eva.respuestas_prueba, eva.calificaciones, eva.calificaciones_historial to authenticated;
grant insert, update, delete on eva.participantes to authenticated;
grant update on eva.intentos to authenticated;
grant insert, update on eva.calificaciones to authenticated;
grant select, insert, update, delete on eva.bitacora to authenticated;
grant select, insert, update on eva.evidencias_formativas to authenticated;

-- ── Funciones para el participante ───────────────────────────────────────
-- Entrega la prueba SOLO si: es participante activo, la prueba está habilitada
-- y su intento no fue entregado. Crea el intento la primera vez.
create or replace function eva.obtener_prueba(p_prueba text, p_dispositivo text default '')
returns jsonb language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_codigo text := eva.codigo_actual();
  v_prueba eva.pruebas;
  v_intento eva.intentos;
begin
  if v_codigo is null then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  select * into v_prueba from eva.pruebas where id = p_prueba;
  if not found or v_prueba.estado <> 'habilitada' then raise exception 'prueba_no_habilitada' using errcode = '42501'; end if;
  select * into v_intento from eva.intentos where prueba_id = p_prueba and codigo = v_codigo;
  if not found then
    insert into eva.intentos (prueba_id, codigo, dispositivo) values (p_prueba, v_codigo, left(p_dispositivo, 120))
      returning * into v_intento;
  end if;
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

-- Guarda una respuesta con control de versión (evita que dos pestañas se pisen).
create or replace function eva.guardar_respuesta(p_intento uuid, p_numero smallint, p_campos jsonb, p_croquis text, p_version integer, p_segundos integer)
returns integer language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_intento eva.intentos;
  v_actual integer;
begin
  select * into v_intento from eva.intentos where id = p_intento;
  if not found or v_intento.codigo is distinct from eva.codigo_actual() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  if v_intento.estado <> 'en_curso' then raise exception 'intento_cerrado' using errcode = '42501'; end if;
  if (select estado from eva.pruebas where id = v_intento.prueba_id) <> 'habilitada' then raise exception 'prueba_no_habilitada' using errcode = '42501'; end if;
  if p_numero not between 1 and 4 then raise exception 'numero_invalido'; end if;
  select version into v_actual from eva.respuestas_prueba where intento_id = p_intento and numero = p_numero for update;
  if found and v_actual <> p_version then raise exception 'conflicto_version' using errcode = '40001', detail = v_actual::text; end if;
  insert into eva.respuestas_prueba (intento_id, numero, campos, croquis, version)
    values (p_intento, p_numero, p_campos, p_croquis, 1)
  on conflict (intento_id, numero) do update set campos = excluded.campos, croquis = excluded.croquis,
    version = eva.respuestas_prueba.version + 1, actualizado_en = now();
  update eva.intentos set segundos_activos = greatest(segundos_activos, least(p_segundos, 4 * 3600)) where id = p_intento;
  return coalesce(v_actual, 0) + 1;
end $$;

create or replace function eva.entregar_prueba(p_intento uuid, p_segundos integer)
returns void language plpgsql security definer set search_path = eva, pg_temp as $$
begin
  update eva.intentos set estado = 'entregado', entregado_en = now(),
    segundos_activos = greatest(segundos_activos, least(p_segundos, 4 * 3600))
  where id = p_intento and codigo = eva.codigo_actual() and estado = 'en_curso';
  if not found then raise exception 'acceso_denegado' using errcode = '42501'; end if;
end $$;

-- ── Funciones para el docente ────────────────────────────────────────────
create or replace function eva.cambiar_estado_prueba(p_prueba text, p_estado text, p_motivo text default '')
returns void language plpgsql security definer set search_path = eva, pg_temp as $$
declare v_anterior text;
begin
  if not eva.es_docente() then raise exception 'acceso_denegado' using errcode = '42501'; end if;
  select estado into v_anterior from eva.pruebas where id = p_prueba for update;
  if not found then raise exception 'prueba_inexistente'; end if;
  -- Las dos pruebas no pueden estar habilitadas a la vez
  if p_estado = 'habilitada' and exists (select 1 from eva.pruebas where id <> p_prueba and estado = 'habilitada') then
    raise exception 'otra_prueba_habilitada';
  end if;
  update eva.pruebas set estado = p_estado, actualizado_en = now(), actualizado_por = auth.uid() where id = p_prueba;
  insert into eva.pruebas_historial (prueba_id, estado_anterior, estado_nuevo, motivo, cambiado_por)
    values (p_prueba, v_anterior, p_estado, p_motivo, auth.uid());
end $$;

revoke all on function eva.obtener_prueba, eva.guardar_respuesta, eva.entregar_prueba, eva.cambiar_estado_prueba from public;
grant execute on function eva.obtener_prueba, eva.guardar_respuesta, eva.entregar_prueba, eva.cambiar_estado_prueba,
  eva.es_docente, eva.codigo_actual to authenticated;

-- Estado inicial: ambas pruebas cerradas. Los enunciados se cargan aparte
-- (archivo reservado, fuera del repositorio).
insert into eva.pruebas (id, nombre, instrucciones) values
  ('A', 'Prueba inicial (forma A)', 'Resuelve individualmente los cuatro problemas. Puedes usar calculadora científica básica. No hay pistas, videos ni GeoGebra.'),
  ('B', 'Prueba final (forma B)', 'Resuelve individualmente los cuatro problemas. Puedes usar calculadora científica básica. No hay pistas, videos ni GeoGebra.');
