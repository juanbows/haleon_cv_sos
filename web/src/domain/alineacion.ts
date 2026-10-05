import { clase } from "./catalogo"
import type { ColumnaObservada, ColumnaPlan, SkuId } from "./tipos"

export type TipoFila =
  | "igual"
  | "pila-distinta"
  | "faltante"
  | "sustitucion"
  | "desorden"
  | "adicional"
  | "intruso"
  | "hueco"
  | "duda"

export interface FilaDiff {
  plan?: ColumnaPlan
  obs?: ColumnaObservada
  tipo: TipoFila
}

function base(col: ColumnaObservada): SkuId | "HUECO" {
  return "hueco" in col ? "HUECO" : col[0].sku
}

function firmaObs(col: ColumnaObservada): string {
  return "hueco" in col ? "HUECO" : col.map((i) => i.sku).join("+")
}

function firmaPlan(col: ColumnaPlan): string {
  return col.map((i) => i.sku).join("+")
}

function puntaje(p: ColumnaPlan, o: ColumnaObservada): number {
  const b = base(o)
  if (b === "HUECO") return -2
  if (b === p[0].sku) return 3
  const gp = clase(p[0].sku).grupo
  const go = clase(b).grupo
  return gp && gp === go ? 1 : -1
}

const GAP = -2

/**
 * Needleman-Wunsch sobre columnas (no sobre cajas sueltas): una columna es una pila
 * vertical, así los apilados no rompen la secuencia. PLANTEAMIENTO §4.1.3.
 */
export function alinear(plan: ColumnaPlan[], obs: ColumnaObservada[]): FilaDiff[] {
  const n = plan.length
  const m = obs.length
  const s: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0))
  for (let i = 1; i <= n; i++) s[i][0] = i * GAP
  for (let j = 1; j <= m; j++) s[0][j] = j * GAP
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      s[i][j] = Math.max(
        s[i - 1][j - 1] + puntaje(plan[i - 1], obs[j - 1]),
        s[i - 1][j] + GAP,
        s[i][j - 1] + GAP
      )
    }
  }

  const filas: FilaDiff[] = []
  let i = n
  let j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && s[i][j] === s[i - 1][j - 1] + puntaje(plan[i - 1], obs[j - 1])) {
      filas.push(clasificarPar(plan[i - 1], obs[j - 1]))
      i--
      j--
    } else if (i > 0 && s[i][j] === s[i - 1][j] + GAP) {
      filas.push({ plan: plan[i - 1], tipo: "faltante" })
      i--
    } else {
      filas.push(clasificarSobrante(obs[j - 1]))
      j--
    }
  }
  filas.reverse()
  return marcarDesorden(filas)
}

function clasificarPar(p: ColumnaPlan, o: ColumnaObservada): FilaDiff {
  const b = base(o)
  if (b === "HUECO") return { plan: p, obs: o, tipo: "hueco" }
  const tipoClase = clase(b).tipo
  if (tipoClase === "no-haleon") return { plan: p, obs: o, tipo: "intruso" }
  if (tipoClase === "desconocido") return { plan: p, obs: o, tipo: "duda" }
  if (b !== p[0].sku) return { plan: p, obs: o, tipo: "sustitucion" }
  return { plan: p, obs: o, tipo: firmaPlan(p) === firmaObs(o) ? "igual" : "pila-distinta" }
}

function clasificarSobrante(o: ColumnaObservada): FilaDiff {
  const b = base(o)
  if (b === "HUECO") return { obs: o, tipo: "hueco" }
  const tipoClase = clase(b).tipo
  if (tipoClase === "no-haleon") return { obs: o, tipo: "intruso" }
  if (tipoClase === "desconocido") return { obs: o, tipo: "duda" }
  return { obs: o, tipo: "adicional" }
}

/** Un producto que "falta" en un lugar y "sobra" en otro no falta: está fuera de orden. */
function marcarDesorden(filas: FilaDiff[]): FilaDiff[] {
  const sobrantes = new Map<SkuId, number[]>()
  filas.forEach((f, idx) => {
    if ((f.tipo === "adicional" || f.tipo === "sustitucion") && f.obs && !("hueco" in f.obs)) {
      const sku = f.obs[0].sku
      sobrantes.set(sku, [...(sobrantes.get(sku) ?? []), idx])
    }
  })
  for (const f of filas) {
    if ((f.tipo === "faltante" || f.tipo === "sustitucion") && f.plan) {
      const disponibles = sobrantes.get(f.plan[0].sku)
      if (disponibles?.length) {
        const otro = disponibles.shift()!
        if (filas[otro].tipo === "adicional") filas[otro].tipo = "desorden"
        if (f.tipo === "faltante") f.tipo = "desorden"
      }
    }
  }
  return filas
}
