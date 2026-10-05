const numero = new Intl.NumberFormat("es-CO")
const decimal = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dos = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 })
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

export const fmt = {
  n: (v: number) => numero.format(v),
  d1: (v: number) => decimal.format(v),
  d2: (v: number) => dos.format(v),
  pct: (v: number) => `${numero.format(Math.round(v))} %`,
  cop: (v: number) => pesos.format(v),
  fecha: (iso: string) => {
    const [, m, d] = iso.split("-").map(Number)
    return `${d} ${MESES[m - 1]}`
  },
  signo: (v: number) => (v > 0 ? `+${numero.format(v)}` : numero.format(v)),
}
