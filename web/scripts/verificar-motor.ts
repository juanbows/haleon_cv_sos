// Verifica el motor de reglas contra el propio Plan Victoria:
//   1. Cada planograma, observado tal cual, debe cumplir todos sus mínimos y alinearse consigo mismo.
//   2. Resumen de las mediciones de demostración.
// Uso: npm run verificar
import { PLANOGRAMAS } from "../src/domain/planogramas"
import { evaluarMedicion } from "../src/domain/reglas"
import { RESULTADOS } from "../src/domain/mediciones"
import type { FichaPDV, Medicion } from "../src/domain/tipos"

console.log("== 1. Planogramas perfectos deben cumplir todos sus mínimos")
let errores = 0
for (const p of PLANOGRAMAS) {
  const ficha: FichaPDV = {
    id: "x", nombre: "x", ciudad: "", barrio: "",
    region: p.region === "costa" ? "costa" : "resto",
    categoria: p.categoria, cubo: p.cubo, mueble: p.mueble,
  }
  const m: Medicion = {
    id: "x", pdv: "x", mes: "", fecha: "", fotos: 1, historial: [],
    entrepanos: p.entrepanos.map((e) => ({
      riel: e.riel,
      visible: true,
      columnas: e.columnas.map((c) => c.map((i) => ({ sku: i.sku, parado: i.parado, confianza: 0.95 }))),
    })),
  }
  const r = evaluarMedicion(m, ficha)
  const fallan = r.entrepanos.flatMap((e) =>
    e.grupos.filter((g) => !g.cumple).map((g) => `E${e.plan.prioridad} ${g.nombre} ${g.caras}/${g.minimo}`),
  )
  const supuestos = [
    ...new Set(r.marcas.filter((x) => x.tipo === "supuesto" || x.tipo === "criterio").map((x) => x.texto.split(":")[0])),
  ]
  const diffMalo = r.entrepanos.flatMap((e) => e.diff.filter((f) => f.tipo !== "igual")).length
  console.log(
    `${fallan.length ? "✗" : "✓"} ${p.clave.padEnd(40)} grupos ${r.gruposCumplen}/${r.gruposTotal}  diff≠igual:${diffMalo}  ${fallan.join(" | ")}  ${supuestos.length ? "[" + supuestos.join("; ") + "]" : ""}`,
  )
  if (fallan.length || diffMalo) errores++
}
console.log(errores ? `\n${errores} planogramas con problemas` : "\nTodos los planogramas cumplen sus mínimos y se alinean consigo mismos")

console.log("\n== 2. Mediciones de demostración")
let bajo = 0
let pdvBajo = 0
let intrusos = 0
for (const r of RESULTADOS) {
  const b = r.gruposBajoMinimo.map((g) => `${g.nombre} ${g.caras}/${g.minimo}`)
  bajo += b.length
  if (b.length) pdvBajo++
  intrusos += r.intrusos
  const tipos = r.entrepanos.flatMap((e) => e.diff.map((f) => f.tipo)).filter((t) => t !== "igual")
  console.log(
    `${r.ficha.id.padEnd(14)} ${r.ficha.categoria.padEnd(9)} ${String(r.puntaje).padStart(2)}/50 ${r.completa ? "" : "(incompleta) "}cumplen ${r.gruposCumplen}/${r.gruposTotal}  intrusos ${r.intrusos}  bajo: ${b.join(", ") || "—"}  diff: ${[...new Set(tipos)].join(",") || "—"}`,
  )
}
console.log(`\nTotal grupos bajo mínimo: ${bajo} en ${pdvBajo} droguerías · intrusos: ${intrusos}`)

process.exit(errores ? 1 : 0)
