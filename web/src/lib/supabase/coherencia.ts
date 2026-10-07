// Comprobación en tiempo de compilación: los tipos de la base (tipos-bd.ts, generados con
// `npm run supabase:tipos`) usan exactamente los mismos valores que el dominio. Si una
// migración cambia un valor y el dominio no (o al revés), `tsc` falla aquí.
import type { Motivo, TipoMarca } from "@/domain/reglas"
import type { TipoFila } from "@/domain/alineacion"
import type { Categoria, Grupo, Mueble, Region, ReglaApilado, SkuId, TipoRiel, VarianteCubo } from "@/domain/tipos"
import type { ClaseVisual } from "@/domain/tipos"
import type { Database } from "./tipos-bd"

type Igual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Enums<E extends keyof Database> = Database[E] extends { Enums: infer T } ? T : never

export const coherencia: {
  categoria: Igual<Enums<"plan">["categoria"], Categoria>
  region: Igual<Enums<"plan">["region"], Region>
  regionPlanograma: Igual<Enums<"plan">["region_planograma"], Region | "total">
  varianteCubo: Igual<Enums<"plan">["variante_cubo"], VarianteCubo>
  mueble: Igual<Enums<"plan">["mueble"], Mueble>
  reglaApilado: Igual<Enums<"plan">["regla_apilado"], ReglaApilado>
  tipoClase: Igual<Enums<"plan">["tipo_clase"], ClaseVisual["tipo"]>
  motivo: Igual<Enums<"evaluacion">["motivo"], Motivo>
  tipoMarca: Igual<Enums<"evaluacion">["tipo_marca"], TipoMarca>
  tipoDiff: Igual<Enums<"evaluacion">["tipo_diff"], TipoFila>
} = {
  categoria: true,
  region: true,
  regionPlanograma: true,
  varianteCubo: true,
  mueble: true,
  reglaApilado: true,
  tipoClase: true,
  motivo: true,
  tipoMarca: true,
  tipoDiff: true,
}

// Los catálogos (grupos, rieles, clases) son tablas con código de texto: su coherencia
// la garantiza la semilla, que se genera desde el dominio (npm run semilla).
export type CodigosDelDominio = { grupo: Grupo; riel: TipoRiel; clase: SkuId }
