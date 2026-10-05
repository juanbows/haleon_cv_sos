import type { Metadata } from "next"

import { NuevaMedicion } from "@/components/medicion/nueva-medicion"
import { Encabezado } from "@/components/shell/encabezado"
import { DROGUERIAS } from "@/domain/droguerias"
import { RESULTADOS } from "@/domain/mediciones"

export const metadata: Metadata = { title: "Nueva medición" }

export default function NuevaMedicionPage() {
  return (
    <div className="flex flex-col">
      <Encabezado ceja="Carga y validación de fotos" titulo="Nueva medición" />
      <NuevaMedicion droguerias={DROGUERIAS} resultados={RESULTADOS} />
    </div>
  )
}
