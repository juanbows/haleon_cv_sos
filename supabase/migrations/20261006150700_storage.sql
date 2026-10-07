-- =====================================================================
-- Storage: buckets privados y políticas por carpeta
-- Todo se sirve con URLs firmadas de corta duración; ningún bucket es público.
--
--   fotos-originales/{pdv_id}/{AAAA-MM}/{archivo}   evidencia: se sube, no se cambia ni se borra
--   fotos-derivadas/{pdv_id}/{AAAA-MM}/{archivo}    miniaturas y recortes (los escribe el servidor)
--   importaciones/{programa_id}/{archivo}           registros de auditoría manual crudos
--   rieles/{tipo_riel}/{archivo}                     artes de riel por campaña
--   galeria/…  datasets/…                            material de entrenamiento
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('fotos-originales', 'fotos-originales', false, 52428800,
    array['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp']),
  ('fotos-derivadas', 'fotos-derivadas', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('importaciones', 'importaciones', false, 26214400,
    array['text/csv', 'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/pdf']),
  ('rieles', 'rieles', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('galeria', 'galeria', false, 20971520,
    array['image/jpeg', 'image/png', 'image/webp']),
  ('datasets', 'datasets', false, 52428800, null)
on conflict (id) do nothing;

-- fotos-originales: sube quien puede capturar en ese PDV, en una carpeta de
-- mes válida; ve quien puede ver el PDV. Sin políticas de UPDATE ni DELETE:
-- nadie puede alterar un original (tampoco con upsert).
create policy "fotos-originales: subir" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-originales'
    and app.puede_capturar_pdv(app.a_uuid((storage.foldername(name))[1]))
    and (storage.foldername(name))[2] ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
    and cardinality(storage.foldername(name)) = 2
  );
create policy "fotos-originales: ver" on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-originales'
    and app.puede_ver_pdv(app.a_uuid((storage.foldername(name))[1]))
  );

create policy "fotos-derivadas: ver" on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-derivadas'
    and app.puede_ver_pdv(app.a_uuid((storage.foldername(name))[1]))
  );

create policy "importaciones: subir" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'importaciones'
    and (select app.rol()) in ('supervisor', 'admin')
    and app.a_uuid((storage.foldername(name))[1]) = (select app.programa())
  );
create policy "importaciones: ver" on storage.objects for select to authenticated
  using (
    bucket_id = 'importaciones'
    and (select app.rol()) in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
    and app.a_uuid((storage.foldername(name))[1]) = (select app.programa())
  );

create policy "rieles: ver" on storage.objects for select to authenticated
  using (bucket_id = 'rieles' and (select app.rol()) <> 'ninguno');
create policy "rieles: administrar" on storage.objects for all to authenticated
  using (bucket_id = 'rieles' and (select app.rol()) in ('ciencia-datos', 'admin'))
  with check (bucket_id = 'rieles' and (select app.rol()) in ('ciencia-datos', 'admin'));

create policy "galeria y datasets: ciencia de datos" on storage.objects for all to authenticated
  using (bucket_id in ('galeria', 'datasets') and (select app.rol()) in ('ciencia-datos', 'admin'))
  with check (bucket_id in ('galeria', 'datasets') and (select app.rol()) in ('ciencia-datos', 'admin'));
