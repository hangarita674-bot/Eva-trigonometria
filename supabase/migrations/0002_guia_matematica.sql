-- Guía Matemática: configuración por misión, límites y registro agregado.
-- Nada de esto contiene el texto de las consultas ni de las respuestas.

create table eva.guia_config (
  tema text primary key check (tema in ('pitagoras', 'senos', 'cosenos', 'heron', 'integradora')),
  activo boolean not null default false,
  nivel_maximo smallint not null default 2 check (nivel_maximo between 1 and 3),
  limite integer not null default 15 check (limite between 1 and 100),
  indicaciones text not null default '' check (length(indicaciones) <= 800),
  actualizado_en timestamptz not null default now()
);
insert into eva.guia_config (tema) values ('pitagoras'), ('senos'), ('cosenos'), ('heron'), ('integradora');

-- Contador de consultas por participante y misión (en nuestro sistema; no viaja al proveedor).
create table eva.guia_contador (
  codigo text not null references eva.participantes(codigo),
  tema text not null,
  consultas integer not null default 0,
  primary key (codigo, tema)
);

-- Registro agregado de uso: sin usuario, sin código y sin contenido.
create table eva.guia_uso (
  id bigint generated always as identity primary key,
  tema text not null,
  dificultad text not null,
  nivel smallint not null,
  resultado text not null,
  milisegundos integer not null,
  creado_en timestamptz not null default now()
);

alter table eva.guia_config enable row level security;
alter table eva.guia_contador enable row level security;
alter table eva.guia_uso enable row level security;
create policy guia_config_docente on eva.guia_config for all using (eva.es_docente()) with check (eva.es_docente());
create policy guia_contador_docente on eva.guia_contador for select using (eva.es_docente());
create policy guia_uso_docente on eva.guia_uso for select using (eva.es_docente());
grant select, update on eva.guia_config to authenticated;
grant select on eva.guia_contador, eva.guia_uso to authenticated;

-- Autoriza una consulta: participante activo, sin prueba A/B en curso y dentro del límite.
create or replace function eva.autorizar_guia(p_tema text, p_limite integer)
returns text language plpgsql security definer set search_path = eva, pg_temp as $$
declare
  v_codigo text := eva.codigo_actual();
  v_n integer;
begin
  if v_codigo is null then return 'no_participante'; end if;
  if exists (
    select 1 from eva.intentos i join eva.pruebas p on p.id = i.prueba_id
    where i.codigo = v_codigo and i.estado = 'en_curso' and p.estado = 'habilitada'
  ) then return 'en_prueba'; end if;
  insert into eva.guia_contador (codigo, tema, consultas) values (v_codigo, p_tema, 0) on conflict do nothing;
  select consultas into v_n from eva.guia_contador where codigo = v_codigo and tema = p_tema for update;
  if v_n >= p_limite then return 'limite'; end if;
  update eva.guia_contador set consultas = consultas + 1 where codigo = v_codigo and tema = p_tema;
  return 'ok';
end $$;
revoke all on function eva.autorizar_guia from public;
grant execute on function eva.autorizar_guia to authenticated;
