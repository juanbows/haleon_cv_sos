// Evalúa cajas sueltas con la regla de caras válidas del motor (evaluarCaja), sin copiarla.
// La usa el banco de pruebas del modelo (ml/experimentos/e7_caras.py, PRUEBAS_MODELO §9).
//
// Entrada (stdin): JSON con una lista de { id, sku, nivel, parado, fondo, categoria, cubo? }.
// Salida (stdout): JSON con una lista de { id, cuenta, motivo }, en el mismo orden.
// Ficha usada: la categoría de cada caja, resto del país, góndola y sin cubo salvo que se indique.
//
// Uso: npx tsx scripts/evaluar-cajas.ts < cajas.json
import { evaluarCaja } from "../src/domain/reglas"
import type { Categoria, FichaPDV, SkuId, VarianteCubo } from "../src/domain/tipos"

interface Entrada {
  id: string
  sku: SkuId
  nivel: number
  parado?: boolean
  fondo?: boolean
  categoria: Categoria
  cubo?: VarianteCubo
}

let texto = ""
process.stdin.setEncoding("utf8")
process.stdin.on("data", (parte) => (texto += parte))
process.stdin.on("end", () => {
  const entradas: Entrada[] = JSON.parse(texto)
  const salida = entradas.map((e) => {
    const ficha: FichaPDV = {
      id: "banco", nombre: "banco", ciudad: "", barrio: "",
      region: "resto", categoria: e.categoria, cubo: e.cubo ?? "sin-cubo", mueble: "gondola",
    }
    const r = evaluarCaja({ sku: e.sku, confianza: 1, parado: e.parado, fondo: e.fondo }, e.nivel, ficha)
    return { id: e.id, ...r }
  })
  process.stdout.write(JSON.stringify(salida))
})
