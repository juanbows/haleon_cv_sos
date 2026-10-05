"use client"

import type { ReactNode } from "react"

import { RollingNumber } from "@/components/ui/rolling-number"
import { TextureCard } from "@/components/ui/texture-card"

const es = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 })

export function Kpi({
  etiqueta,
  valor,
  sufijo,
  decimales = 0,
  pie,
}: {
  etiqueta: string
  valor: number
  sufijo?: string
  decimales?: number
  pie?: ReactNode
}) {
  return (
    <TextureCard className="bg-white">
      <div className="flex flex-col gap-1.5 px-4 py-3.5">
        <span className="micro text-ink-500">{etiqueta}</span>
        <span className="cifra text-ink-950 text-[28px] leading-8 font-semibold">
          <RollingNumber value={valor} precision={decimales} format={(n) => es.format(n)} />
          {sufijo && <span className="text-ink-500 text-[16px] font-normal">{sufijo}</span>}
        </span>
        {pie && <span className="text-ink-500 text-[12px]">{pie}</span>}
      </div>
    </TextureCard>
  )
}
