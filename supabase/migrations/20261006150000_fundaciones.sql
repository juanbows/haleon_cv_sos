-- =====================================================================
-- Riel · Plan Victoria — fundaciones
-- Esquemas por dominio, extensiones y tipos compartidos.
-- Diseño: docs/ARQUITECTURA_DATOS.md
--
-- Convención: los valores de los tipos usan la misma ortografía que el
-- dominio en TypeScript (web/src/domain), para que el motor de reglas
-- escriba sus resultados sin traducciones.
-- =====================================================================

create extension if not exists btree_gist with schema extensions;

create schema app;
comment on schema app is 'Funciones internas de seguridad (RLS) y apoyo. No se expone por la API.';

create schema core;
comment on schema core is 'Maestros: programa, droguerías (PDV), fichas mensuales, usuarios y asignaciones.';

create schema plan;
comment on schema plan is 'Reglas del programa como datos, versionadas por edición (SWAT 1, 2, 3…).';

create schema captura;
comment on schema captura is 'Mediciones mensuales y fotos. La foto original es evidencia inmutable.';

create schema vision;
comment on schema vision is 'Salida del modelo de visión, versionada por pipeline.';

create schema evaluacion;
comment on schema evaluacion is 'Resultado del motor de reglas: la propuesta del sistema.';

create schema revision;
comment on schema revision is 'Decisiones humanas: revisión, alertas, correcciones y dictamen firmado.';

create schema historico;
comment on schema historico is 'Registros de auditoría manual importados: verdad de campo.';

create schema auditoria;
comment on schema auditoria is 'Registro de cambios sobre tablas sensibles.';

-- ---------------------------------------------------------------------
-- Tipos del programa (mismos valores que web/src/domain/tipos.ts)
-- ---------------------------------------------------------------------

create type plan.categoria as enum ('diamante', 'oro', 'plata', 'bronce');

-- La ficha del PDV dice si está en la Costa o en el resto del país. Un
-- planograma aplica a una de las dos o, si la categoría no distingue
-- región (Plata, Bronce), a todo el país.
create type plan.region as enum ('costa', 'resto');
create type plan.region_planograma as enum ('costa', 'resto', 'total');

create type plan.variante_cubo as enum ('sin-cubo', 'cubo-advitabs', 'cubo-gripa-max');
create type plan.mueble as enum ('gondola', 'multimarca');
create type plan.regla_apilado as enum ('si', 'con-cubo', 'criterio', 'discrepancia', 'no');
create type plan.tipo_clase as enum ('producto', 'cubo', 'exhibidor', 'otro-haleon', 'no-haleon', 'desconocido');
create type plan.estado_discrepancia as enum ('abierta', 'confirmada', 'descartada');

create type core.rol as enum ('auditor-campo', 'supervisor', 'analista-haleon', 'ciencia-datos', 'admin');
create type core.estado_pdv as enum ('activo', 'suspendido', 'retirado');
