-- =====================================================================
-- Las políticas de escritura "for all" también aplicaban a SELECT, así que
-- cada lectura evaluaba dos políticas (aviso multiple_permissive_policies
-- del asesor de Supabase). Se separan en insert, update y delete con las
-- mismas condiciones; la lectura queda con una sola política por tabla.
-- Regla para migraciones futuras: una política por comando, nunca "for all".
-- =====================================================================

do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname, roles, qual, with_check
    from pg_policies
    where cmd = 'ALL'
      and schemaname in ('core', 'plan', 'captura', 'vision', 'evaluacion', 'revision', 'historico', 'auditoria')
  loop
    if p.roles <> '{authenticated}' or p.qual is null or p.with_check is null then
      raise exception 'Política inesperada: %.%.%', p.schemaname, p.tablename, p.policyname;
    end if;

    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    execute format('create policy %I on %I.%I for insert to authenticated with check (%s)',
      p.policyname || '_crear', p.schemaname, p.tablename, p.with_check);
    execute format('create policy %I on %I.%I for update to authenticated using (%s) with check (%s)',
      p.policyname || '_editar', p.schemaname, p.tablename, p.qual, p.with_check);
    execute format('create policy %I on %I.%I for delete to authenticated using (%s)',
      p.policyname || '_borrar', p.schemaname, p.tablename, p.qual);
  end loop;
end $$;
