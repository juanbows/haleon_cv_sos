// Genera la semilla de Supabase a partir del dominio (una sola fuente de verdad):
//   supabase/migrations/20261006150800_semilla_plan_swat3.sql   reglas reales del Plan Victoria (SWAT 3)
//   supabase/seed.sql                                             droguerías de demostración (solo base local)
// Uso: npm run semilla
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { CATALOGO, CATEGORIAS, DISCREPANCIAS, GRUPOS, RIELES } from "../src/domain/catalogo"
import { DROGUERIAS } from "../src/domain/droguerias"
import { PLANOGRAMAS } from "../src/domain/planogramas"

const RAIZ = join(process.cwd(), "..", "supabase")
const AVISO = "-- Generado por web/scripts/generar-semilla.ts a partir de web/src/domain. No editar a mano."

const plan = {
  grupos: Object.entries(GRUPOS).map(([codigo, g]) => ({ codigo, nombre: g.nombre, color: g.color })),
  rieles: Object.entries(RIELES).map(([codigo, r]) => ({ codigo, nombre: r.nombre, tipo: r.tipo })),
  clases: Object.values(CATALOGO).map((c) => ({
    codigo: c.id,
    nombre: c.nombre,
    corto: c.corto,
    marca: c.marca,
    grupo: c.grupo,
    tipo: c.tipo,
    color: c.color,
    tinta: c.tinta,
    ancho: c.ancho,
    alto: c.alto,
    apilado: c.apilado,
    parado: c.puedeParado,
    pendiente: c.pendiente ?? null,
  })),
  categorias: Object.entries(CATEGORIAS).map(([codigo, c]) => ({
    codigo,
    nombre: c.nombre,
    entrepanos: c.entrepanos,
    pago: c.pagoMensual,
    transferencia: c.transferenciaMinima,
  })),
  discrepancias: DISCREPANCIAS,
  planogramas: PLANOGRAMAS.map((p) => ({
    categoria: p.categoria,
    region: p.region,
    cubo: p.cubo,
    mueble: p.mueble,
    entrepanos: p.entrepanos.map((e) => ({
      prioridad: e.prioridad,
      riel: e.riel,
      minimos: e.minimos,
      columnas: e.columnas.map((col) => col.map((i) => ({ clase: i.sku, parado: Boolean(i.parado) }))),
    })),
  })),
}

const json = JSON.stringify(plan)
if (json.includes("$json$")) throw new Error("El JSON contiene el delimitador $json$")

const columnasEsperadas = PLANOGRAMAS.reduce((n, p) => n + p.entrepanos.reduce((m, e) => m + e.columnas.length, 0), 0)
const itemsEsperados = PLANOGRAMAS.reduce(
  (n, p) => n + p.entrepanos.reduce((m, e) => m + e.columnas.reduce((k, c) => k + c.length, 0), 0),
  0,
)

