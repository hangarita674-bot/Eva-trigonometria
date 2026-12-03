-- A y B comparten 45 minutos efectivos en sesiones de 50 minutos.
alter table eva.pruebas alter column duracion_min set default 45;

update eva.pruebas
   set duracion_min = 45
 where id in ('A', 'B')
   and duracion_min <> 45;
