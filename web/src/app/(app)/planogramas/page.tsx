import type { Metadata } from "next"

import { Encabezado } from "@/components/shell/encabezado"
import { VisorPlanogramas } from "@/components/riel/visor-planogramas"
import { CATEGORIAS, CUBOS, REGIONES } from "@/domain/catalogo"
import type { Categoria, Region, VarianteCubo } from "@/domain/tipos"

export const metadata: Metadata = { title: "Planogramas" }

function valido<T extends string>(valor: string | string[] | undefined, permitidos: Record<T, unknown>, defecto: T): T {
  return typeof valor === "string" && valor in permitidos ? (valor as T) : defecto
}

export default async function Planogramas({ searchParams }: PageProps<"/planogramas">) {
  const sp = await searchParams
  const inicial = {
    categoria: valido<Categoria>(sp.categoria, CATEGORIAS, "diamante"),
    region: valido<Region>(sp.region, REGIONES, "resto"),
    cubo: valido<VarianteCubo>(sp.cubo, CUBOS, "sin-cubo"),
  }
  return (
    <div className="flex flex-col">
      <Encabezado ceja="Plan Victoria · edición SWAT 3, vigente desde julio 2026" titulo="Planogramas" />
      <VisorPlanogramas key={`${inicial.categoria}-${inicial.region}-${inicial.cubo}`} inicial={inicial} />
    </div>
  )
}
