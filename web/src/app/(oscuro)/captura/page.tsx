import type { Metadata } from "next"

import { CapturaGuiada } from "@/components/captura/captura-guiada"
import { drogueria } from "@/domain/droguerias"
import { planogramaPara } from "@/domain/planogramas"

export const metadata: Metadata = { title: "Captura guiada" }

export default function Captura() {
  // Datos de demostración: la droguería de ejemplo y su ficha deciden las guías y el nombre de las fotos.
  const ficha = drogueria("san-rafael")!
  const plan = planogramaPara(ficha.categoria, ficha.region, ficha.cubo, ficha.mueble)!
  return <CapturaGuiada plan={plan} ficha={ficha} />
}
