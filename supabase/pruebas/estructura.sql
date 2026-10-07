-- =====================================================================
-- Pruebas de comportamiento de la estructura: RLS por rol, congelado de
-- mediciones, evidencia inmutable, auditoría ciega, dictamen firmado,
-- protección de ediciones, registro de cambios, hook de token y Storage.
--
-- Corre dentro de una transacción que se deshace: no deja datos.
-- Uso: npm run supabase:pruebas   (desde web/)
-- =====================================================================

begin;

create schema pruebas;
create table pruebas.resultado (n serial primary key, prueba text not null, ok boolean not null, detalle text);
grant usage on schema pruebas to authenticated, anon;
grant select, insert on pruebas.resultado to authenticated, anon;
grant usage on sequence pruebas.resultado_n_seq to authenticated, anon;
create function pruebas.comprobar(p_prueba text, p_ok boolean, p_detalle text default null) returns void
language sql as $$
  insert into pruebas.resultado (prueba, ok, detalle) values (p_prueba, coalesce(p_ok, false), p_detalle)
$$;

-- Usuarios de prueba ----------------------------------------------------
-- a admin · b supervisor · c auditor asignado a pdv1 · d auditor sin asignar
-- e analista Haleon · f admin de otro programa · 9 cuenta desactivada
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-00000000000a', 'admin@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000b', 'supervisor@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000c', 'auditor1@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000d', 'auditor2@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000e', 'analista@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000000f', 'otro@prueba.invalid', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-000000000009', 'sinperfil@prueba.invalid', 'authenticated', 'authenticated');

insert into core.programa (id, nombre, cliente) values
  ('20000000-0000-4000-8000-000000000002', 'Programa de prueba', 'Otro cliente');

insert into core.usuario (id, programa_id, nombre, rol)
select v.id::uuid, coalesce(v.programa::uuid, (select id from core.programa where nombre = 'Plan Victoria')), v.nombre, v.rol::core.rol
from (values
  ('00000000-0000-4000-8000-00000000000a', null, 'Admin', 'admin'),
  ('00000000-0000-4000-8000-00000000000b', null, 'Supervisora', 'supervisor'),
  ('00000000-0000-4000-8000-00000000000c', null, 'Auditor uno', 'auditor-campo'),
  ('00000000-0000-4000-8000-00000000000d', null, 'Auditor dos', 'auditor-campo'),
  ('00000000-0000-4000-8000-00000000000e', null, 'Analista', 'analista-haleon'),
  ('00000000-0000-4000-8000-00000000000f', '20000000-0000-4000-8000-000000000002', 'Admin ajeno', 'admin')
) as v (id, programa, nombre, rol)
on conflict (id) do update set programa_id = excluded.programa_id, nombre = excluded.nombre, rol = excluded.rol;

-- La cuenta 9 queda desactivada: debe comportarse como si no tuviera perfil.
update core.usuario set activo = false where id = '00000000-0000-4000-8000-000000000009';

insert into core.pdv (id, programa_id, codigo, nombre, ciudad)
select v.id::uuid, coalesce(v.programa::uuid, (select id from core.programa where nombre = 'Plan Victoria')), v.codigo, v.nombre, 'Bogotá'
from (values
  ('10000000-0000-4000-8000-000000000001', null, 'prueba-uno', 'PDV uno'),
  ('10000000-0000-4000-8000-000000000002', null, 'prueba-dos', 'PDV dos'),
  ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000002', 'prueba-ajeno', 'PDV ajeno')
) as v (id, programa, codigo, nombre);

insert into core.pdv_ficha (pdv_id, vigente_desde, categoria, region, variante_cubo, mueble) values
  ('10000000-0000-4000-8000-000000000001', '2026-07-01', 'diamante', 'resto', 'cubo-advitabs', 'gondola'),
  ('10000000-0000-4000-8000-000000000002', '2026-07-01', 'plata', 'costa', 'sin-cubo', 'gondola');

insert into core.asignacion (auditor_id, pdv_id, vigencia) values
  ('00000000-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000001', '[2026-01-01,)');

