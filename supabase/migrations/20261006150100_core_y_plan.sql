-- =====================================================================
-- core: maestros · plan: reglas del programa como datos
-- =====================================================================

create table core.programa (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null unique,
  cliente    text not null,
  creado_en  timestamptz not null default now()
);
comment on table core.programa is 'Clave de aislamiento: cada usuario y cada PDV pertenecen a un programa.';

create table core.usuario (
  id           uuid primary key references auth.users (id) on delete cascade,
  programa_id  uuid not null references core.programa (id),
  nombre       text not null,
  rol          core.rol not null,
  activo       boolean not null default true,
  creado_en    timestamptz not null default now()
);
comment on table core.usuario is 'Perfil y rol de cada cuenta. Las políticas RLS leen el rol de aquí, así que una baja es inmediata.';

create table core.pdv (
  id           uuid primary key default gen_random_uuid(),
  programa_id  uuid not null references core.programa (id),
  codigo       text not null check (codigo ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  nombre       text not null,
  ciudad       text not null,
  barrio       text,
  latitud      numeric(9, 6) check (latitud between -90 and 90),
  longitud     numeric(9, 6) check (longitud between -180 and 180),
  estado       core.estado_pdv not null default 'activo',
  creado_en    timestamptz not null default now(),
  unique (programa_id, codigo)
);
comment on column core.pdv.codigo is 'Mismo código del registro de auditoría manual.';
comment on column core.pdv.latitud is 'Ubicación de la droguería: permite validar el GPS de las fotos.';

create table core.pdv_ficha (
  id              uuid primary key default gen_random_uuid(),
  pdv_id          uuid not null references core.pdv (id),
  vigente_desde   date not null,
  vigente_hasta   date,
  categoria       plan.categoria not null,
  region          plan.region not null,
  variante_cubo   plan.variante_cubo not null,
  mueble          plan.mueble not null,
  registrado_por  uuid references core.usuario (id),
  registrado_en   timestamptz not null default now(),
  check (vigente_hasta is null or vigente_hasta > vigente_desde),
  -- Un PDV no puede tener dos fichas vigentes el mismo día.
  constraint pdv_ficha_sin_solapes exclude using gist (
    pdv_id with =,
    daterange(vigente_desde, coalesce(vigente_hasta, 'infinity'::date), '[)') with &&
  )
);
comment on table core.pdv_ficha is 'Ficha mensual del PDV. Cada medición congela la ficha vigente al crearse.';
comment on column core.pdv_ficha.vigente_hasta is 'Exclusiva. Nula = vigente.';
comment on column core.pdv_ficha.registrado_por is 'Nulo en cargas iniciales hechas por el sistema.';

create table core.asignacion (
  id          uuid primary key default gen_random_uuid(),
  auditor_id  uuid not null references core.usuario (id),
  pdv_id      uuid not null references core.pdv (id),
  vigencia    daterange not null check (not isempty(vigencia) and not lower_inf(vigencia)),
  constraint asignacion_sin_solapes exclude using gist (
    auditor_id with =, pdv_id with =, vigencia with &&
  )
);
comment on table core.asignacion is 'Qué PDV ve y fotografía cada auditor de campo, y desde cuándo.';

-- ---------------------------------------------------------------------
-- plan
-- ---------------------------------------------------------------------

create table plan.edicion (
  id                    uuid primary key default gen_random_uuid(),
  programa_id           uuid not null references core.programa (id),
  nombre                text not null,
  vigente_desde         date not null,
  vigente_hasta         date,
  referencia_documento  text,
  creado_en             timestamptz not null default now(),
  unique (programa_id, nombre),
  check (vigente_hasta is null or vigente_hasta > vigente_desde),
  constraint edicion_sin_solapes exclude using gist (
    programa_id with =,
    daterange(vigente_desde, coalesce(vigente_hasta, 'infinity'::date), '[)') with &&
  )
);
comment on table plan.edicion is 'Edición del plan. Una edición con mediciones no se modifica: se crea otra.';
comment on column plan.edicion.referencia_documento is 'Dónde está el documento fuente. El archivo no se guarda: es material interno con prohibición de reproducción.';

create table plan.categoria_edicion (
  edicion_id            uuid not null references plan.edicion (id),
  categoria             plan.categoria not null,
  nombre                text not null,
  entrepanos            smallint not null check (entrepanos > 0),
  pago_mensual          integer check (pago_mensual >= 0),
  transferencia_minima  integer check (transferencia_minima >= 0),
  primary key (edicion_id, categoria)
);
comment on table plan.categoria_edicion is 'Entrepaños, pago mensual y transferencia mínima de cada categoría, por edición (COP).';

create table plan.grupo (
  codigo  text primary key check (codigo ~ '^[a-z0-9-]+$'),
  nombre  text not null,
  color   text check (color ~ '^#[0-9A-Fa-f]{6}$')
);
comment on table plan.grupo is 'Grupos de medición (Dolex Verdes, Total Niños…). Son disjuntos entre sí.';

create table plan.tipo_riel (
  codigo          text primary key check (codigo ~ '^[a-z0-9-]+$'),
  nombre          text not null,
  tipo_entrepano  text not null
);
comment on table plan.tipo_riel is 'Riel promocional: marca el tipo de entrepaño asignado a Haleon.';

create table plan.clase_visual (
  codigo        text primary key check (codigo ~ '^[A-Z0-9_]+$'),
  nombre        text not null,
  corto         text not null,
  marca         text not null,
  grupo_codigo  text references plan.grupo (codigo),
  tipo          plan.tipo_clase not null,
  color         text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  tinta         text check (tinta ~ '^#[0-9A-Fa-f]{6}$'),
  ancho         numeric(4, 2) check (ancho > 0),
  alto          numeric(4, 2) check (alto > 0),
  -- Productos, cubos y exhibidores pertenecen a un grupo; el conjunto abierto no.
  check ((tipo in ('producto', 'cubo', 'exhibidor')) = (grupo_codigo is not null))
);
comment on table plan.clase_visual is 'Lo que el sistema distingue visualmente: SKU sin presentación, estructurales y conjunto abierto.';
comment on column plan.clase_visual.color is 'Color aproximado del empaque, solo para la vista esquemática.';

create table plan.regla_clase (
  edicion_id     uuid not null references plan.edicion (id),
  clase_codigo   text not null references plan.clase_visual (codigo),
  regla_apilado  plan.regla_apilado not null,
  puede_parado   boolean not null default false,
  pendiente      text,
  primary key (edicion_id, clase_codigo)
);
comment on column plan.regla_clase.pendiente is 'Regla pendiente de confirmar con Haleon que afecta a la clase (p. ej. D4, D6).';

create table plan.planograma (
  id             uuid primary key default gen_random_uuid(),
  edicion_id     uuid not null references plan.edicion (id),
  categoria      plan.categoria not null,
  region         plan.region_planograma not null,
  variante_cubo  plan.variante_cubo not null,
  mueble         plan.mueble not null,
  unique (edicion_id, categoria, region, variante_cubo, mueble)
);

create table plan.planograma_entrepano (
  id             uuid primary key default gen_random_uuid(),
  planograma_id  uuid not null references plan.planograma (id),
  prioridad      smallint not null check (prioridad > 0),
  tipo_riel      text not null references plan.tipo_riel (codigo),
  unique (planograma_id, prioridad)
);

create table plan.planograma_columna (
  id            uuid primary key default gen_random_uuid(),
  entrepano_id  uuid not null references plan.planograma_entrepano (id),
  posicion      smallint not null check (posicion > 0),
  unique (entrepano_id, posicion)
);
comment on column plan.planograma_columna.posicion is 'De izquierda a derecha, desde 1.';

create table plan.planograma_item (
  columna_id    uuid not null references plan.planograma_columna (id),
  nivel         smallint not null check (nivel >= 0),
  clase_codigo  text not null references plan.clase_visual (codigo),
  parado        boolean not null default false,
  primary key (columna_id, nivel)
);
comment on column plan.planograma_item.nivel is '0 = a ras de anaquel; 1 = apilado encima…';

create table plan.minimo_grupo (
  entrepano_id  uuid not null references plan.planograma_entrepano (id),
  grupo_codigo  text not null references plan.grupo (codigo),
  minimo        smallint not null check (minimo > 0),
  primary key (entrepano_id, grupo_codigo)
);

create table plan.discrepancia (
  id            uuid primary key default gen_random_uuid(),
  edicion_id    uuid not null references plan.edicion (id),
  codigo        text not null check (codigo ~ '^D[0-9]+$'),
  texto         text not null,
  supuesto      text not null,
  estado        plan.estado_discrepancia not null default 'abierta',
  respuesta     text,
  resuelta_por  uuid references core.usuario (id),
  resuelta_en   timestamptz,
  unique (edicion_id, codigo),
  check ((estado = 'abierta') = (resuelta_en is null))
);
comment on table plan.discrepancia is 'Contradicciones del documento, el supuesto que usa el motor y la respuesta de Haleon.';

create table plan.arte_riel (
  id             uuid primary key default gen_random_uuid(),
  tipo_riel      text not null references plan.tipo_riel (codigo),
  campana        text not null,
  ruta_imagen    text not null,
  vigente_desde  date not null,
  vigente_hasta  date,
  check (vigente_hasta is null or vigente_hasta > vigente_desde)
);
comment on table plan.arte_riel is 'Artes del riel por campaña: plantillas para reconocer el entrepaño.';

-- Planograma aplicable a una ficha. Plata y Bronce no distinguen región
-- (región "total") y Bronce no tiene variante con cubo: se prefiere la
-- coincidencia exacta y, si no existe, la general. Equivale a
-- planogramaPara() de web/src/domain/planogramas.ts.
create function plan.planograma_para(
  p_edicion uuid,
  p_categoria plan.categoria,
  p_region plan.region,
  p_cubo plan.variante_cubo,
  p_mueble plan.mueble
) returns uuid
language sql stable set search_path = '' as $$
  select p.id
  from plan.planograma p
  where p.edicion_id = p_edicion
    and p.categoria = p_categoria
    and p.mueble = p_mueble
    and (p.region::text = p_region::text or p.region = 'total')
    and (p.variante_cubo = p_cubo or p.variante_cubo = 'sin-cubo')
  order by (p.region::text = p_region::text) desc, (p.variante_cubo = p_cubo) desc
  limit 1
$$;

-- Una edición que ya tiene mediciones no se modifica (§5.6 del diseño).
create function plan.proteger_edicion() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_ediciones uuid[];
  v_fila jsonb;
begin
  foreach v_fila in array array_remove(array[
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  ], null) loop
    v_ediciones := v_ediciones || case tg_table_name
      when 'planograma_entrepano' then
        (select p.edicion_id from plan.planograma p where p.id = (v_fila ->> 'planograma_id')::uuid)
      when 'planograma_columna' then
        (select p.edicion_id from plan.planograma_entrepano e
           join plan.planograma p on p.id = e.planograma_id
          where e.id = (v_fila ->> 'entrepano_id')::uuid)
      when 'minimo_grupo' then
        (select p.edicion_id from plan.planograma_entrepano e
           join plan.planograma p on p.id = e.planograma_id
          where e.id = (v_fila ->> 'entrepano_id')::uuid)
      when 'planograma_item' then
        (select p.edicion_id from plan.planograma_columna c
           join plan.planograma_entrepano e on e.id = c.entrepano_id
           join plan.planograma p on p.id = e.planograma_id
          where c.id = (v_fila ->> 'columna_id')::uuid)
      else (v_fila ->> 'edicion_id')::uuid
    end;
  end loop;

  if exists (select 1 from captura.medicion m where m.edicion_id = any (v_ediciones)) then
    raise exception 'La edición ya tiene mediciones: crea una edición nueva en vez de modificarla'
      using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger proteger_edicion before insert or update or delete on plan.categoria_edicion
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.regla_clase
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.planograma
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.planograma_entrepano
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.planograma_columna
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.planograma_item
  for each row execute function plan.proteger_edicion();
create trigger proteger_edicion before insert or update or delete on plan.minimo_grupo
  for each row execute function plan.proteger_edicion();

-- Índices de claves foráneas que no quedan cubiertas por una restricción única
create index on core.usuario (programa_id);
create index on core.pdv_ficha (pdv_id);
create index on core.asignacion (pdv_id);
create index on plan.clase_visual (grupo_codigo);
create index on plan.minimo_grupo (grupo_codigo);
create index on plan.planograma_item (clase_codigo);
