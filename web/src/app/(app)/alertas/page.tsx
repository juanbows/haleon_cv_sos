import type { Metadata } from "next"

import { Verificacion } from "@/components/alertas/verificacion"
import { Encabezado } from "@/components/shell/encabezado"
import { construirAlertas } from "@/domain/alertas"

export const metadata: Metadata = { title: "Alertas" }

export default function Alertas() {
  const alertas = construirAlertas()
  const intrusos = alertas.filter((a) => a.tipo === "intruso").length
  const dudas = alertas.length - intrusos
  return (
    <div className="flex flex-col">
      <Encabezado
        ceja={`Verificación · ${intrusos} ${intrusos === 1 ? "producto no Haleon" : "productos no Haleon"} · ${dudas} ${dudas === 1 ? "caja no identificable" : "cajas no identificables"}`}
        titulo="Alertas por verificar"
      />
      <Verificacion alertas={alertas} />
    </div>
  )
}
