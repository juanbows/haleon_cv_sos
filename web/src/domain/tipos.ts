export type Categoria = "diamante" | "oro" | "plata" | "bronce"
export type Region = "costa" | "resto"
export type VarianteCubo = "sin-cubo" | "cubo-advitabs" | "cubo-gripa-max"
export type Mueble = "gondola" | "multimarca"

/** Tipo de entrepaño, identificado por el riel promocional que lo marca. */
export type TipoRiel =
  | "dolex-5x"
  | "espalda-cuello"
  | "fiebre-dolor"
  | "garganta"
  | "multivitaminico"

/** Grupos de medición del Plan Victoria. Son disjuntos entre sí. */
export type Grupo =
  | "dolex-verdes"
  | "dolex-rojos"
  | "voltaren"
  | "advil-adultos"
  | "advil-eyc"
  | "ninos"
  | "antigripales"
  | "gripa-max"
  | "advitabs"
  | "scott"
  | "centrum"

/**
 * Cuándo una cara apilada cuenta.
 * - "si": siempre (Centrum, ActivGel, Avanzado x10, Fem, Gripa Max)
 * - "con-cubo": solo si el PDV tiene cubo (Advil Ultra, Advil Max)
 * - "criterio": depende de un juicio del auditor (pediátricos, Voltaren)
 * - "discrepancia": el documento se contradice; se cuenta y se marca
 * - "no": nunca
 */
export type ReglaApilado = "si" | "con-cubo" | "criterio" | "discrepancia" | "no"

export type SkuId =
  | "RA" | "AV" | "AG" | "FO" | "GM" | "DG" | "BB" | "N2" | "N2C" | "N7"
  | "UL" | "EC" | "MX" | "FE" | "GR" | "GX" | "CH" | "AT"
  | "VO" | "SC" | "CE"
  | "CUBO_AT" | "CUBO_GX" | "EXH_EC"
  | "TE" | "NH" | "UNK"

export type Marca = "dolex" | "advil" | "voltaren" | "scott" | "centrum" | "otra"

export interface ClaseVisual {
  id: SkuId
  nombre: string
  corto: string
  marca: Marca
  /** null para estructurales sin grupo, "otro Haleon", no-Haleon y no identificable. */
  grupo: Grupo | null
  color: string
  tinta: string
  /** Proporciones relativas para dibujar la caja. */
  ancho: number
  alto: number
  apilado: ReglaApilado
  puedeParado: boolean
  tipo: "producto" | "cubo" | "exhibidor" | "otro-haleon" | "no-haleon" | "desconocido"
  /** Regla pendiente de confirmar con Haleon que afecta a esta clase. */
  pendiente?: string
}

/** Una columna del entrepaño: pila de ítems de abajo hacia arriba. */
export interface ItemPlan {
  sku: SkuId
  parado?: boolean
}
export type ColumnaPlan = ItemPlan[]

export interface EntrepanoPlan {
  prioridad: number
  riel: TipoRiel
  columnas: ColumnaPlan[]
  minimos: Partial<Record<Grupo, number>>
}

export interface Planograma {
  clave: string
  categoria: Categoria
  region: Region | "total"
  cubo: VarianteCubo
  mueble: Mueble
  entrepanos: EntrepanoPlan[]
}

export interface FichaPDV {
  id: string
  nombre: string
  ciudad: string
  barrio: string
  region: Region
  categoria: Categoria
  cubo: VarianteCubo
  mueble: Mueble
}

/** Lo que "ve" el sistema en una caja. Datos de demostración, no salen de un modelo. */
export interface ItemObservado {
  sku: SkuId
  confianza: number
  parado?: boolean
  fondo?: boolean
}
export type ColumnaObservada = ItemObservado[] | { hueco: number }

export interface EntrepanoObservado {
  riel: TipoRiel
  visible: boolean
  columnas: ColumnaObservada[]
}

export interface Medicion {
  id: string
  pdv: string
  mes: string
  fecha: string
  fotos: number
  entrepanos: EntrepanoObservado[]
  historial: number[]
}
