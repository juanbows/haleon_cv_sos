-- =====================================================================
-- Seguridad: funciones de apoyo, RLS en todas las tablas, permisos y
-- hook de token. Diseño: docs/ARQUITECTURA_DATOS.md §6.
--
-- Reglas:
--  * RLS activo en todas las tablas; sin política para un comando = negado.
--  * Una fila hija es visible solo si su fila padre lo es (las políticas
--    consultan la tabla padre, que aplica su propia RLS).
--  * El rol se lee de core.usuario en cada consulta: una baja es inmediata.
--    El hook de token copia el rol al JWT solo para la interfaz.
--  * Las escrituras de visión y evaluación las hace únicamente el rol de
--    servicio (que no pasa por RLS).
--  * Toda función nueva en estos esquemas debe revocar EXECUTE a PUBLIC.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funciones de apoyo
-- ---------------------------------------------------------------------

create function app.rol() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select u.rol::text from core.usuario u where u.id = (select auth.uid()) and u.activo),
    'ninguno'
  )
$$;

create function app.programa() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.programa_id from core.usuario u where u.id = (select auth.uid()) and u.activo
$$;

-- PDV visibles: todos los del programa para los roles globales; para el
-- auditor de campo, solo los que tiene asignados hoy.
create function app.puede_ver_pdv(p_pdv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from core.pdv p
    where p.id = p_pdv
      and p.programa_id = app.programa()
      and (
        app.rol() in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
        or (app.rol() = 'auditor-campo' and exists (
          select 1 from core.asignacion a
          where a.pdv_id = p.id
            and a.auditor_id = (select auth.uid())
            and current_date <@ a.vigencia
        ))
      )
  )
$$;

