"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { CATEGORIAS, REGIONES } from "@/domain/catalogo"
import type { ResultadoMedicion } from "@/domain/reglas"
import type { Categoria } from "@/domain/tipos"
import { fmt } from "@/lib/formato"
import { cn } from "@/lib/utils"

import { GlifoCategoria, GlifoGondola, MedidorExhibicion } from "./glifos"

const FILTROS: (Categoria | "todas")[] = ["todas", "diamante", "oro", "plata", "bronce"]

export function TablaDroguerias({ resultados }: { resultados: ResultadoMedicion[] }) {
  const [filtro, setFiltro] = useState<Categoria | "todas">("todas")
  const filas = resultados
    .filter((r) => filtro === "todas" || r.ficha.categoria === filtro)
    .sort((a, b) => a.puntaje - b.puntaje || b.intrusos - a.intrusos)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por categoría">
        {FILTROS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFiltro(f)}
            aria-pressed={filtro === f}
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] transition-colors",
              filtro === f ? "bg-ink-950 border-ink-950 text-white" : "border-ink-100 text-ink-500 hover:text-ink-950 bg-white"
            )}
          >
            {f === "todas" ? "Todas" : CATEGORIAS[f].nombre}
          </button>
        ))}
      </div>

      <div className="border-ink-100 overflow-hidden rounded-md border bg-white">
        <div className="border-ink-100 text-ink-500 hidden grid-cols-[28px_2fr_1.1fr_1.1fr_1.6fr_1.3fr_0.6fr_0.8fr] items-center gap-3 border-b px-4 py-2.5 xl:grid">
          <span />
          <span className="micro">Droguería</span>
          <span className="micro">Región</span>
          <span className="micro">Categoría</span>
          <span className="micro">Exhibición</span>
          <span className="micro">Bajo mínimo</span>
          <span className="micro">Alertas</span>
          <span className="micro">Medición</span>
        </div>
        {filas.map((r) => {
          const bajo = r.gruposBajoMinimo
          return (
            <Link
              key={r.medicion.id}
              href={`/analisis/${r.medicion.id}`}
              className="border-ink-100 hover:bg-paper group block border-b px-4 py-3 transition-colors last:border-b-0 xl:grid xl:grid-cols-[28px_2fr_1.1fr_1.1fr_1.6fr_1.3fr_0.6fr_0.8fr] xl:items-center xl:gap-3 xl:py-2.5"
            >
              {/* Teléfono: la fila se vuelve una tarjeta compacta con los mismos datos. */}
              <div className="flex flex-col gap-2.5 xl:hidden">
                <div className="flex items-start gap-3">
                  <GlifoGondola resultado={r} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13px] font-semibold">{r.ficha.nombre}</span>
                    <span className="text-ink-500 text-[12px]">
                      {r.ficha.ciudad} · {REGIONES[r.ficha.region]}
                    </span>
                  </span>
                  <GlifoCategoria categoria={r.ficha.categoria} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <span className="flex flex-col gap-0.5">
                    <MedidorExhibicion puntaje={r.puntaje} completa={r.completa} ancho={64} />
                    {!r.completa && <span className="micro text-ink-500 text-[9px]">Incompleta · entrepaño no visible</span>}
                  </span>
                  <span className="flex items-center gap-3 text-[12px]">
                    {bajo.length > 0 && (
                      <span className="text-aviso-700">
                        {bajo.length} · {bajo[0].nombre.replace("Total ", "")}
                      </span>
                    )}
                    {r.intrusos > 0 && (
                      <span className="text-alerta-700 font-semibold">
                        {r.intrusos} {r.intrusos === 1 ? "alerta" : "alertas"}
                      </span>
                    )}
                    <span className="text-ink-500">{fmt.fecha(r.medicion.fecha)}</span>
                  </span>
                </div>
              </div>

              <div className="hidden xl:contents">
                <GlifoGondola resultado={r} />
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-1 truncate text-[13px] font-semibold">
                    {r.ficha.nombre}
                    <ArrowUpRight className="text-ink-300 size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className="text-ink-500 text-[12px]">{r.ficha.ciudad}</span>
                </span>
                <span className="text-ink-500 text-[12px]">{REGIONES[r.ficha.region]}</span>
                <GlifoCategoria categoria={r.ficha.categoria} />
                <span className="flex flex-col gap-0.5">
                  <MedidorExhibicion puntaje={r.puntaje} completa={r.completa} ancho={64} />
                  {!r.completa && <span className="micro text-ink-500 text-[9px]">Incompleta · entrepaño no visible</span>}
                </span>
                <span className="text-[12px]">
                  {bajo.length === 0 ? (
                    <span className="text-ink-500">—</span>
                  ) : (
                    <span className="text-aviso-700">
                      {bajo.length} · {bajo[0].nombre.replace("Total ", "")}
                    </span>
                  )}
                </span>
                <span className={cn("cifra text-[12px]", r.intrusos ? "text-alerta-700 font-semibold" : "text-ink-500")}>
                  {r.intrusos}
                </span>
                <span className="text-ink-500 text-[12px]">{fmt.fecha(r.medicion.fecha)}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
