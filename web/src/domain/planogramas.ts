import type {
  Categoria,
  ColumnaPlan,
  EntrepanoPlan,
  Grupo,
  Mueble,
  Planograma,
  Region,
  SkuId,
  TipoRiel,
  VarianteCubo,
} from "./tipos"

/**
 * Notación de secuencia (izquierda → derecha), transcrita de PLANTEAMIENTO §2.8.7:
 *   "RA*3"   tres columnas de Dolex Rápida Acción
 *   "MX+FE"  una columna: Advil Max abajo y Fem apilado encima
 *   "VO!"    Voltaren exhibido parado
 *   "EC+EC*2" dos columnas, cada una con dos Espalda y Cuello apilados
 */
export function secuencia(texto: string): ColumnaPlan[] {
  return texto
    .trim()
    .split(/\s+/)
    .flatMap((token) => {
      const [col, veces] = token.split("*")
      const columna: ColumnaPlan = col.split("+").map((item) => ({
        sku: item.replace("!", "") as SkuId,
        parado: item.endsWith("!") || undefined,
      }))
      return Array.from({ length: Number(veces ?? 1) }, () => columna.map((i) => ({ ...i })))
    })
}

function e(
  prioridad: number,
  riel: TipoRiel,
  texto: string,
  minimos: Partial<Record<Grupo, number>>
): EntrepanoPlan {
  return { prioridad, riel, columnas: secuencia(texto), minimos }
}

type Base = { region: Region | "total"; entrepanos: EntrepanoPlan[] }

// ── Planos actuales (sin cubo) ────────────────────────────────────────────────

const DIAMANTE_RESTO: Base = {
  region: "resto",
  entrepanos: [
    e(1, "dolex-5x", "RA*3 AV AG FO*3 VO!*2", { "dolex-verdes": 5, "dolex-rojos": 3, voltaren: 2 }),
    e(2, "espalda-cuello", "UL*2 EC*3 MX*2 MX+FE", { "advil-adultos": 6, "advil-eyc": 3 }),
    e(3, "fiebre-dolor", "BB*3 N2*7 N2C N7*2 CH*3", { ninos: 16 }),
    e(4, "garganta", "GM*2 DG GR GX*3 AT AT+AT", { antigripales: 4, "gripa-max": 3, advitabs: 3 }),
    e(5, "multivitaminico", "SC*5 CE*6", { scott: 5, centrum: 6 }),
  ],
}

const DIAMANTE_COSTA: Base = {
  region: "costa",
  entrepanos: [
    e(1, "dolex-5x", "RA*4 AV AG*2 FO*3", { "dolex-verdes": 7, "dolex-rojos": 3 }),
    e(2, "espalda-cuello", "UL*2 EC*3 MX MX+FE VO!*2", { "advil-adultos": 4, "advil-eyc": 3, voltaren: 2 }),
    DIAMANTE_RESTO.entrepanos[2],
    DIAMANTE_RESTO.entrepanos[3],
    DIAMANTE_RESTO.entrepanos[4],
  ],
}

const ORO_RESTO: Base = {
  region: "resto",
  entrepanos: [
    e(1, "dolex-5x", "RA*3 AV AG FO*3 VO!", { "dolex-verdes": 5, "dolex-rojos": 3, voltaren: 1 }),
    e(2, "espalda-cuello", "UL*2 EC*3 MX MX+FE", { "advil-adultos": 5, "advil-eyc": 3 }),
    e(3, "fiebre-dolor", "BB N2 N2C N7 CH*2 SC*3 CE*5", { ninos: 6, scott: 3, centrum: 5 }),
    e(4, "garganta", "GM*2 GR GX*3 AT AT+AT", { antigripales: 3, "gripa-max": 3, advitabs: 3 }),
  ],
}

const ORO_COSTA: Base = {
  region: "costa",
  entrepanos: [
    e(1, "dolex-5x", "RA*4 AV AG FO*3", { "dolex-verdes": 6, "dolex-rojos": 3 }),
    e(2, "espalda-cuello", "UL*2 EC*3 MX FE VO!", { "advil-adultos": 4, "advil-eyc": 3, voltaren: 1 }),
    ORO_RESTO.entrepanos[2],
    ORO_RESTO.entrepanos[3],
  ],
}

const PLATA: Base = {
  region: "total",
  entrepanos: [
    e(1, "dolex-5x", "RA*2 AG+AV FO*2 BB N2*2 N7 CH*2", { "dolex-verdes": 4, "dolex-rojos": 2, ninos: 6 }),
    e(2, "espalda-cuello", "UL*2 EC*3 MX FE VO!", { "advil-adultos": 3, "advil-eyc": 3, voltaren: 1 }),
    e(3, "garganta", "GM GR GX+GX AT*2 CE*4 SC*2", { antigripales: 2, "gripa-max": 2, advitabs: 2, centrum: 4, scott: 2 }),
  ],
}

