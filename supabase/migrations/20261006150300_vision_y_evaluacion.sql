-- =====================================================================
-- vision: salida del modelo · evaluacion: propuesta del motor de reglas
-- Reprocesar nunca sobreescribe: crea otro análisis u otra evaluación y
-- solo uno queda vigente.
-- =====================================================================

create type vision.componente as enum (
  'detector-cajas', 'detector-estructura', 'embeddings', 'ocr', 'emparejador-rieles'
);
create type vision.estado_modelo as enum ('experimental', 'sombra', 'produccion', 'retirado');
create type vision.estado_analisis as enum ('en-cola', 'procesando', 'listo', 'error');
create type vision.decision_conjunto as enum ('haleon', 'otro-haleon', 'no-haleon', 'no-identificable');

create table vision.modelo (
  id             uuid primary key default gen_random_uuid(),
  componente     vision.componente not null,
  version        text not null,
  artefacto_uri  text,
  hash           text,
  metricas       jsonb not null default '{}',
  estado         vision.estado_modelo not null default 'experimental',
  creado_en      timestamptz not null default now(),
  unique (componente, version)
);
comment on table vision.modelo is 'Registro de modelos. El vínculo con el dataset de entrenamiento llega con el esquema ml.';

create table vision.pipeline_version (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null unique,
  version_motor_reglas  text not null,
  umbral_rechazo        numeric(4, 3) check (umbral_rechazo between 0 and 1),
  config                jsonb not null default '{}',
  creado_en             timestamptz not null default now()
);
comment on table vision.pipeline_version is 'Versión del sistema completo: modelos, umbrales y motor. Cada análisis apunta a una.';

create table vision.pipeline_modelo (
  pipeline_version_id  uuid not null references vision.pipeline_version (id),
  modelo_id            uuid not null references vision.modelo (id),
  primary key (pipeline_version_id, modelo_id)
);
create index on vision.pipeline_modelo (modelo_id);

create table vision.analisis (
  id                   uuid primary key default gen_random_uuid(),
  medicion_id          uuid not null references captura.medicion (id),
  pipeline_version_id  uuid not null references vision.pipeline_version (id),
  estado               vision.estado_analisis not null default 'en-cola',
  vigente              boolean not null default false,
  intento              smallint not null default 1 check (intento > 0),
  error                text,
  iniciado             timestamptz,
  terminado            timestamptz,
  creado_en            timestamptz not null default now(),
  check (not vigente or estado = 'listo')
);
create unique index analisis_uno_vigente on vision.analisis (medicion_id) where vigente;
create index on vision.analisis (medicion_id);
create index on vision.analisis (pipeline_version_id);

alter table captura.foto_derivado
  add constraint foto_derivado_analisis_id_fkey foreign key (analisis_id) references vision.analisis (id);
create index on captura.foto_derivado (analisis_id);

create table vision.entrepano_detectado (
  id                       uuid primary key default gen_random_uuid(),
  analisis_id              uuid not null references vision.analisis (id),
  foto_id                  uuid not null references captura.foto (id),
  planograma_entrepano_id  uuid references plan.planograma_entrepano (id),
  tipo_riel                text references plan.tipo_riel (codigo),
  arte_riel_id             uuid references plan.arte_riel (id),
  confianza                real check (confianza between 0 and 1),
  poligono                 jsonb,
  homografia               jsonb,
  px_por_cm                real check (px_por_cm > 0),
  visible                  boolean not null default true
);
comment on column vision.entrepano_detectado.visible is 'Falso = el entrepaño no se ve en la foto. Distingue "no visible" de "ausente".';
create index on vision.entrepano_detectado (analisis_id);
create index on vision.entrepano_detectado (foto_id);
create index on vision.entrepano_detectado (planograma_entrepano_id);

