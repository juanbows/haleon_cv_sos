-- =====================================================================
-- captura: mediciones mensuales y fotos
-- =====================================================================

create type captura.estado_medicion as enum (
  'borrador', 'fotos-cargadas', 'en-analisis', 'propuesta-lista', 'en-revision', 'cerrada', 'anulada'
);
create type captura.origen_foto as enum ('app', 'whatsapp-documento', 'carga-manual');
create type captura.estado_validacion as enum ('pendiente', 'valida', 'advertencia', 'rechazada');
create type captura.tipo_chequeo as enum (
  'resolucion', 'original', 'fecha', 'gps', 'duplicado', 'riel', 'angulo', 'desenfoque'
);
create type captura.estado_chequeo as enum ('ok', 'advertencia', 'falla', 'pendiente');
create type captura.fuente_cobertura as enum ('auditor', 'modelo');
create type captura.tipo_derivado as enum ('miniatura', 'rectificada', 'recorte');

create table captura.medicion (
  id                uuid primary key default gen_random_uuid(),
  pdv_id            uuid not null references core.pdv (id),
  periodo           date not null check (extract(day from periodo) = 1),
  ficha_id          uuid not null references core.pdv_ficha (id),
  edicion_id        uuid not null references plan.edicion (id),
  planograma_id     uuid references plan.planograma (id),
  estado            captura.estado_medicion not null default 'borrador',
  motivo_anulacion  text,
  creada_por        uuid references core.usuario (id),
  creada_en         timestamptz not null default now(),
  actualizada_en    timestamptz not null default now(),
  check ((estado = 'anulada') = (motivo_anulacion is not null))
);
comment on table captura.medicion is 'Medición mensual de un PDV. Ficha, edición y planograma se congelan al crearla.';
comment on column captura.medicion.periodo is 'Primer día del mes medido.';
comment on column captura.medicion.planograma_id is 'Nulo si la edición no tiene planograma para la ficha (p. ej. mueble multimarca).';

create unique index medicion_una_activa on captura.medicion (pdv_id, periodo) where estado <> 'anulada';
create index on captura.medicion (ficha_id);
create index on captura.medicion (edicion_id);
create index on captura.medicion (planograma_id);

-- Al crear la medición, la base resuelve y congela la ficha vigente, la
-- edición vigente y el planograma. Lo que mande el cliente se ignora.
create function captura.congelar_medicion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ficha core.pdv_ficha;
  v_edicion uuid;
begin
  new.periodo := date_trunc('month', new.periodo)::date;

  select f.* into v_ficha
  from core.pdv_ficha f
  where f.pdv_id = new.pdv_id
    and new.periodo <@ daterange(f.vigente_desde, coalesce(f.vigente_hasta, 'infinity'::date), '[)');
  if not found then
    raise exception 'El PDV no tiene una ficha vigente para %', to_char(new.periodo, 'YYYY-MM')
      using errcode = 'P0001';
  end if;

  select e.id into v_edicion
  from plan.edicion e
  join core.pdv p on p.programa_id = e.programa_id
  where p.id = new.pdv_id
    and new.periodo <@ daterange(e.vigente_desde, coalesce(e.vigente_hasta, 'infinity'::date), '[)');
  if v_edicion is null then
    raise exception 'No hay una edición del plan vigente para %', to_char(new.periodo, 'YYYY-MM')
      using errcode = 'P0001';
  end if;

  new.ficha_id := v_ficha.id;
  new.edicion_id := v_edicion;
  new.planograma_id := plan.planograma_para(
    v_edicion, v_ficha.categoria, v_ficha.region, v_ficha.variante_cubo, v_ficha.mueble
  );
  new.estado := 'borrador';
  new.motivo_anulacion := null;
  new.creada_por := coalesce((select auth.uid()), new.creada_por);
  new.creada_en := now();
  new.actualizada_en := now();
  return new;
end $$;

create trigger congelar_medicion before insert on captura.medicion
  for each row execute function captura.congelar_medicion();

create function captura.transicion_valida(
  p_desde captura.estado_medicion, p_hacia captura.estado_medicion
) returns boolean
language sql immutable set search_path = '' as $$
  select (p_desde::text, p_hacia::text) in (
    ('borrador', 'fotos-cargadas'),
    ('fotos-cargadas', 'borrador'),
    ('fotos-cargadas', 'en-analisis'),
    ('en-analisis', 'fotos-cargadas'),     -- el análisis falló y se reintenta
    ('en-analisis', 'propuesta-lista'),
    ('propuesta-lista', 'en-analisis'),    -- reprocesar con otro pipeline
    ('propuesta-lista', 'en-revision'),
    ('en-revision', 'cerrada'),
    ('cerrada', 'en-revision')             -- reabrir: el dictamen nuevo será otra versión
  )
  or (p_hacia = 'anulada' and p_desde not in ('anulada', 'cerrada'))
$$;

create function captura.proteger_medicion() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id, new.pdv_id, new.periodo, new.ficha_id, new.edicion_id, new.planograma_id, new.creada_por, new.creada_en)
     is distinct from
     (old.id, old.pdv_id, old.periodo, old.ficha_id, old.edicion_id, old.planograma_id, old.creada_por, old.creada_en) then
    raise exception 'Los datos congelados de la medición no se pueden cambiar' using errcode = 'P0001';
  end if;
  if new.estado <> old.estado and not captura.transicion_valida(old.estado, new.estado) then
    raise exception 'Transición de estado no permitida: % → %', old.estado, new.estado using errcode = 'P0001';
  end if;
  new.actualizada_en := now();
  return new;
