import { DROGUERIAS } from "./droguerias"
import { planogramaPara } from "./planogramas"
import { evaluarMedicion, type ResultadoMedicion } from "./reglas"
import type { ColumnaObservada, EntrepanoObservado, ItemObservado, Medicion, SkuId, TipoRiel } from "./tipos"

/**
 * DATOS DE DEMOSTRACIÓN. No salen de un modelo: cada medición se construye aplicando
 * cambios al planograma de su PDV (quitar una cara, meter un intruso, desordenar…),
 * de modo que cada caso ejercita una regla o una falla de PLANTEAMIENTO §4.2.
 */

type Op =
  | { op: "quitar"; col: number }
  | { op: "quitarArriba"; col: number }
  | { op: "cambiar"; col: number; sku: SkuId; confianza?: number }
  | { op: "insertar"; col: number; sku?: SkuId; hueco?: number; confianza?: number }
  | { op: "mover"; de: number; a: number }
  | { op: "apilar"; col: number; sku: SkuId; fondo?: boolean }
  | { op: "confianza"; col: number; nivel?: number; valor: number }

interface Guion {
  pdv: string
  fecha: string
  fotos: number
  historial: number[]
  noVisibles?: TipoRiel[]
  cambios?: Partial<Record<TipoRiel, Op[]>>
}

const GUIONES: Guion[] = [
  {
    pdv: "san-rafael", fecha: "2026-09-24", fotos: 2, historial: [34, 38, 40, 44, 41],
    cambios: {
      "dolex-5x": [{ op: "quitar", col: 7 }],
      "fiebre-dolor": [{ op: "insertar", col: 10, sku: "UNK", confianza: 0.41 }],
      garganta: [{ op: "insertar", col: 5, sku: "NH", confianza: 0.94 }],
    },
  },
  {
    pdv: "la-colina", fecha: "2026-09-23", fotos: 1, historial: [46, 50, 50, 48, 50],
    cambios: {
      "dolex-5x": [{ op: "confianza", col: 4, valor: 0.66 }],
      "espalda-cuello": [{ op: "insertar", col: 7, sku: "TE", confianza: 0.9 }],
    },
  },
  {
    pdv: "el-prado", fecha: "2026-09-23", fotos: 2, historial: [40, 42, 46, 48, 46],
    cambios: {
      "espalda-cuello": [{ op: "insertar", col: 0, hueco: 25 }],
      "fiebre-dolor": [{ op: "quitar", col: 4 }, { op: "quitar", col: 3 }],
    },
  },
  {
    pdv: "central", fecha: "2026-09-22", fotos: 2, historial: [30, 33, 38, 36, 35],
    cambios: {
      "dolex-5x": [{ op: "quitar", col: 8 }, { op: "quitar", col: 5 }, { op: "mover", de: 3, a: 0 }],
      garganta: [{ op: "quitar", col: 6 }],
    },
  },
  {
    pdv: "bocagrande", fecha: "2026-09-21", fotos: 1, historial: [42, 44, 46, 44, 45],
    cambios: {
      "espalda-cuello": [{ op: "quitarArriba", col: 5 }],
    },
  },
  {
    pdv: "cabecera", fecha: "2026-09-20", fotos: 3, historial: [38, 36, 33, 30, 29],
    cambios: {
      "dolex-5x": [{ op: "quitar", col: 4 }, { op: "quitar", col: 3 }],
      "espalda-cuello": [{ op: "quitar", col: 1 }, { op: "apilar", col: 0, sku: "UL" }],
      "fiebre-dolor": [{ op: "insertar", col: 6, sku: "NH", confianza: 0.88 }],
      garganta: [{ op: "cambiar", col: 4, sku: "NH", confianza: 0.91 }],
    },
  },
  {
    pdv: "los-alamos", fecha: "2026-09-19", fotos: 1, historial: [44, 50, 50, 50, 50],
  },
  {
    pdv: "santa-fe", fecha: "2026-09-25", fotos: 1, historial: [48, 46, 50, 50, 50],
    noVisibles: ["multivitaminico"],
  },
  {
    pdv: "rodadero", fecha: "2026-09-22", fotos: 2, historial: [42, 45, 48, 50, 48],
    cambios: {
      "dolex-5x": [{ op: "confianza", col: 5, valor: 0.58 }],
    },
  },
  {
    pdv: "la-floresta", fecha: "2026-09-21", fotos: 2, historial: [44, 44, 42, 46, 44],
    cambios: {
      "espalda-cuello": [{ op: "apilar", col: 5, sku: "MX", fondo: true }],
      garganta: [{ op: "quitar", col: 8 }],
    },
  },
  {
    pdv: "ciudad-jardin", fecha: "2026-09-24", fotos: 1, historial: [40, 44, 48, 50, 50],
    cambios: {
      "espalda-cuello": [{ op: "apilar", col: 6, sku: "VO" }],
    },
  },
]

