-- PLANTILLA SIN CONTENIDO. Copiar a .reservado/instrumentos.sql (excluido de Git),
-- pegar los enunciados exactos de los Apéndices A y B y las referencias del
-- Apéndice C del manuscrito vigente, y ejecutar en el SQL Editor de Supabase.
-- No subir el archivo con contenido a ningún repositorio.

insert into eva.problemas_reservados (prueba_id, numero, contenido, titulo, enunciado) values
  ('A', 1, 'pitagoras', '<título A1>', '<enunciado exacto A1>'),
  ('A', 2, 'senos',     '<título A2>', '<enunciado exacto A2>'),
  ('A', 3, 'cosenos',   '<título A3>', '<enunciado exacto A3>'),
  ('A', 4, 'heron',     '<título A4>', '<enunciado exacto A4>'),
  ('B', 1, 'pitagoras', '<título B1>', '<enunciado exacto B1>'),
  ('B', 2, 'senos',     '<título B2>', '<enunciado exacto B2>'),
  ('B', 3, 'cosenos',   '<título B3>', '<enunciado exacto B3>'),
  ('B', 4, 'heron',     '<título B4>', '<enunciado exacto B4>')
on conflict (prueba_id, numero) do update set titulo = excluded.titulo, enunciado = excluded.enunciado, contenido = excluded.contenido;

insert into eva.solucionarios (prueba_id, numero, referencia, anclas) values
  ('A', 1, '<referencia>', '<anclas>'),
  ('A', 2, '<referencia>', '<anclas>'),
  ('A', 3, '<referencia>', '<anclas>'),
  ('A', 4, '<referencia>', '<anclas>'),
  ('B', 1, '<referencia>', '<anclas>'),
  ('B', 2, '<referencia>', '<anclas>'),
  ('B', 3, '<referencia>', '<anclas>'),
  ('B', 4, '<referencia>', '<anclas>')
on conflict (prueba_id, numero) do update set referencia = excluded.referencia, anclas = excluded.anclas;