-- Quién puede tomar y subir fotos de un PDV.
create function app.puede_capturar_pdv(p_pdv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.puede_ver_pdv(p_pdv) and app.rol() in ('auditor-campo', 'supervisor')
$$;

-- Se pueden agregar fotos mientras la medición no ha pasado a análisis.
create function app.puede_capturar_medicion(p_medicion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from captura.medicion m
    where m.id = p_medicion
      and m.estado in ('borrador', 'fotos-cargadas')
      and app.puede_capturar_pdv(m.pdv_id)
  )
$$;

create function app.medicion_de_analisis(p_analisis uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.medicion_id from vision.analisis a where a.id = p_analisis
$$;

create function app.en_muestra_ciega(p_medicion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from revision.muestra_ciega mc where mc.medicion_id = p_medicion)
$$;

-- Auditoría ciega: si la medición salió sorteada, la propuesta del sistema
-- (detecciones, evaluación y alertas) queda oculta hasta que se cierre una
-- revisión ciega. Ciencia de datos y administración no revisan, así que la ven.
create function app.propuesta_visible(p_medicion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.rol() in ('ciencia-datos', 'admin')
      or not app.en_muestra_ciega(p_medicion)
      or exists (
        select 1 from revision.revision r
        where r.medicion_id = p_medicion and r.modo = 'ciega' and r.cerrada is not null
      )
$$;

-- Un dictamen solo lo crea quien hizo una revisión de esa misma medición.
create function app.revision_propia(p_revision uuid, p_medicion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from revision.revision r
    where r.id = p_revision
      and r.medicion_id = p_medicion
      and r.auditor_id = (select auth.uid())
  )
$$;

-- Convierte el primer segmento de una ruta de Storage en uuid sin fallar.
create function app.a_uuid(p_texto text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return p_texto::uuid;
exception when invalid_text_representation then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- RLS en todas las tablas
-- ---------------------------------------------------------------------

do $$
declare
  t record;
begin
  for t in
    select schemaname, tablename from pg_tables
    where schemaname in ('core', 'plan', 'captura', 'vision', 'evaluacion', 'revision', 'historico', 'auditoria')
  loop
    execute format('alter table %I.%I enable row level security', t.schemaname, t.tablename);
  end loop;
end $$;

-- core --------------------------------------------------------------------

create policy programa_ver on core.programa for select to authenticated
  using (id = (select app.programa()));

create policy usuario_ver on core.usuario for select to authenticated
  using (
    id = (select auth.uid())
    or ((select app.rol()) in ('supervisor', 'admin') and programa_id = (select app.programa()))
  );
create policy usuario_administrar on core.usuario for all to authenticated
  using ((select app.rol()) = 'admin' and programa_id = (select app.programa()))
  with check ((select app.rol()) = 'admin' and programa_id = (select app.programa()));

create policy pdv_ver on core.pdv for select to authenticated
  using (app.puede_ver_pdv(id));
create policy pdv_administrar on core.pdv for all to authenticated
  using ((select app.rol()) = 'admin' and programa_id = (select app.programa()))
  with check ((select app.rol()) = 'admin' and programa_id = (select app.programa()));

create policy ficha_ver on core.pdv_ficha for select to authenticated
  using (app.puede_ver_pdv(pdv_id));
create policy ficha_administrar on core.pdv_ficha for all to authenticated
  using ((select app.rol()) in ('supervisor', 'admin') and app.puede_ver_pdv(pdv_id))
  with check ((select app.rol()) in ('supervisor', 'admin') and app.puede_ver_pdv(pdv_id));

create policy asignacion_ver on core.asignacion for select to authenticated
  using (
    auditor_id = (select auth.uid())
    or ((select app.rol()) in ('supervisor', 'admin') and app.puede_ver_pdv(pdv_id))
  );
create policy asignacion_administrar on core.asignacion for all to authenticated
  using ((select app.rol()) in ('supervisor', 'admin') and app.puede_ver_pdv(pdv_id))
  with check (
    (select app.rol()) in ('supervisor', 'admin')
    and app.puede_ver_pdv(pdv_id)
    and exists (select 1 from core.usuario u where u.id = auditor_id and u.rol = 'auditor-campo')
  );

-- plan --------------------------------------------------------------------

create policy edicion_ver on plan.edicion for select to authenticated
  using (programa_id = (select app.programa()));
create policy edicion_administrar on plan.edicion for all to authenticated
  using ((select app.rol()) = 'admin' and programa_id = (select app.programa()))
  with check ((select app.rol()) = 'admin' and programa_id = (select app.programa()));

-- Tablas que cuelgan de una edición
create policy ver on plan.categoria_edicion for select to authenticated
  using (exists (select 1 from plan.edicion e where e.id = edicion_id));
create policy administrar on plan.categoria_edicion for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id));

create policy ver on plan.regla_clase for select to authenticated
  using (exists (select 1 from plan.edicion e where e.id = edicion_id));
create policy administrar on plan.regla_clase for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id));

create policy ver on plan.planograma for select to authenticated
  using (exists (select 1 from plan.edicion e where e.id = edicion_id));
create policy administrar on plan.planograma for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id));

create policy ver on plan.discrepancia for select to authenticated
  using (exists (select 1 from plan.edicion e where e.id = edicion_id));
create policy administrar on plan.discrepancia for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.edicion e where e.id = edicion_id));

-- Detalle del planograma
create policy ver on plan.planograma_entrepano for select to authenticated
  using (exists (select 1 from plan.planograma p where p.id = planograma_id));
create policy administrar on plan.planograma_entrepano for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma p where p.id = planograma_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma p where p.id = planograma_id));

create policy ver on plan.planograma_columna for select to authenticated
  using (exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id));
create policy administrar on plan.planograma_columna for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id));

create policy ver on plan.planograma_item for select to authenticated
  using (exists (select 1 from plan.planograma_columna c where c.id = columna_id));
create policy administrar on plan.planograma_item for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_columna c where c.id = columna_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_columna c where c.id = columna_id));

create policy ver on plan.minimo_grupo for select to authenticated
  using (exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id));