-- Registro directo: crear la cuenta crea el perfil con acceso a todas las droguerías
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-000000000008', 'ana.maria_perez@prueba.invalid', 'authenticated', 'authenticated');
do $$ begin
  perform pruebas.comprobar('registro: la cuenta nueva queda habilitada como supervisor del Plan Victoria',
    exists (select 1 from core.usuario u join core.programa p on p.id = u.programa_id
            where u.id = '00000000-0000-4000-8000-000000000008' and u.rol = 'supervisor'
              and u.activo and p.nombre = 'Plan Victoria' and u.nombre = 'Ana Maria Perez'),
    (select nombre || ' · ' || rol from core.usuario where id = '00000000-0000-4000-8000-000000000008'));
end $$;

-- Cambia de usuario dentro de la transacción
create function pruebas.como(p_usuario text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_usuario, 'role', 'authenticated')::text, true);
$$;

-- 1. Visibilidad según rol y programa -----------------------------------
select pruebas.como('00000000-0000-4000-8000-00000000000c');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('auditor asignado ve solo su PDV', (select count(*) from core.pdv) = 1,
    (select count(*) from core.pdv)::text);
  perform pruebas.comprobar('auditor ve los 16 planogramas de su programa', (select count(*) from plan.planograma) = 16);
  perform pruebas.comprobar('auditor ve los 710 ítems por la cascada de RLS', (select count(*) from plan.planograma_item) = 710,
    (select count(*) from plan.planograma_item)::text);
  perform pruebas.comprobar('auditor no ve otros usuarios', (select count(*) from core.usuario) = 1);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000d');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('auditor sin asignación no ve PDV', (select count(*) from core.pdv) = 0);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000b');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('supervisor ve los PDV de su programa y no el ajeno', (select count(*) from core.pdv) = 2,
    (select count(*) from core.pdv)::text);
  perform pruebas.comprobar('supervisor no ve el registro de cambios', (select count(*) from auditoria.cambio) = 0);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-000000000008');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('registro: la cuenta nueva ve todas las droguerías del programa', (select count(*) from core.pdv) = 2,
    (select count(*) from core.pdv)::text);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000f');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('admin de otro programa no ve PDV ni reglas del Plan Victoria',
    (select count(*) from core.pdv where programa_id <> '20000000-0000-4000-8000-000000000002') = 0
    and (select count(*) from plan.edicion) = 0 and (select count(*) from plan.planograma_item) = 0);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-000000000009');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('cuenta desactivada no ve nada', (select count(*) from plan.grupo) = 0
    and (select count(*) from core.pdv) = 0);
end $$;
reset role;

set local role anon;
do $$ begin
  perform 1 from core.pdv;
  perform pruebas.comprobar('anon no puede leer tablas', false);
exception when insufficient_privilege then
  perform pruebas.comprobar('anon no puede leer tablas', true);
end $$;
reset role;

-- 2. Medición: se crea con ficha, edición y planograma congelados -------
select pruebas.como('00000000-0000-4000-8000-00000000000c');
set local role authenticated;
do $$
declare
  m captura.medicion;
