import { RESULTADOS } from "./mediciones"
import type { ResultadoMedicion } from "./reglas"
import type { ItemObservado, SkuId } from "./tipos"

export interface Alerta {
  id: string
  tipo: "intruso" | "no-identificable"
  pdv: string
  pdvNombre: string
  ciudad: string
  fecha: string
  medicionId: string
  prioridad: number
  riel: string
  /** Posición 1-based de izquierda a derecha dentro del entrepaño. */
  posicion: number
  item: ItemObservado
  vecinoIzq?: SkuId
  vecinoDer?: SkuId
  /** Lo que el planograma esperaba en esa posición, si la alineación lo empareja con algo. */
  esperado?: SkuId
  /** Clase Haleon más parecida y su distancia en el espacio de embeddings (simulada). */
  parecido: SkuId
  distancia: number
}

/** Umbral de rechazo open-set (simulado). Por encima, la caja no se parece a ningún SKU de la galería. */
export const UMBRAL_DISTANCIA = 0.3

export function construirAlertas(resultados: ResultadoMedicion[] = RESULTADOS): Alerta[] {
  const lista: Alerta[] = []
  for (const r of resultados) {
    for (const e of r.entrepanos) {
      const cols = e.observado?.columnas ?? []
      // La k-ésima fila del diff con observación corresponde a la k-ésima columna observada.
      const esperadoPorColumna: (SkuId | undefined)[] = []
      for (const fila of e.diff) if (fila.obs) esperadoPorColumna.push(fila.plan?.[0].sku)

      for (const caja of e.cajas) {
        if (caja.motivo !== "intruso" && caja.motivo !== "no-identificable") continue
        const izq = cols[caja.columna - 1]
        const der = cols[caja.columna + 1]
        const vecinoIzq = izq && !("hueco" in izq) ? izq[0].sku : undefined
        const vecinoDer = der && !("hueco" in der) ? der[0].sku : undefined
        const esperado = esperadoPorColumna[caja.columna]
        lista.push({
          id: `${r.medicion.id}-E${e.plan.prioridad}-${caja.columna}`,
          tipo: caja.motivo === "intruso" ? "intruso" : "no-identificable",
          pdv: r.ficha.id,
          pdvNombre: r.ficha.nombre,
          ciudad: r.ficha.ciudad,
          fecha: r.medicion.fecha,
          medicionId: r.medicion.id,
          prioridad: e.plan.prioridad,
          riel: e.plan.riel,
          posicion: caja.columna + 1,
          item: caja.item,
          vecinoIzq,
          vecinoDer,
          esperado,
          parecido: esperado ?? vecinoDer ?? vecinoIzq ?? "RA",
          distancia: Math.round((0.3 + caja.item.confianza * 0.12) * 100) / 100,
        })
      }
    }
  }
  return lista.sort((a, b) => (a.tipo === b.tipo ? b.fecha.localeCompare(a.fecha) : a.tipo === "intruso" ? -1 : 1))
}
