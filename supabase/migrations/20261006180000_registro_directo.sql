-- =====================================================================
-- Registro directo (decisión del 2026-10-06): quien crea una cuenta queda
-- habilitada de inmediato, con acceso a todas las droguerías del programa.
-- Solo tendrán el enlace cargos administrativos que revisan la información.
--
-- Rol por defecto: supervisor. Ve todas las droguerías, mediciones, alertas,
-- revisiones e histórico de su programa, pero no puede cambiar reglas,
-- usuarios ni ver el registro de cambios (eso queda para admin).
-- Para volver a la revisión previa basta con quitar este disparador.
-- =====================================================================

create function core.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into core.usuario (id, programa_id, nombre, rol)
  select
    new.id,
    p.id,
    -- "maria.perez@…" → "Maria Perez"; se puede corregir después
    coalesce(nullif(initcap(regexp_replace(split_part(new.email, '@', 1), '[._-]+', ' ', 'g')), ''), 'Usuario'),
    'supervisor'
  from core.programa p
  where p.nombre = 'Plan Victoria'
  on conflict (id) do nothing;
  return new;
end $$;

revoke execute on function core.crear_perfil() from public, anon, authenticated;

create trigger crear_perfil after insert on auth.users
  for each row execute function core.crear_perfil();

-- Cuentas creadas antes de este cambio
insert into core.usuario (id, programa_id, nombre, rol)
select
  u.id,
  p.id,
  coalesce(nullif(initcap(regexp_replace(split_part(u.email, '@', 1), '[._-]+', ' ', 'g')), ''), 'Usuario'),
  'supervisor'
from auth.users u
cross join core.programa p
where p.nombre = 'Plan Victoria'
  and not exists (select 1 from core.usuario cu where cu.id = u.id);