begin
  insert into captura.medicion (pdv_id, periodo, ficha_id, edicion_id, estado)
  values ('10000000-0000-4000-8000-000000000001', '2026-09-15',
          gen_random_uuid(), gen_random_uuid(), 'cerrada')
  returning * into m;
  perform pruebas.comprobar('medición: periodo normalizado al primer día', m.periodo = '2026-09-01');
  perform pruebas.comprobar('medición: estado inicial borrador aunque el cliente mande otro', m.estado = 'borrador');
  perform pruebas.comprobar('medición: creada_por es quien la crea', m.creada_por = '00000000-0000-4000-8000-00000000000c');
  perform pruebas.comprobar('medición: planograma diamante/resto/cubo-advitabs',
    exists (select 1 from plan.planograma p where p.id = m.planograma_id
            and p.categoria = 'diamante' and p.region = 'resto' and p.variante_cubo = 'cubo-advitabs'));

  begin
    insert into captura.medicion (pdv_id, periodo) values ('10000000-0000-4000-8000-000000000002', '2026-09-01');
    perform pruebas.comprobar('auditor no crea mediciones de un PDV no asignado', false);
  exception when insufficient_privilege then
    perform pruebas.comprobar('auditor no crea mediciones de un PDV no asignado', true);
  end;

  begin
    insert into captura.medicion (pdv_id, periodo) values ('10000000-0000-4000-8000-000000000001', '2026-09-20');
    perform pruebas.comprobar('una sola medición activa por PDV y mes', false);
  exception when unique_violation then
    perform pruebas.comprobar('una sola medición activa por PDV y mes', true);
  end;

  -- Fotos
  insert into captura.foto (medicion_id, ruta, sha256, origen)
  values (m.id, '10000000-0000-4000-8000-000000000001/2026-09/a.jpg', repeat('a', 64), 'app');
  perform pruebas.comprobar('foto con ruta correcta se registra', true);

  begin
    insert into captura.foto (medicion_id, ruta, sha256, origen)
    values (m.id, '10000000-0000-4000-8000-000000000002/2026-09/b.jpg', repeat('b', 64), 'app');
    perform pruebas.comprobar('foto con ruta de otro PDV se rechaza', false);
  exception when raise_exception then
    perform pruebas.comprobar('foto con ruta de otro PDV se rechaza', true);
  end;

  begin
    insert into captura.foto (medicion_id, ruta, sha256, origen)
    values (m.id, '10000000-0000-4000-8000-000000000001/2026-09/c.jpg', repeat('a', 64), 'app');
    perform pruebas.comprobar('la misma foto (sha256) no se sube dos veces', false);
  exception when unique_violation then
    perform pruebas.comprobar('la misma foto (sha256) no se sube dos veces', true);
  end;

  update captura.foto set ruta = 'x' where medicion_id = m.id;
  perform pruebas.comprobar('el auditor no puede editar fotos', not found);

  update captura.medicion set estado = 'cerrada' where id = m.id;
  perform pruebas.comprobar('el auditor no cambia estados directamente', not found);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000d');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('auditor sin asignación no ve mediciones ni fotos',
    (select count(*) from captura.medicion) = 0 and (select count(*) from captura.foto) = 0);
end $$;
reset role;

-- 3. Reglas de integridad que aplican a todos (también al servicio) ------
do $$
declare
  v_medicion uuid := (select id from captura.medicion where pdv_id = '10000000-0000-4000-8000-000000000001');
begin
  begin
    update captura.foto set sha256 = repeat('f', 64) where medicion_id = v_medicion;
    perform pruebas.comprobar('la identidad de la foto no cambia ni con permisos totales', false);
  exception when raise_exception then
    perform pruebas.comprobar('la identidad de la foto no cambia ni con permisos totales', true);
  end;

  begin
    delete from captura.foto where medicion_id = v_medicion;
    perform pruebas.comprobar('las fotos originales no se borran', false);
  exception when raise_exception then
    perform pruebas.comprobar('las fotos originales no se borran', true);
  end;

  begin
    update captura.medicion set estado = 'cerrada' where id = v_medicion;
    perform pruebas.comprobar('transición borrador → cerrada se rechaza', false);
  exception when raise_exception then
    perform pruebas.comprobar('transición borrador → cerrada se rechaza', true);
  end;

  update captura.medicion set estado = 'fotos-cargadas' where id = v_medicion;
  perform pruebas.comprobar('transición borrador → fotos-cargadas se permite', found);

  begin
    update captura.medicion set periodo = '2026-10-01' where id = v_medicion;
    perform pruebas.comprobar('el periodo congelado no cambia', false);
  exception when raise_exception then
    perform pruebas.comprobar('el periodo congelado no cambia', true);
  end;

  begin
    update core.pdv_ficha set categoria = 'oro' where pdv_id = '10000000-0000-4000-8000-000000000001';
    perform pruebas.comprobar('una ficha usada no cambia de categoría', false);
  exception when raise_exception then
    perform pruebas.comprobar('una ficha usada no cambia de categoría', true);
  end;

  update core.pdv_ficha set vigente_hasta = '2026-11-01' where pdv_id = '10000000-0000-4000-8000-000000000001';
  perform pruebas.comprobar('una ficha usada sí puede cerrar su vigencia', found);

  begin
    insert into core.pdv_ficha (pdv_id, vigente_desde, categoria, region, variante_cubo, mueble)
    values ('10000000-0000-4000-8000-000000000002', '2026-08-01', 'oro', 'costa', 'sin-cubo', 'gondola');
    perform pruebas.comprobar('dos fichas del mismo PDV no se solapan', false);
  exception when exclusion_violation then
    perform pruebas.comprobar('dos fichas del mismo PDV no se solapan', true);
  end;

  begin
    update plan.regla_clase set regla_apilado = 'si' where clase_codigo = 'AT';
    perform pruebas.comprobar('una edición con mediciones no se modifica', false);
  exception when raise_exception then
    perform pruebas.comprobar('una edición con mediciones no se modifica', true);
  end;

  begin
    delete from plan.planograma_item where clase_codigo = 'RA';
    perform pruebas.comprobar('tampoco sus planogramas', false);
  exception when raise_exception then
    perform pruebas.comprobar('tampoco sus planogramas', true);
  end;

  perform pruebas.comprobar('el registro de cambios guarda quién creó la medición',
    exists (select 1 from auditoria.cambio c
            where c.tabla = 'captura.medicion' and c.operacion = 'INSERT'
              and c.actor = '00000000-0000-4000-8000-00000000000c'));
