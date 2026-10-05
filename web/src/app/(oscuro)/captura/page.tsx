import type { Metadata } from "next"

import { CapturaGuiada } from "@/components/captura/captura-guiada"
import { planogramaPara } from "@/domain/planogramas"

export const metadata: Metadata = { title: "Captura guiada" }

export default function Captura() {
  const plan = planogramaPara("diamante", "resto", "cubo-advitabs", "gondola")!
  return <CapturaGuiada plan={plan} />
}