create policy administrar on plan.minimo_grupo for all to authenticated
  using ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id))
  with check ((select app.rol()) = 'admin' and exists (select 1 from plan.planograma_entrepano e where e.id = entrepano_id));

-- Catálogos compartidos
create policy ver on plan.grupo for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on plan.grupo for all to authenticated
  using ((select app.rol()) = 'admin') with check ((select app.rol()) = 'admin');

create policy ver on plan.tipo_riel for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on plan.tipo_riel for all to authenticated
  using ((select app.rol()) = 'admin') with check ((select app.rol()) = 'admin');

create policy ver on plan.clase_visual for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on plan.clase_visual for all to authenticated
  using ((select app.rol()) = 'admin') with check ((select app.rol()) = 'admin');

create policy ver on plan.arte_riel for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on plan.arte_riel for all to authenticated
  using ((select app.rol()) in ('ciencia-datos', 'admin'))
  with check ((select app.rol()) in ('ciencia-datos', 'admin'));

-- captura -----------------------------------------------------------------
-- Los cambios de estado de una medición se harán con funciones RPC que
-- validan la transición; por ahora el cliente solo crea mediciones.

create policy ver on captura.medicion for select to authenticated
  using (app.puede_ver_pdv(pdv_id));
create policy crear on captura.medicion for insert to authenticated
  with check (app.puede_capturar_pdv(pdv_id));

create policy ver on captura.foto for select to authenticated
  using (exists (select 1 from captura.medicion m where m.id = medicion_id));
create policy subir on captura.foto for insert to authenticated
  with check (app.puede_capturar_medicion(medicion_id));

create policy ver on captura.foto_chequeo for select to authenticated
  using (exists (select 1 from captura.foto f where f.id = foto_id));

create policy ver on captura.foto_cobertura for select to authenticated
  using (exists (select 1 from captura.foto f where f.id = foto_id));
create policy marcar on captura.foto_cobertura for insert to authenticated
  with check (
    fuente = 'auditor'
    and exists (select 1 from captura.foto f where f.id = foto_id and app.puede_capturar_medicion(f.medicion_id))
  );
create policy desmarcar on captura.foto_cobertura for delete to authenticated
  using (
    fuente = 'auditor'
    and exists (select 1 from captura.foto f where f.id = foto_id and app.puede_capturar_medicion(f.medicion_id))
  );

create policy ver on captura.foto_derivado for select to authenticated
  using (exists (select 1 from captura.foto f where f.id = foto_id));

-- vision ------------------------------------------------------------------

create policy ver on vision.modelo for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on vision.modelo for all to authenticated
  using ((select app.rol()) in ('ciencia-datos', 'admin'))
  with check ((select app.rol()) in ('ciencia-datos', 'admin'));

create policy ver on vision.pipeline_version for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on vision.pipeline_version for all to authenticated
  using ((select app.rol()) in ('ciencia-datos', 'admin'))
  with check ((select app.rol()) in ('ciencia-datos', 'admin'));

create policy ver on vision.pipeline_modelo for select to authenticated
  using ((select app.rol()) <> 'ninguno');
create policy administrar on vision.pipeline_modelo for all to authenticated
  using ((select app.rol()) in ('ciencia-datos', 'admin'))
  with check ((select app.rol()) in ('ciencia-datos', 'admin'));

create policy ver on vision.analisis for select to authenticated
  using (exists (select 1 from captura.medicion m where m.id = medicion_id));

create policy ver on vision.entrepano_detectado for select to authenticated
  using (exists (select 1 from vision.analisis a where a.id = analisis_id));

create policy ver on vision.caja_detectada for select to authenticated
  using (
    exists (select 1 from vision.analisis a where a.id = analisis_id)
    and app.propuesta_visible(app.medicion_de_analisis(analisis_id))
  );

-- evaluacion --------------------------------------------------------------