create table vision.caja_detectada (
  id                      uuid primary key default gen_random_uuid(),
  analisis_id             uuid not null references vision.analisis (id),
  entrepano_detectado_id  uuid references vision.entrepano_detectado (id),
  foto_id                 uuid not null references captura.foto (id),
  bbox                    real[] not null check (cardinality(bbox) = 4),
  columna                 smallint check (columna > 0),
  nivel                   smallint check (nivel >= 0),
  parado                  boolean not null default false,
  fondo                   boolean not null default false,
  clase_codigo            text references plan.clase_visual (codigo),
  confianza               real check (confianza between 0 and 1),
  distancia               real check (distancia >= 0),
  top_k                   jsonb,
  ocr_texto               text,
  decision                vision.decision_conjunto,
  ruta_recorte            text
);
comment on column vision.caja_detectada.bbox is 'x, y, ancho, alto en píxeles de la foto original.';
comment on column vision.caja_detectada.distancia is 'Distancia al vecino más parecido de la galería: base del rechazo de conjunto abierto.';
create index on vision.caja_detectada (analisis_id);
create index on vision.caja_detectada (entrepano_detectado_id);
create index on vision.caja_detectada (foto_id);
create index on vision.caja_detectada (clase_codigo);

-- ---------------------------------------------------------------------
-- evaluacion (mismos valores que web/src/domain/reglas.ts y alineacion.ts)
-- ---------------------------------------------------------------------

create type evaluacion.motivo as enum (
  'cara', 'apilado-valido', 'apilado-con-cubo', 'apilado-sin-cubo', 'apilado-no-valido',
  'criterio', 'discrepancia', 'parado-no-permitido', 'fondo', 'intruso', 'no-identificable',
  'otro-haleon', 'cubo', 'exhibidor', 'fuera-de-entrepano'
);
create type evaluacion.tipo_marca as enum (
  'riesgo', 'criterio', 'supuesto', 'duda', 'intruso', 'no-visible', 'fuera'
);
create type evaluacion.tipo_diff as enum (
  'igual', 'pila-distinta', 'faltante', 'sustitucion', 'desorden', 'adicional', 'intruso', 'hueco', 'duda'
);

create table evaluacion.evaluacion (
  id                 uuid primary key default gen_random_uuid(),
  analisis_id        uuid not null references vision.analisis (id),
  version_motor      text not null,
  version_formula    text not null,
  puntaje_propuesto  numeric(5, 2) check (puntaje_propuesto between 0 and 50),
  completa           boolean not null,
  vigente            boolean not null default false,
  creada_en          timestamptz not null default now()
);
comment on table evaluacion.evaluacion is 'Determinista: con las mismas entradas y la misma versión del motor da lo mismo.';
create unique index evaluacion_una_vigente on evaluacion.evaluacion (analisis_id) where vigente;
create index on evaluacion.evaluacion (analisis_id);

create table evaluacion.caja_evaluada (
  evaluacion_id  uuid not null references evaluacion.evaluacion (id),
  caja_id        uuid not null references vision.caja_detectada (id),
  cuenta         boolean not null,
  motivo         evaluacion.motivo not null,
  grupo_codigo   text references plan.grupo (codigo),
  dudosa         boolean not null default false,
  primary key (evaluacion_id, caja_id)
);
create index on evaluacion.caja_evaluada (caja_id);

create table evaluacion.resultado_grupo (
  evaluacion_id        uuid not null references evaluacion.evaluacion (id),
  entrepano_prioridad  smallint not null check (entrepano_prioridad > 0),
  grupo_codigo         text not null references plan.grupo (codigo),
  caras                smallint not null check (caras >= 0),
  minimo               smallint not null check (minimo > 0),
  cumple               boolean not null,
  margen               smallint not null,
  evaluado             boolean not null default true,
  primary key (evaluacion_id, entrepano_prioridad, grupo_codigo)
);
comment on column evaluacion.resultado_grupo.evaluado is 'Falso si el entrepaño no se vio: el grupo queda sin evaluar, no bajo mínimo.';

create table evaluacion.diff (
  evaluacion_id        uuid not null references evaluacion.evaluacion (id),
  entrepano_prioridad  smallint not null check (entrepano_prioridad > 0),
  indice               smallint not null check (indice >= 0),
  tipo                 evaluacion.tipo_diff not null,
  columna_plan_id      uuid references plan.planograma_columna (id),
  columna_observada    jsonb,
  primary key (evaluacion_id, entrepano_prioridad, indice)
);
create index on evaluacion.diff (columna_plan_id);

create table evaluacion.marca (
  id             bigint generated always as identity primary key,
  evaluacion_id  uuid not null references evaluacion.evaluacion (id),
  tipo           evaluacion.tipo_marca not null,
  texto          text not null,
  referencia     jsonb
);
comment on table evaluacion.marca is 'Puntos "para el auditor": riesgos, supuestos, dudas y criterios que el sistema no decide.';
create index on evaluacion.marca (evaluacion_id);
