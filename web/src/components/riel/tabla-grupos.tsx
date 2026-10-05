"use client"

import { GRUPOS } from "@/domain/catalogo"
import type { ResultadoGrupo } from "@/domain/reglas"
import type { Grupo } from "@/domain/tipos"
import { cn } from "@/lib/utils"

import { Chip } from "./glifos"

export function TablaGrupos({
  grupos,
  resaltar,
  onResaltar,
}: {
  grupos: ResultadoGrupo[]
  resaltar?: Grupo | null
  onResaltar?: (g: Grupo | null) => void
}) {
  return (
    <div className="border-ink-800 overflow-hidden rounded-md border">
      <div className="border-ink-800 grid grid-cols-[1.6fr_1.4fr_0.9fr] gap-3 border-b px-3.5 py-2">
        <span className="micro text-ink-300">Grupo</span>
        <span className="micro text-ink-300">Caras / mínimo</span>
        <span className="micro text-ink-300">Dictamen</span>
      </div>
      {grupos.map((g) => {
        const max = Math.max(g.minimo, g.caras, 1)
        return (
          <div
            key={g.grupo}
            onMouseEnter={() => onResaltar?.(g.grupo)}
            onMouseLeave={() => onResaltar?.(null)}
            className={cn(
              "border-ink-800 grid grid-cols-[1.6fr_1.4fr_0.9fr] items-center gap-3 border-b px-3.5 py-2 transition-colors last:border-b-0",
              resaltar === g.grupo && "bg-efi-cyan/10"
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2 shrink-0 rounded-[2px]" style={{ background: GRUPOS[g.grupo].color }} />
              <span className="truncate text-[12px] text-white">{g.nombre}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="bg-ink-800 relative h-1.5 flex-1 overflow-hidden rounded-[2px]">
                <span
                  className={cn("absolute inset-y-0 left-0", !g.evaluado ? "tramado text-ink-500" : g.cumple ? "bg-haleon" : "bg-aviso")}
                  style={{ width: `${(g.caras / max) * 100}%` }}
                />
                <span className="absolute inset-y-[-2px] w-px bg-white/70" style={{ left: `${(g.minimo / max) * 100}%` }} title="Mínimo" />
              </span>
              <span className="cifra w-12 text-right text-[12px] text-white">
                {g.evaluado ? g.caras : "—"}
                <span className="text-ink-300"> / {g.minimo}</span>
              </span>
            </span>
            <span>
              {!g.evaluado ? (
                <Chip tono="neutro">No visible</Chip>
              ) : !g.cumple ? (
                <Chip tono="aviso">Falta {g.minimo - g.caras}</Chip>
              ) : g.margen === 0 ? (
                <Chip tono="ok" className="ring-aviso ring-2">Justo</Chip>
              ) : (
                <Chip tono="ok">Cumple</Chip>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