end $$;

create trigger proteger_medicion before update on captura.medicion
  for each row execute function captura.proteger_medicion();

-- Una ficha usada por alguna medición queda congelada: solo se puede cerrar
-- su vigencia. Un cambio de categoría se registra como ficha nueva.
create function core.proteger_ficha() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from captura.medicion m where m.ficha_id = old.id) then
    if tg_op = 'DELETE'
       or (new.pdv_id, new.vigente_desde, new.categoria, new.region, new.variante_cubo, new.mueble)
          is distinct from
          (old.pdv_id, old.vigente_desde, old.categoria, old.region, old.variante_cubo, old.mueble) then
      raise exception 'La ficha ya se usó en mediciones: cierra su vigencia y registra una ficha nueva'
        using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger proteger_ficha before update or delete on core.pdv_ficha
  for each row execute function core.proteger_ficha();

-- ---------------------------------------------------------------------
-- Fotos
-- ---------------------------------------------------------------------

create table captura.foto (
  id                 uuid primary key default gen_random_uuid(),
  medicion_id        uuid not null references captura.medicion (id),
  ruta               text not null unique,
  sha256             text not null unique check (sha256 ~ '^[0-9a-f]{64}$'),
  phash              text check (phash ~ '^[0-9a-f]{16}$'),
  ancho              integer check (ancho > 0),
  alto               integer check (alto > 0),
  bytes              bigint check (bytes > 0),
  exif               jsonb,
  tomada_en          timestamptz,
  latitud            numeric(9, 6) check (latitud between -90 and 90),
  longitud           numeric(9, 6) check (longitud between -180 and 180),
  dispositivo        text,
  origen             captura.origen_foto not null,
  estado_validacion  captura.estado_validacion not null default 'pendiente',
  subida_por         uuid references core.usuario (id),
  subida_en          timestamptz not null default now()
);
comment on table captura.foto is 'Foto original: evidencia inmutable. El sha256 único impide subir la misma foto dos veces.';
comment on column captura.foto.ruta is 'Ruta dentro del bucket fotos-originales: {pdv_id}/{AAAA-MM}/{archivo}.';
comment on column captura.foto.phash is 'Hash perceptual: detecta la misma foto recomprimida o reutilizada de otro mes.';

create index on captura.foto (medicion_id);
create index on captura.foto (phash);

-- La ruta debe caer en la carpeta del PDV y del mes de su medición: así las
-- políticas de Storage y las de la tabla protegen lo mismo.
create function captura.preparar_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_prefijo text;
begin
  select m.pdv_id::text || '/' || to_char(m.periodo, 'YYYY-MM') || '/' into v_prefijo
  from captura.medicion m where m.id = new.medicion_id;
  if v_prefijo is null or left(new.ruta, length(v_prefijo)) <> v_prefijo
     or position('/' in substr(new.ruta, length(v_prefijo) + 1)) > 0 then
    raise exception 'La ruta de la foto debe ser %<archivo>', coalesce(v_prefijo, '{pdv_id}/{AAAA-MM}/')
      using errcode = 'P0001';
  end if;
  new.subida_por := coalesce((select auth.uid()), new.subida_por);
  new.subida_en := now();
  new.estado_validacion := 'pendiente';
  return new;
end $$;

create trigger preparar_foto before insert on captura.foto
  for each row execute function captura.preparar_foto();

-- Lo que identifica la evidencia no cambia nunca; solo la validación
-- completa los campos que calcula el servidor.
create function captura.proteger_foto() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las fotos originales no se borran: son evidencia' using errcode = 'P0001';
  end if;
  if (new.id, new.medicion_id, new.ruta, new.sha256, new.origen, new.subida_por, new.subida_en)
     is distinct from
     (old.id, old.medicion_id, old.ruta, old.sha256, old.origen, old.subida_por, old.subida_en) then
    raise exception 'La identidad de una foto original no se puede cambiar' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger proteger_foto before update or delete on captura.foto
  for each row execute function captura.proteger_foto();

create table captura.foto_chequeo (
  id                 uuid primary key default gen_random_uuid(),
  foto_id            uuid not null references captura.foto (id),
  chequeo            captura.tipo_chequeo not null,
  estado             captura.estado_chequeo not null,
  detalle            text,
  version_validador  text not null,
  creado_en          timestamptz not null default now(),
  unique (foto_id, chequeo, version_validador)
);
comment on table captura.foto_chequeo is 'Resultado de cada regla del protocolo de captura, por versión del validador.';

create table captura.foto_cobertura (
  foto_id              uuid not null references captura.foto (id),
  entrepano_prioridad  smallint not null check (entrepano_prioridad > 0),
  fuente               captura.fuente_cobertura not null,
  primary key (foto_id, entrepano_prioridad, fuente)
);
comment on table captura.foto_cobertura is 'Qué entrepaños cubre cada foto: base del agregador y de la deduplicación entre fotos.';

create table captura.foto_derivado (
  id           uuid primary key default gen_random_uuid(),
  foto_id      uuid not null references captura.foto (id),
  tipo         captura.tipo_derivado not null,
  ruta         text not null unique,
  parametros   jsonb not null default '{}',
  analisis_id  uuid,
  creado_en    timestamptz not null default now()
);
comment on table captura.foto_derivado is 'Miniaturas, rectificaciones y recortes. Se pueden regenerar y borrar.';
create index on captura.foto_derivado (foto_id);
