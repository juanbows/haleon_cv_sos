-- =====================================================================
-- revision: decisiones humanas · historico: auditorías manuales
-- La propuesta del sistema (evaluacion) y la decisión humana (revision)
-- viven en tablas distintas para medir concordancia y sesgo.
-- =====================================================================

create type revision.modo as enum ('asistida', 'ciega');
create type revision.campo_correccion as enum ('clase', 'existe', 'nivel', 'fondo', 'parado', 'cuenta');
create type revision.tipo_alerta as enum ('intruso', 'no-identificable');
create type revision.estado_alerta as enum ('pendiente', 'confirmada', 'es-haleon', 'saltada');

create table revision.revision (
  id             uuid primary key default gen_random_uuid(),
  medicion_id    uuid not null references captura.medicion (id),
  evaluacion_id  uuid references evaluacion.evaluacion (id),
  auditor_id     uuid not null references core.usuario (id),
  modo           revision.modo not null,
  iniciada       timestamptz not null default now(),
  cerrada        timestamptz,
  check (cerrada is null or cerrada >= iniciada)
);
comment on column revision.revision.modo is 'Ciega: el auditor cuenta sin ver la propuesta del sistema.';
create index on revision.revision (medicion_id);
create index on revision.revision (evaluacion_id);
create index on revision.revision (auditor_id);

create table revision.conteo_grupo (
  revision_id          uuid not null references revision.revision (id),
  entrepano_prioridad  smallint not null check (entrepano_prioridad > 0),
  grupo_codigo         text not null references plan.grupo (codigo),
  caras                smallint not null check (caras >= 0),
  cumple               boolean not null,
  acepto_propuesta     boolean,
  comentario           text,
  primary key (revision_id, entrepano_prioridad, grupo_codigo)
);
comment on table revision.conteo_grupo is 'El conteo del humano, independiente del sistema.';
comment on column revision.conteo_grupo.acepto_propuesta is 'Nulo en revisión ciega. Verdadero = aceptó sin cambios: no cuenta como etiqueta independiente.';

create table revision.correccion (
  id              uuid primary key default gen_random_uuid(),
  revision_id     uuid not null references revision.revision (id),
  caja_id         uuid references vision.caja_detectada (id),
  campo           revision.campo_correccion not null,
  valor_anterior  jsonb,
  valor_nuevo     jsonb,
  motivo          text,
  comentario      text,
  creada_en       timestamptz not null default now()
);
comment on table revision.correccion is 'Insumo directo del reentrenamiento.';
create index on revision.correccion (revision_id);
create index on revision.correccion (caja_id);

create table revision.alerta (
  id            uuid primary key default gen_random_uuid(),
  medicion_id   uuid not null references captura.medicion (id),
  caja_id       uuid not null unique references vision.caja_detectada (id),
  tipo          revision.tipo_alerta not null,
  estado        revision.estado_alerta not null default 'pendiente',
  motivo        text,
  resuelta_por  uuid references core.usuario (id),
  resuelta_en   timestamptz,
  creada_en     timestamptz not null default now(),
  check ((estado in ('confirmada', 'es-haleon')) = (resuelta_en is not null and resuelta_por is not null))
);
comment on table revision.alerta is 'Cola de verificación: producto no Haleon o caja no identificable dentro de un entrepaño asignado.';
create index on revision.alerta (medicion_id);
create index on revision.alerta (estado) where estado in ('pendiente', 'saltada');

create table revision.dictamen (
  id                  uuid primary key default gen_random_uuid(),
  medicion_id         uuid not null references captura.medicion (id),
  revision_id         uuid not null references revision.revision (id),
  version             smallint not null default 1 check (version > 0),
  reemplaza_a         uuid references revision.dictamen (id),
  puntaje_exhibicion  numeric(5, 2) not null check (puntaje_exhibicion between 0 and 50),
  detalle             jsonb not null,
  firmado_por         uuid references core.usuario (id),
  firmado_en          timestamptz,
  hash_evidencia      text,
  motivo_cambio       text,
  creado_en           timestamptz not null default now(),
  unique (medicion_id, version),
  check ((version = 1) = (reemplaza_a is null)),
  check (version = 1 or motivo_cambio is not null),
  check ((firmado_en is null) = (firmado_por is null))
);
comment on table revision.dictamen is 'Lo que va al pago. Inmutable una vez firmado: corregirlo crea una versión nueva con motivo.';
comment on column revision.dictamen.hash_evidencia is 'Huella de las fotos y la evaluación en que se basó la firma.';
create index on revision.dictamen (revision_id);
create index on revision.dictamen (reemplaza_a);
create index on revision.dictamen (firmado_por);

create function revision.proteger_dictamen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.firmado_en is not null then
    raise exception 'El dictamen % está firmado: registra una versión nueva con motivo', old.id
      using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger dictamen_inmutable before update or delete on revision.dictamen
  for each row execute function revision.proteger_dictamen();

create table revision.muestra_ciega (
  periodo      date not null check (extract(day from periodo) = 1),
  medicion_id  uuid not null references captura.medicion (id),
  semilla      text not null,
  sorteada_en  timestamptz not null default now(),
  primary key (periodo, medicion_id)
);
comment on table revision.muestra_ciega is 'Sorteo mensual reproducible de las mediciones que se revisan a ciegas.';
create index on revision.muestra_ciega (medicion_id);

-- ---------------------------------------------------------------------
-- historico
-- ---------------------------------------------------------------------

create table historico.importacion (
  id             uuid primary key default gen_random_uuid(),
  programa_id    uuid not null references core.programa (id),
  ruta_archivo   text not null,
  formato        text not null,
  importado_por  uuid references core.usuario (id),
  importado_en   timestamptz not null default now(),
  filas          integer check (filas >= 0),
  errores        jsonb not null default '[]',
  edicion_id     uuid references plan.edicion (id)
);
comment on column historico.importacion.ruta_archivo is 'Ruta del archivo crudo en el bucket importaciones.';
comment on column historico.importacion.errores is 'Filas que no casan con los maestros: se corrigen, no se descartan en silencio.';
create index on historico.importacion (programa_id);
create index on historico.importacion (edicion_id);

create table historico.auditoria_manual (
  id                   uuid primary key default gen_random_uuid(),
  importacion_id       uuid not null references historico.importacion (id),
  pdv_id               uuid not null references core.pdv (id),
  periodo              date not null check (extract(day from periodo) = 1),
  grupo_codigo         text references plan.grupo (codigo),
  entrepano_prioridad  smallint check (entrepano_prioridad > 0),
  caras                smallint check (caras >= 0),
  minimo               smallint check (minimo > 0),
  cumple               boolean,
  puntaje              numeric(5, 2),
  datos_originales     jsonb not null
);
comment on table historico.auditoria_manual is 'Verdad de campo de las auditorías manuales. datos_originales guarda la fila tal como venía.';
create index on historico.auditoria_manual (importacion_id);
create index on historico.auditoria_manual (pdv_id, periodo);