const BRONCE: Base = {
  region: "total",
  entrepanos: [
    e(1, "dolex-5x", "RA AG FO UL EC*2 MX VO!", { "dolex-verdes": 2, "dolex-rojos": 1, "advil-adultos": 2, "advil-eyc": 1, voltaren: 1 }),
    e(2, "garganta", "GM GR GX AT+AT CH BB N2 N7 SC CE+CE+CE", { antigripales: 2, "gripa-max": 1, advitabs: 2, ninos: 4, centrum: 3 }),
  ],
}

// ── Variantes con cubo: solo cambian el entrepaño de Advil y el de antigripales ──

const ADVIL_CON_CUBO: Record<string, string> = {
  "diamante-resto": "EXH_EC EC*3 UL+UL MX+MX MX+FE",
  "diamante-costa": "EXH_EC EC+EC UL*2 MX MX+FE VO!*2",
  "oro-resto": "EXH_EC EC*3 UL+UL MX+MX FE",
  "oro-costa": "EXH_EC EC*3 UL+UL MX+FE VO!",
  "plata-total": "EXH_EC EC+EC*2 UL+UL MX+MX FE VO!",
}

function garganta(categoria: Categoria, cubo: VarianteCubo): string {
  const dg = categoria === "diamante" ? " DG" : ""
  if (categoria === "plata") {
    return cubo === "cubo-advitabs"
      ? "CUBO_AT AT+AT GX+GX GR GM SC*2 CE+CE*2"
      : "CUBO_GX GX+GX GR GM AT+AT SC*2 CE+CE*2"
  }
  return cubo === "cubo-advitabs"
    ? `CUBO_AT AT+AT GX+GX GX GR${dg} GM*2`
    : `CUBO_GX GX+GX GR GM*2${dg} AT AT+AT`
}

function conCubo(categoria: Categoria, base: Base, cubo: VarianteCubo): EntrepanoPlan[] {
  const llave = `${categoria}-${base.region}`
  return base.entrepanos.map((ent) => {
    if (ent.riel === "espalda-cuello") {
      return { ...ent, columnas: secuencia(ADVIL_CON_CUBO[llave]) }
    }
    if (ent.riel === "garganta") {
      return { ...ent, columnas: secuencia(garganta(categoria, cubo)) }
    }
    return ent
  })
}

function construir(categoria: Categoria, base: Base, cubo: VarianteCubo, mueble: Mueble = "gondola"): Planograma {
  return {
    clave: claveDe(categoria, base.region, cubo, mueble),
    categoria,
    region: base.region,
    cubo,
    mueble,
    entrepanos: cubo === "sin-cubo" ? base.entrepanos : conCubo(categoria, base, cubo),
  }
}

export function claveDe(categoria: Categoria, region: Region | "total", cubo: VarianteCubo, mueble: Mueble) {
  return `${mueble}/${categoria}/${region}/${cubo}`
}

const CUBOS_VALIDOS: VarianteCubo[] = ["sin-cubo", "cubo-advitabs", "cubo-gripa-max"]

/** Catálogo de planogramas de góndola (16). El mueble multimarca queda pendiente de transcripción detallada. */
export const PLANOGRAMAS: Planograma[] = [
  ...CUBOS_VALIDOS.map((c) => construir("diamante", DIAMANTE_RESTO, c)),
  ...CUBOS_VALIDOS.map((c) => construir("diamante", DIAMANTE_COSTA, c)),
  ...CUBOS_VALIDOS.map((c) => construir("oro", ORO_RESTO, c)),
  ...CUBOS_VALIDOS.map((c) => construir("oro", ORO_COSTA, c)),
  ...CUBOS_VALIDOS.map((c) => construir("plata", PLATA, c)),
  construir("bronce", BRONCE, "sin-cubo"),
]

/** Plata y Bronce no distinguen región; Bronce no tiene variante con cubo. */
export function planogramaPara(
  categoria: Categoria,
  region: Region,
  cubo: VarianteCubo,
  mueble: Mueble
): Planograma | undefined {
  const reg = categoria === "plata" || categoria === "bronce" ? "total" : region
  const cub = categoria === "bronce" ? "sin-cubo" : cubo
  return PLANOGRAMAS.find((p) => p.clave === claveDe(categoria, reg, cub, mueble))
}