create policy ver on evaluacion.evaluacion for select to authenticated
  using (
    exists (select 1 from vision.analisis a where a.id = analisis_id)
    and app.propuesta_visible(app.medicion_de_analisis(analisis_id))
  );
create policy ver on evaluacion.caja_evaluada for select to authenticated
  using (exists (select 1 from evaluacion.evaluacion e where e.id = evaluacion_id));
create policy ver on evaluacion.resultado_grupo for select to authenticated
  using (exists (select 1 from evaluacion.evaluacion e where e.id = evaluacion_id));
create policy ver on evaluacion.diff for select to authenticated
  using (exists (select 1 from evaluacion.evaluacion e where e.id = evaluacion_id));
create policy ver on evaluacion.marca for select to authenticated
  using (exists (select 1 from evaluacion.evaluacion e where e.id = evaluacion_id));

-- revision ----------------------------------------------------------------

create policy ver on revision.revision for select to authenticated
  using (
    (select app.rol()) in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
    and exists (select 1 from captura.medicion m where m.id = medicion_id)
  );
create policy abrir on revision.revision for insert to authenticated
  with check (
    (select app.rol()) = 'supervisor'
    and auditor_id = (select auth.uid())
    and cerrada is null
    and exists (select 1 from captura.medicion m where m.id = medicion_id)
    -- Si la medición salió sorteada, la revisión tiene que ser ciega.
    and (modo = 'ciega' or not app.en_muestra_ciega(medicion_id))
  );
create policy cerrar on revision.revision for update to authenticated
  using (auditor_id = (select auth.uid()) and cerrada is null)
  with check (auditor_id = (select auth.uid()));

create policy ver on revision.conteo_grupo for select to authenticated
  using (exists (select 1 from revision.revision r where r.id = revision_id));
create policy registrar on revision.conteo_grupo for all to authenticated
  using (exists (
    select 1 from revision.revision r
    where r.id = revision_id and r.auditor_id = (select auth.uid()) and r.cerrada is null
  ))
  with check (exists (
    select 1 from revision.revision r
    where r.id = revision_id and r.auditor_id = (select auth.uid()) and r.cerrada is null
  ));

create policy ver on revision.correccion for select to authenticated
  using (exists (select 1 from revision.revision r where r.id = revision_id));
create policy registrar on revision.correccion for all to authenticated
  using (exists (
    select 1 from revision.revision r
    where r.id = revision_id and r.auditor_id = (select auth.uid()) and r.cerrada is null
  ))
  with check (exists (
    select 1 from revision.revision r
    where r.id = revision_id and r.auditor_id = (select auth.uid()) and r.cerrada is null
  ));

create policy ver on revision.alerta for select to authenticated
  using (
    (select app.rol()) in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
    and exists (select 1 from captura.medicion m where m.id = medicion_id)
    and app.propuesta_visible(medicion_id)
  );
create policy resolver on revision.alerta for update to authenticated
  using (
    (select app.rol()) = 'supervisor'
    and exists (select 1 from captura.medicion m where m.id = medicion_id)
    and app.propuesta_visible(medicion_id)
  )
  with check (resuelta_por is null or resuelta_por = (select auth.uid()));

create policy ver on revision.dictamen for select to authenticated
  using (exists (select 1 from captura.medicion m where m.id = medicion_id));
create policy crear on revision.dictamen for insert to authenticated
  with check (
    (select app.rol()) = 'supervisor'
    and app.revision_propia(revision_id, medicion_id)
    and (firmado_por is null or firmado_por = (select auth.uid()))
  );
create policy firmar on revision.dictamen for update to authenticated
  using ((select app.rol()) = 'supervisor' and app.revision_propia(revision_id, medicion_id))
  with check (firmado_por is null or firmado_por = (select auth.uid()));

create policy ver on revision.muestra_ciega for select to authenticated
  using (
    (select app.rol()) in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
    and exists (select 1 from captura.medicion m where m.id = medicion_id)
  );

