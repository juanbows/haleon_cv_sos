-- =====================================================================
-- El hook de token también copia el nombre de la persona a app_metadata,
-- para que la interfaz la muestre sin consultar la base. Como el rol, es
-- solo para la interfaz: las políticas siguen leyendo core.usuario.
-- create or replace conserva los permisos de la función.
-- =====================================================================

create or replace function app.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_rol text;
  v_programa uuid;
  v_nombre text;
  v_meta jsonb := coalesce(event -> 'claims' -> 'app_metadata', '{}'::jsonb) - 'rol' - 'programa_id' - 'nombre';
begin
  select u.rol::text, u.programa_id, u.nombre into v_rol, v_programa, v_nombre
  from core.usuario u
  where u.id = (event ->> 'user_id')::uuid and u.activo;

  if v_rol is not null then
    v_meta := v_meta || jsonb_build_object('rol', v_rol, 'programa_id', v_programa, 'nombre', v_nombre);
  end if;
  return jsonb_set(event, '{claims,app_metadata}', v_meta);
end $$;