/** Confianza determinista entre 0,86 y 0,98 para que el render sea estable. */
function confianzaDe(semilla: string): number {
  let h = 0
  for (let i = 0; i < semilla.length; i++) h = (h * 31 + semilla.charCodeAt(i)) >>> 0
  return 0.86 + (h % 13) / 100
}

function aplicar(columnas: ColumnaObservada[], ops: Op[], semilla: string): ColumnaObservada[] {
  const cols = columnas.map((c) => ("hueco" in c ? { ...c } : c.map((i) => ({ ...i }))))
  for (const o of ops) {
    switch (o.op) {
      case "quitar":
        cols.splice(o.col, 1)
        break
      case "quitarArriba": {
        const c = cols[o.col]
        if (!("hueco" in c)) c.pop()
        break
      }
      case "cambiar":
        cols[o.col] = [{ sku: o.sku, confianza: o.confianza ?? confianzaDe(semilla + o.col) }]
        break
      case "insertar":
        cols.splice(o.col, 0, o.hueco ? { hueco: o.hueco } : [{ sku: o.sku!, confianza: o.confianza ?? 0.9 }])
        break
      case "mover": {
        const [c] = cols.splice(o.de, 1)
        cols.splice(o.a, 0, c)
        break
      }
      case "apilar": {
        const c = cols[o.col]
        if (!("hueco" in c)) c.push({ sku: o.sku, confianza: confianzaDe(semilla + "a" + o.col), fondo: o.fondo })
        break
      }
      case "confianza": {
        const c = cols[o.col]
        if (!("hueco" in c)) c[o.nivel ?? 0].confianza = o.valor
        break
      }
    }
  }
  return cols
}

function construir(g: Guion): Medicion {
  const ficha = DROGUERIAS.find((d) => d.id === g.pdv)!
  const plan = planogramaPara(ficha.categoria, ficha.region, ficha.cubo, ficha.mueble)!
  const entrepanos: EntrepanoObservado[] = plan.entrepanos.map((ent) => {
    const base: ColumnaObservada[] = ent.columnas.map((col, ci) =>
      col.map<ItemObservado>((item, ni) => ({
        sku: item.sku,
        parado: item.parado,
        confianza: confianzaDe(`${g.pdv}-${ent.riel}-${ci}-${ni}`),
      }))
    )
    return {
      riel: ent.riel,
      visible: !g.noVisibles?.includes(ent.riel),
      columnas: aplicar(base, g.cambios?.[ent.riel] ?? [], `${g.pdv}-${ent.riel}`),
    }
  })
  return {
    id: `${g.pdv}-2026-09`,
    pdv: g.pdv,
    mes: "2026-09",
    fecha: g.fecha,
    fotos: g.fotos,
    entrepanos,
    historial: g.historial,
  }
}

export const MEDICIONES: Medicion[] = GUIONES.map(construir)

export const RESULTADOS: ResultadoMedicion[] = MEDICIONES.map((m) =>
  evaluarMedicion(m, DROGUERIAS.find((d) => d.id === m.pdv)!)
)

export function resultado(id: string): ResultadoMedicion | undefined {
  return RESULTADOS.find((r) => r.medicion.id === id)
}

export function resultadoDePdv(pdv: string): ResultadoMedicion | undefined {
  return RESULTADOS.find((r) => r.medicion.pdv === pdv)
}

export const MESES_HISTORIAL = ["abr", "may", "jun", "jul", "ago", "sep"]
