-- =====================================================================
-- auditoria: registro de cambios sobre tablas sensibles
-- =====================================================================

create table auditoria.cambio (
  id         bigint generated always as identity primary key,
  tabla      text not null,
  registro   text,
  operacion  text not null check (operacion in ('INSERT', 'UPDATE', 'DELETE')),
  antes      jsonb,
  despues    jsonb,
  actor      uuid,
  rol_bd     text not null default current_user,
  momento    timestamptz not null default now()
);
comment on table auditoria.cambio is 'Quién cambió qué y cuándo. Solo se agrega: nadie lo edita desde la app.';
comment on column auditoria.cambio.actor is 'auth.uid() de quien hizo el cambio; nulo si fue el sistema.';
create index on auditoria.cambio (tabla, registro);
create index on auditoria.cambio (momento);

create function auditoria.registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into auditoria.cambio (tabla, registro, operacion, antes, despues, actor)
  values (
    tg_table_schema || '.' || tg_table_name,
    coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
    tg_op,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end,
    (select auth.uid())
  );
  return null;
end $$;

create trigger auditar after insert or update or delete on core.usuario
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on core.pdv
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on core.pdv_ficha
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on core.asignacion
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on plan.edicion
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on plan.regla_clase
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on plan.discrepancia
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on captura.medicion
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on revision.alerta
  for each row execute function auditoria.registrar();
create trigger auditar after insert or update or delete on revision.dictamen
  for each row execute function auditoria.registrar();
