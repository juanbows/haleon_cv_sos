import { alinear, type FilaDiff } from "./alineacion"
import { clase, GRUPOS } from "./catalogo"
import { planogramaPara } from "./planogramas"
import type {
  ColumnaObservada,
  EntrepanoObservado,
  EntrepanoPlan,
  FichaPDV,
  Grupo,
  ItemObservado,
  Medicion,
  Planograma,
} from "./tipos"

/** Por qué una caja observada cuenta o no como cara válida. */
export type Motivo =
  | "cara"
  | "apilado-valido"
  | "apilado-con-cubo"
  | "apilado-sin-cubo"
  | "apilado-no-valido"
  | "criterio"
  | "discrepancia"
  | "parado-no-permitido"
  | "fondo"
  | "intruso"
  | "no-identificable"
  | "otro-haleon"
  | "cubo"
  | "exhibidor"
  | "fuera-de-entrepano"

export interface CajaEvaluada {
  item: ItemObservado
  columna: number
  nivel: number
  cuenta: boolean
  motivo: Motivo
  grupo: Grupo | null
  /** Confianza baja: se marca para el auditor aunque cuente. */
  dudosa: boolean
}

export interface ResultadoGrupo {
  grupo: Grupo
  nombre: string
  caras: number
  minimo: number
  cumple: boolean
  margen: number
  /** Margen 0 o ±1: zona de riesgo que el auditor debe mirar (§8). */
  revisar: boolean
  /** false si el entrepaño no aparece en las fotos: no se puede dictaminar. */
  evaluado: boolean
}

export type TipoMarca = "riesgo" | "criterio" | "supuesto" | "duda" | "intruso" | "no-visible" | "fuera"

export interface Marca {
  tipo: TipoMarca
  texto: string
}

export interface ResultadoEntrepano {
  plan: EntrepanoPlan
  observado?: EntrepanoObservado
  visible: boolean
  cajas: CajaEvaluada[]
  grupos: ResultadoGrupo[]
  diff: FilaDiff[]
  huecosCm: number
  marcas: Marca[]
}

export interface ResultadoMedicion {
  medicion: Medicion
  ficha: FichaPDV
  planograma?: Planograma
  entrepanos: ResultadoEntrepano[]
  gruposTotal: number
  gruposCumplen: number
  gruposBajoMinimo: ResultadoGrupo[]
  gruposSinEvaluar: number
  /** false si algún entrepaño no es visible: el puntaje no es dictaminable. */
  completa: boolean
  /** Fórmula PROVISIONAL (§6.13 pendiente): proporción de grupos que cumplen × 50. */
  puntaje: number
  marcas: Marca[]
  intrusos: number
}

export const UMBRAL_CONFIANZA = 0.7

export function evaluarCaja(
  item: ItemObservado,
  nivel: number,
  ficha: FichaPDV
): { cuenta: boolean; motivo: Motivo } {
  const c = clase(item.sku)
  if (c.tipo === "no-haleon") return { cuenta: false, motivo: "intruso" }
  if (c.tipo === "desconocido") return { cuenta: false, motivo: "no-identificable" }
  if (c.tipo === "otro-haleon") return { cuenta: false, motivo: "otro-haleon" }
  if (item.fondo) return { cuenta: false, motivo: "fondo" }
  if (c.tipo === "cubo") return { cuenta: true, motivo: "cubo" }
  if (c.tipo === "exhibidor") return { cuenta: true, motivo: "exhibidor" }
  if (item.parado && !c.puedeParado) return { cuenta: false, motivo: "parado-no-permitido" }
  if (nivel === 0) return { cuenta: true, motivo: "cara" }

  const tieneCubo = ficha.cubo !== "sin-cubo"
  switch (c.apilado) {
    case "si":
      return { cuenta: true, motivo: "apilado-valido" }
    case "con-cubo":
      return tieneCubo
        ? { cuenta: true, motivo: "apilado-con-cubo" }
        : { cuenta: false, motivo: "apilado-sin-cubo" }
    case "discrepancia":
      return tieneCubo
        ? { cuenta: true, motivo: "apilado-con-cubo" }
        : { cuenta: true, motivo: "discrepancia" }
    case "criterio":
      if (c.grupo === "ninos" && ficha.categoria !== "diamante" && ficha.mueble !== "multimarca") {
        return { cuenta: false, motivo: "apilado-no-valido" }
      }
      return { cuenta: true, motivo: "criterio" }
    default:
      return { cuenta: false, motivo: "apilado-no-valido" }
  }
}