end $$;

-- 4. Auditoría ciega y dictamen -----------------------------------------
-- El servicio deja una propuesta lista y la medición sale sorteada.
do $$
declare
  v_medicion uuid := (select id from captura.medicion where pdv_id = '10000000-0000-4000-8000-000000000001');
  v_pipeline uuid;
  v_analisis uuid;
  v_foto uuid := (select id from captura.foto where medicion_id = v_medicion);
  v_caja uuid;
begin
  insert into vision.pipeline_version (nombre, version_motor_reglas) values ('prueba', '0.0.0')
  returning id into v_pipeline;
  insert into vision.analisis (medicion_id, pipeline_version_id, estado, vigente)
  values (v_medicion, v_pipeline, 'listo', true) returning id into v_analisis;
  insert into vision.caja_detectada (analisis_id, foto_id, bbox, clase_codigo, confianza, decision)
  values (v_analisis, v_foto, '{10,10,50,80}', 'NH', 0.9, 'no-haleon') returning id into v_caja;
  insert into evaluacion.evaluacion (analisis_id, version_motor, version_formula, puntaje_propuesto, completa, vigente)
  values (v_analisis, '0.0.0', 'provisional', 45, true, true);
  insert into revision.alerta (medicion_id, caja_id, tipo) values (v_medicion, v_caja, 'intruso');
  update captura.medicion set estado = 'en-analisis' where id = v_medicion;
  update captura.medicion set estado = 'propuesta-lista' where id = v_medicion;
  insert into revision.muestra_ciega (periodo, medicion_id, semilla) values ('2026-09-01', v_medicion, 'prueba');
end $$;

select pruebas.como('00000000-0000-4000-8000-00000000000b');
set local role authenticated;
do $$
declare
  v_medicion uuid := (select id from captura.medicion where pdv_id = '10000000-0000-4000-8000-000000000001');
  v_revision uuid;
  v_dictamen uuid;
begin
  perform pruebas.comprobar('ciega: el supervisor no ve la evaluación', (select count(*) from evaluacion.evaluacion) = 0);
  perform pruebas.comprobar('ciega: ni las cajas detectadas', (select count(*) from vision.caja_detectada) = 0);
  perform pruebas.comprobar('ciega: ni las alertas', (select count(*) from revision.alerta) = 0);
  perform pruebas.comprobar('ciega: sí ve que el análisis existe', (select count(*) from vision.analisis) = 1);

  begin
    insert into revision.revision (medicion_id, auditor_id, modo)
    values (v_medicion, '00000000-0000-4000-8000-00000000000b', 'asistida');
    perform pruebas.comprobar('ciega: no se puede abrir una revisión asistida', false);
  exception when insufficient_privilege then
    perform pruebas.comprobar('ciega: no se puede abrir una revisión asistida', true);
  end;

  insert into revision.revision (medicion_id, auditor_id, modo)
  values (v_medicion, '00000000-0000-4000-8000-00000000000b', 'ciega') returning id into v_revision;
  insert into revision.conteo_grupo (revision_id, entrepano_prioridad, grupo_codigo, caras, cumple)
  values (v_revision, 1, 'dolex-verdes', 5, true);
  update revision.revision set cerrada = now() where id = v_revision;

  perform pruebas.comprobar('ciega: al cerrar la revisión aparece la propuesta',
    (select count(*) from evaluacion.evaluacion) = 1 and (select count(*) from revision.alerta) = 1);

  begin
    insert into revision.conteo_grupo (revision_id, entrepano_prioridad, grupo_codigo, caras, cumple)
    values (v_revision, 1, 'dolex-rojos', 3, true);
    perform pruebas.comprobar('una revisión cerrada no admite más conteos', false);
  exception when insufficient_privilege then
    perform pruebas.comprobar('una revisión cerrada no admite más conteos', true);
  end;

  insert into revision.dictamen (medicion_id, revision_id, puntaje_exhibicion, detalle)
  values (v_medicion, v_revision, 45, '{}') returning id into v_dictamen;
  update revision.dictamen set firmado_por = '00000000-0000-4000-8000-00000000000b', firmado_en = now()
  where id = v_dictamen;
  perform pruebas.comprobar('el supervisor firma el dictamen', found);

  begin
    update revision.dictamen set puntaje_exhibicion = 50 where id = v_dictamen;
    perform pruebas.comprobar('un dictamen firmado no se modifica', false);
  exception when raise_exception then
    perform pruebas.comprobar('un dictamen firmado no se modifica', true);
  end;

  begin
    insert into revision.dictamen (medicion_id, revision_id, version, reemplaza_a, puntaje_exhibicion, detalle)
    values (v_medicion, v_revision, 2, v_dictamen, 50, '{}');
    perform pruebas.comprobar('una versión nueva exige motivo', false);
  exception when check_violation then
    perform pruebas.comprobar('una versión nueva exige motivo', true);
  end;
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000c');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('el auditor de campo ve el dictamen de su PDV', (select count(*) from revision.dictamen) = 1);
  perform pruebas.comprobar('pero no las revisiones ni las alertas',
    (select count(*) from revision.revision) = 0 and (select count(*) from revision.alerta) = 0);
