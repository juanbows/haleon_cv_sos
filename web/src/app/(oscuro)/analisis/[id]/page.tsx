import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { VistaAnalisis } from "@/components/analisis/vista-analisis"
import { MEDICIONES, resultado } from "@/domain/mediciones"

export function generateStaticParams() {
  return MEDICIONES.map((m) => ({ id: m.id }))
}

export async function generateMetadata({ params }: PageProps<"/analisis/[id]">): Promise<Metadata> {
  const { id } = await params
  const r = resultado(id)
  return { title: r ? `Análisis · ${r.ficha.nombre}` : "Análisis" }
}

export default async function Analisis({ params, searchParams }: PageProps<"/analisis/[id]">) {
  const { id } = await params
  const { escaneo } = await searchParams
  const r = resultado(id)
  if (!r) notFound()
  return <VistaAnalisis resultado={r} escaneo={escaneo === "1"} />
}