const migracion = `${AVISO}
-- =====================================================================
-- Semilla del Plan Victoria, edición SWAT 3 (julio de 2026): programa,
-- catálogos, reglas por clase, categorías, discrepancias D1–D6 y los
-- ${PLANOGRAMAS.length} planogramas de góndola. Son las reglas extraídas del documento,
-- no el documento.
-- =====================================================================

do $semilla$
declare
  d jsonb := $json$${json}$json$::jsonb;
  v_programa uuid;
  v_edicion uuid;
  v_plan uuid;
  v_entrepano uuid;
  v_columna uuid;
  p jsonb;
  e jsonb;
  col jsonb;
  pos bigint;
begin
  insert into core.programa (nombre, cliente) values ('Plan Victoria', 'Haleon')
  returning id into v_programa;

  insert into plan.edicion (programa_id, nombre, vigente_desde, referencia_documento)
  values (v_programa, 'SWAT 3', '2026-07-01',
          'datos/referencia/3. AV Plan Victoria_Swat_3_Julio 2026 (Interno-Maestro).pdf (no versionado)')
  returning id into v_edicion;

  insert into plan.grupo (codigo, nombre, color)
  select x ->> 'codigo', x ->> 'nombre', x ->> 'color'
  from jsonb_array_elements(d -> 'grupos') x;

  insert into plan.tipo_riel (codigo, nombre, tipo_entrepano)
  select x ->> 'codigo', x ->> 'nombre', x ->> 'tipo'
  from jsonb_array_elements(d -> 'rieles') x;

  insert into plan.clase_visual (codigo, nombre, corto, marca, grupo_codigo, tipo, color, tinta, ancho, alto)
  select x ->> 'codigo', x ->> 'nombre', x ->> 'corto', x ->> 'marca', x ->> 'grupo',
         (x ->> 'tipo')::plan.tipo_clase, x ->> 'color', x ->> 'tinta',
         (x ->> 'ancho')::numeric, (x ->> 'alto')::numeric
  from jsonb_array_elements(d -> 'clases') x;

  insert into plan.regla_clase (edicion_id, clase_codigo, regla_apilado, puede_parado, pendiente)
  select v_edicion, x ->> 'codigo', (x ->> 'apilado')::plan.regla_apilado, (x ->> 'parado')::boolean, x ->> 'pendiente'
  from jsonb_array_elements(d -> 'clases') x;

  insert into plan.categoria_edicion (edicion_id, categoria, nombre, entrepanos, pago_mensual, transferencia_minima)
  select v_edicion, (x ->> 'codigo')::plan.categoria, x ->> 'nombre', (x ->> 'entrepanos')::smallint,
         (x ->> 'pago')::integer, (x ->> 'transferencia')::integer
  from jsonb_array_elements(d -> 'categorias') x;

  insert into plan.discrepancia (edicion_id, codigo, texto, supuesto)
  select v_edicion, x ->> 'id', x ->> 'texto', x ->> 'supuesto'
  from jsonb_array_elements(d -> 'discrepancias') x;

  for p in select x from jsonb_array_elements(d -> 'planogramas') x loop
    insert into plan.planograma (edicion_id, categoria, region, variante_cubo, mueble)
    values (v_edicion, (p ->> 'categoria')::plan.categoria, (p ->> 'region')::plan.region_planograma,
            (p ->> 'cubo')::plan.variante_cubo, (p ->> 'mueble')::plan.mueble)
    returning id into v_plan;

    for e in select x from jsonb_array_elements(p -> 'entrepanos') x loop
      insert into plan.planograma_entrepano (planograma_id, prioridad, tipo_riel)
      values (v_plan, (e ->> 'prioridad')::smallint, e ->> 'riel')
      returning id into v_entrepano;

      insert into plan.minimo_grupo (entrepano_id, grupo_codigo, minimo)
      select v_entrepano, m.key, m.value::smallint
      from jsonb_each_text(e -> 'minimos') m;

      for col, pos in select x, n from jsonb_array_elements(e -> 'columnas') with ordinality as t(x, n) loop
        insert into plan.planograma_columna (entrepano_id, posicion)
        values (v_entrepano, pos::smallint)
        returning id into v_columna;

        insert into plan.planograma_item (columna_id, nivel, clase_codigo, parado)
        select v_columna, (n - 1)::smallint, i ->> 'clase', (i ->> 'parado')::boolean
        from jsonb_array_elements(col) with ordinality as t(i, n);
      end loop;
    end loop;
  end loop;

  -- Comprobación: lo cargado coincide con el dominio.
  if (select count(*) from plan.planograma where edicion_id = v_edicion) <> ${PLANOGRAMAS.length}
     or (select count(*) from plan.planograma_columna c
           join plan.planograma_entrepano e on e.id = c.entrepano_id
           join plan.planograma p on p.id = e.planograma_id
          where p.edicion_id = v_edicion) <> ${columnasEsperadas}
     or (select count(*) from plan.planograma_item i
           join plan.planograma_columna c on c.id = i.columna_id
           join plan.planograma_entrepano e on e.id = c.entrepano_id
           join plan.planograma p on p.id = e.planograma_id
          where p.edicion_id = v_edicion) <> ${itemsEsperados}
  then
    raise exception 'La semilla no coincide con el dominio';
  end if;

  -- Cada planograma tiene tantos entrepaños como dice su categoría.
  if exists (
    select 1 from plan.planograma p
    join plan.categoria_edicion c on c.edicion_id = p.edicion_id and c.categoria = p.categoria
    where p.edicion_id = v_edicion
      and c.entrepanos <> (select count(*) from plan.planograma_entrepano e where e.planograma_id = p.id)
  ) then
    raise exception 'Hay planogramas con un número de entrepaños distinto al de su categoría';
  end if;
end $semilla$;
`

const literal = (s: string | null) => (s === null ? "null" : `'${s.replace(/'/g, "''")}'`)
const filasPdv = DROGUERIAS.map(
  (d) => `  (${literal(d.id)}, ${literal(d.nombre)}, ${literal(d.ciudad)}, ${literal(d.barrio)})`,
).join(",\n")
const filasFicha = DROGUERIAS.map(
  (d) => `  (${literal(d.id)}, '${d.categoria}', '${d.region}', '${d.cubo}', '${d.mueble}')`,
).join(",\n")

const seed = `${AVISO}
-- Droguerías de DEMOSTRACIÓN (nombres y ubicaciones ficticios). Solo para la base local:
-- \`supabase db reset\` lo carga; \`supabase db push\` no lo envía al proyecto remoto.

insert into core.pdv (programa_id, codigo, nombre, ciudad, barrio)
select p.id, v.codigo, v.nombre, v.ciudad, v.barrio
from core.programa p,
(values
${filasPdv}
) as v (codigo, nombre, ciudad, barrio)
where p.nombre = 'Plan Victoria';

insert into core.pdv_ficha (pdv_id, vigente_desde, categoria, region, variante_cubo, mueble)
select pdv.id, '2026-07-01', v.categoria::plan.categoria, v.region::plan.region,
       v.cubo::plan.variante_cubo, v.mueble::plan.mueble
from core.pdv pdv
join (values
${filasFicha}
) as v (codigo, categoria, region, cubo, mueble) on v.codigo = pdv.codigo;
`

writeFileSync(join(RAIZ, "migrations", "20261006150800_semilla_plan_swat3.sql"), migracion)
writeFileSync(join(RAIZ, "seed.sql"), seed)
console.log(
  `Semilla generada: ${PLANOGRAMAS.length} planogramas, ${columnasEsperadas} columnas, ${itemsEsperados} ítems · ${DROGUERIAS.length} droguerías de demostración`,
)