end $$;
reset role;

-- 5. Hook de token -------------------------------------------------------
do $$
declare
  v jsonb;
begin
  v := app.custom_access_token_hook(
    '{"user_id": "00000000-0000-4000-8000-00000000000b", "claims": {"app_metadata": {"provider": "email"}}}');
  perform pruebas.comprobar('hook: agrega el rol y conserva el resto de app_metadata',
    v -> 'claims' -> 'app_metadata' ->> 'rol' = 'supervisor'
    and v -> 'claims' -> 'app_metadata' ->> 'provider' = 'email', v::text);

  v := app.custom_access_token_hook(
    '{"user_id": "00000000-0000-4000-8000-000000000009", "claims": {"app_metadata": {"rol": "admin"}}}');
  perform pruebas.comprobar('hook: una cuenta desactivada no conserva un rol falso',
    not (v -> 'claims' -> 'app_metadata' ? 'rol'), v::text);
end $$;

-- 6. Storage --------------------------------------------------------------
select pruebas.como('00000000-0000-4000-8000-00000000000c');
set local role authenticated;
do $$ begin
  insert into storage.objects (bucket_id, name, owner_id)
  values ('fotos-originales', '10000000-0000-4000-8000-000000000001/2026-09/a.jpg', '00000000-0000-4000-8000-00000000000c');
  perform pruebas.comprobar('storage: el auditor sube a la carpeta de su PDV', true);

  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('fotos-originales', '10000000-0000-4000-8000-000000000002/2026-09/a.jpg', '00000000-0000-4000-8000-00000000000c');
    perform pruebas.comprobar('storage: no sube a la carpeta de otro PDV', false);
  exception when insufficient_privilege then
    perform pruebas.comprobar('storage: no sube a la carpeta de otro PDV', true);
  end;

  begin
    insert into storage.objects (bucket_id, name, owner_id)
    values ('fotos-originales', '10000000-0000-4000-8000-000000000001/septiembre/a.jpg', '00000000-0000-4000-8000-00000000000c');
    perform pruebas.comprobar('storage: la carpeta del mes debe ser AAAA-MM', false);
  exception when insufficient_privilege then
    perform pruebas.comprobar('storage: la carpeta del mes debe ser AAAA-MM', true);
  end;

  -- La API de Storage habilita así el borrado; lo que decide es la política.
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'fotos-originales';
  perform pruebas.comprobar('storage: un original no se puede borrar', not found);
  perform set_config('storage.allow_delete_query', 'false', true);
end $$;
reset role;

select pruebas.como('00000000-0000-4000-8000-00000000000d');
set local role authenticated;
do $$ begin
  perform pruebas.comprobar('storage: otro auditor no ve la foto',
    (select count(*) from storage.objects where bucket_id = 'fotos-originales') = 0);
end $$;
reset role;

select n, prueba, ok, detalle from pruebas.resultado order by n;

rollback;