function evaluarEntrepano(plan: EntrepanoPlan, obs: EntrepanoObservado | undefined, ficha: FichaPDV): ResultadoEntrepano {
  const marcas: Marca[] = []
  const minimos = Object.entries(plan.minimos) as [Grupo, number][]

  if (!obs || !obs.visible) {
    marcas.push({ tipo: "no-visible", texto: "El entrepaño no aparece en las fotos: no visible ≠ ausente" })
    return {
      plan,
      observado: obs,
      visible: false,
      cajas: [],
      grupos: minimos.map(([grupo, minimo]) => ({
        grupo, nombre: GRUPOS[grupo].nombre, caras: 0, minimo, cumple: false, margen: -minimo, revisar: true, evaluado: false,
      })),
      diff: [],
      huecosCm: 0,
      marcas,
    }
  }

  const cajas: CajaEvaluada[] = []
  let huecosCm = 0
  obs.columnas.forEach((col: ColumnaObservada, ci) => {
    if ("hueco" in col) {
      huecosCm += col.hueco
      return
    }
    col.forEach((item, nivel) => {
      const c = clase(item.sku)
      const { cuenta, motivo } = evaluarCaja(item, nivel, ficha)
      const grupoDelPlan = c.grupo !== null && c.grupo in plan.minimos
      cajas.push({
        item,
        columna: ci,
        nivel,
        cuenta: cuenta && grupoDelPlan,
        motivo: cuenta && c.grupo !== null && !grupoDelPlan ? "fuera-de-entrepano" : motivo,
        grupo: c.grupo,
        dudosa: item.confianza < UMBRAL_CONFIANZA,
      })
    })
  })

  const grupos: ResultadoGrupo[] = minimos.map(([grupo, minimo]) => {
    const caras = cajas.filter((x) => x.cuenta && x.grupo === grupo).length
    const margen = caras - minimo
    return {
      grupo,
      nombre: GRUPOS[grupo].nombre,
      caras,
      minimo,
      cumple: caras >= minimo,
      margen,
      revisar: Math.abs(margen) <= 1,
      evaluado: true,
    }
  })

  for (const g of grupos) {
    if (!g.cumple) marcas.push({ tipo: "riesgo", texto: `${g.nombre}: ${g.caras} de ${g.minimo} caras` })
    else if (g.margen === 0) marcas.push({ tipo: "riesgo", texto: `${g.nombre} cumple justo en el mínimo` })
  }
  for (const x of cajas) {
    const nombre = clase(x.item.sku).nombre
    if (x.motivo === "intruso") marcas.push({ tipo: "intruso", texto: `Producto no Haleon en la columna ${x.columna + 1}` })
    if (x.motivo === "no-identificable") marcas.push({ tipo: "duda", texto: `Caja no identificable en la columna ${x.columna + 1}` })
    if (x.dudosa && x.cuenta) marcas.push({ tipo: "duda", texto: `${nombre}: confianza baja (${x.item.confianza.toFixed(2).replace(".", ",")})` })
    if (x.motivo === "criterio") marcas.push({ tipo: "criterio", texto: `${nombre} apilado: regla de criterio, la decide el auditor` })
    if (x.motivo === "discrepancia") marcas.push({ tipo: "supuesto", texto: `${nombre} apilado sin cubo: se cuenta por la discrepancia D6` })
    if (x.motivo === "exhibidor") marcas.push({ tipo: "supuesto", texto: "Exhibidor de Espalda y Cuello contado como cara (supuesto D4)" })
    if (x.motivo === "fuera-de-entrepano") marcas.push({ tipo: "fuera", texto: `${nombre} está fuera de su entrepaño: no suma aquí` })
    if (x.motivo === "apilado-sin-cubo") marcas.push({ tipo: "riesgo", texto: `${nombre} apilado sin cubo: no cuenta` })
    if (x.motivo === "parado-no-permitido") marcas.push({ tipo: "riesgo", texto: `${nombre} parado: solo Voltaren y Sensodyne pueden ir parados` })
  }

  return {
    plan,
    observado: obs,
    visible: true,
    cajas,
    grupos,
    diff: alinear(plan.columnas, obs.columnas),
    huecosCm,
    marcas,
  }
}

export function evaluarMedicion(medicion: Medicion, ficha: FichaPDV): ResultadoMedicion {
  const planograma = planogramaPara(ficha.categoria, ficha.region, ficha.cubo, ficha.mueble)
  const entrepanos = (planograma?.entrepanos ?? []).map((plan) =>
    evaluarEntrepano(plan, medicion.entrepanos.find((o) => o.riel === plan.riel), ficha)
  )
  const grupos = entrepanos.flatMap((e) => e.grupos)
  const gruposCumplen = grupos.filter((g) => g.cumple).length
  const gruposSinEvaluar = grupos.filter((g) => !g.evaluado).length
  const marcas = entrepanos.flatMap((e) => e.marcas)
  return {
    medicion,
    ficha,
    planograma,
    entrepanos,
    gruposTotal: grupos.length,
    gruposCumplen,
    gruposBajoMinimo: grupos.filter((g) => g.evaluado && !g.cumple),
    gruposSinEvaluar,
    completa: gruposSinEvaluar === 0,
    puntaje: grupos.length ? Math.round((gruposCumplen / grupos.length) * 50) : 0,
    marcas,
    intrusos: marcas.filter((m) => m.tipo === "intruso").length,
  }
}