-- historico ---------------------------------------------------------------

create policy ver on historico.importacion for select to authenticated
  using (
    (select app.rol()) in ('supervisor', 'analista-haleon', 'ciencia-datos', 'admin')
    and programa_id = (select app.programa())
  );
create policy importar on historico.importacion for insert to authenticated
  with check (
    (select app.rol()) in ('supervisor', 'admin')
    and programa_id = (select app.programa())
    and importado_por = (select auth.uid())
  );

create policy ver on historico.auditoria_manual for select to authenticated
  using (exists (select 1 from historico.importacion i where i.id = importacion_id));
create policy importar on historico.auditoria_manual for insert to authenticated
  with check (
    (select app.rol()) in ('supervisor', 'admin')
    and exists (select 1 from historico.importacion i where i.id = importacion_id)
    and app.puede_ver_pdv(pdv_id)
  );

-- auditoria ---------------------------------------------------------------

create policy ver on auditoria.cambio for select to authenticated
  using ((select app.rol()) = 'admin');

-- ---------------------------------------------------------------------
-- Permisos. Los esquemas no se exponen por la API de datos: estos permisos
-- sirven a las vistas y funciones del esquema api (fase D1). RLS decide
-- qué filas ve cada usuario; anon no recibe nada.
-- ---------------------------------------------------------------------

grant usage on schema app, core, plan, captura, vision, evaluacion, revision, historico, auditoria
  to authenticated, service_role;

grant select, insert, update, delete on all tables in schema core, plan, captura, vision, evaluacion, revision, historico
  to authenticated;
grant select on auditoria.cambio to authenticated;

grant all on all tables in schema core, plan, captura, vision, evaluacion, revision, historico, auditoria
  to service_role;
grant usage, select on all sequences in schema evaluacion, auditoria to service_role;

revoke execute on all functions in schema app, core, plan, captura, vision, evaluacion, revision, historico, auditoria
  from public;
grant execute on function
  app.rol(),
  app.programa(),
  app.puede_ver_pdv(uuid),
  app.puede_capturar_pdv(uuid),
  app.puede_capturar_medicion(uuid),
  app.medicion_de_analisis(uuid),
  app.en_muestra_ciega(uuid),
  app.propuesta_visible(uuid),
  app.revision_propia(uuid, uuid),
  app.a_uuid(text),
  plan.planograma_para(uuid, plan.categoria, plan.region, plan.variante_cubo, plan.mueble)
  to authenticated;
grant execute on all functions in schema app, core, plan, captura, vision, evaluacion, revision, historico, auditoria
  to service_role;

-- ---------------------------------------------------------------------
-- Hook de token: copia el rol y el programa a app_metadata del JWT para
-- que la interfaz y el proxy decidan sin consultar la base. La seguridad
-- no depende de este claim: las políticas leen core.usuario.
-- Se registra en Auth como pg-functions://postgres/app/custom_access_token_hook
-- ---------------------------------------------------------------------

create function app.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_rol text;
  v_programa uuid;
  v_meta jsonb := coalesce(event -> 'claims' -> 'app_metadata', '{}'::jsonb) - 'rol' - 'programa_id';
begin
  select u.rol::text, u.programa_id into v_rol, v_programa
  from core.usuario u
  where u.id = (event ->> 'user_id')::uuid and u.activo;

  if v_rol is not null then
    v_meta := v_meta || jsonb_build_object('rol', v_rol, 'programa_id', v_programa);
  end if;
  return jsonb_set(event, '{claims,app_metadata}', v_meta);
end $$;

revoke execute on function app.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant usage on schema app, core to supabase_auth_admin;
grant execute on function app.custom_access_token_hook(jsonb) to supabase_auth_admin;
grant select on core.usuario to supabase_auth_admin;
create policy hook_token on core.usuario for select to supabase_auth_admin using (true);
