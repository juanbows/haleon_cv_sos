import type { Metadata } from "next"
import { connection } from "next/server"

import { NuevaMedicion, type MesMedicion } from "@/components/medicion/nueva-medicion"
import { Encabezado } from "@/components/shell/encabezado"
import { DROGUERIAS } from "@/domain/droguerias"
import { RESULTADOS } from "@/domain/mediciones"

export const metadata: Metadata = { title: "Nueva medición" }

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"]

/** El mes en curso y los dos anteriores: una medición se carga dentro del mes o poco después. */
function mesesRecientes(hoy: Date): MesMedicion[] {
  return [0, 1, 2].map((k) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - k, 1)
    return { valor: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, texto: `${MESES[d.getMonth()]} ${d.getFullYear()}` }
  })
}

export default async function NuevaMedicionPage() {
  // Los meses dependen de la fecha de hoy: la página se arma en cada visita, no al compilar.
  await connection()
  return (
    <div className="flex flex-col">
      <Encabezado ceja="Seguimiento mensual · fotos por sección" titulo="Nueva medición" />
      <NuevaMedicion droguerias={DROGUERIAS} resultados={RESULTADOS} meses={mesesRecientes(new Date())} />
    </div>
  )
}
