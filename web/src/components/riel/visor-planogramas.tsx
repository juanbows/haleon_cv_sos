"use client"

import { useState } from "react"

import { CATEGORIAS, CUBOS, DISCREPANCIAS, GRUPOS, REGIONES, REGLAS_APILADO_TEXTO, RIELES } from "@/domain/catalogo"
import { planogramaPara } from "@/domain/planogramas"
import type { Categoria, Grupo, Region, VarianteCubo } from "@/domain/tipos"
import { cn } from "@/lib/utils"

import { TituloSeccion } from "@/components/shell/encabezado"
import { GlifoCategoria } from "./glifos"
import { LienzoPlanograma } from "./lienzo-gondola"

function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  deshabilitado,
  nota,
}: {
  etiqueta: string
  opciones: { valor: T; texto: React.ReactNode; deshabilitada?: boolean }[]
  valor: T
  onCambio: (v: T) => void
  deshabilitado?: boolean
  nota?: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="micro text-ink-500">{etiqueta}</span>
      <div className={cn("border-ink-100 flex w-max rounded-sm border bg-white p-0.5", deshabilitado && "opacity-50")} role="radiogroup" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={valor === o.valor}
            disabled={deshabilitado || o.deshabilitada}
            onClick={() => onCambio(o.valor)}
            className={cn(
              "rounded-[3px] px-3 py-1.5 text-[12px] transition-colors disabled:cursor-not-allowed",
              valor === o.valor ? "bg-ink-950 text-white" : "text-ink-500 hover:text-ink-950 disabled:hover:text-ink-500"
            )}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {nota && <span className="text-ink-500 text-[11px]">{nota}</span>}
    </div>
  )
}

export function VisorPlanogramas({
  inicial,
}: {
  inicial: { categoria: Categoria; region: Region; cubo: VarianteCubo }
}) {
  const [categoria, setCategoria] = useState<Categoria>(inicial.categoria)
  const [region, setRegion] = useState<Region>(inicial.region)
  const [cubo, setCubo] = useState<VarianteCubo>(inicial.cubo)
  const sinRegion = categoria === "plata" || categoria === "bronce"
  const sinCubo = categoria === "bronce"
  const plan = planogramaPara(categoria, region, sinCubo ? "sin-cubo" : cubo, "gondola")

  return (
    <div className="flex flex-col gap-6 px-4 sm:px-8 pb-10">
      <div className="flex flex-wrap items-start gap-6">
        <Segmentos
          etiqueta="Categoría"
          valor={categoria}
          onCambio={setCategoria}
          opciones={(Object.keys(CATEGORIAS) as Categoria[]).map((c) => ({ valor: c, texto: CATEGORIAS[c].nombre }))}
        />
        <Segmentos
          etiqueta="Región"
          valor={region}
          onCambio={setRegion}
          deshabilitado={sinRegion}
          nota={sinRegion ? "Plata y Bronce aplican a todo el país" : undefined}
          opciones={(Object.keys(REGIONES) as Region[]).map((r) => ({ valor: r, texto: REGIONES[r] }))}
        />
        <Segmentos
          etiqueta="Cubo"
          valor={sinCubo ? "sin-cubo" : cubo}
          onCambio={setCubo}
          deshabilitado={sinCubo}
          nota={sinCubo ? "Bronce no tiene variante con cubo" : "Vigente desde julio 2026"}
          opciones={(Object.keys(CUBOS) as VarianteCubo[]).map((c) => ({ valor: c, texto: CUBOS[c] }))}
        />
        <Segmentos
          etiqueta="Mueble"
          valor="gondola"
          onCambio={() => {}}
          nota="Multimarca: pendiente de transcripción detallada"
          opciones={[
            { valor: "gondola", texto: "Góndola" },
            { valor: "multimarca", texto: "Multimarca", deshabilitada: true },
          ]}
        />
      </div>

      {plan && (
        <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[1fr_380px]">
          <section>
            <TituloSeccion extra={<GlifoCategoria categoria={categoria} />}>
              Planograma {plan.clave.replaceAll("/", " · ")}
            </TituloSeccion>
            <div className="flex flex-col gap-4">
              {plan.entrepanos.map((e) => (
                <article key={e.prioridad} className="border-ink-100 overflow-hidden rounded-md border bg-white">
                  <header className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3">
                    <span className="flex items-baseline gap-2">
                      <span className="expandido text-[15px] font-extrabold">E{e.prioridad}</span>
                      <span className="text-[13px] font-semibold">{RIELES[e.riel].tipo}</span>
                      <span className="text-ink-500 text-[12px]">riel «{RIELES[e.riel].nombre}»</span>
                    </span>
                    <span className="text-ink-500 text-[12px]">{e.columnas.length} posiciones de izquierda a derecha</span>
                  </header>
                  <div className="bg-ink-950 mx-4 mt-3 rounded-[4px] px-4 pt-4 pb-2">
                    <LienzoPlanograma columnas={e.columnas} />
                    <div className="bg-haleon mt-1.5 h-[4px] rounded-[2px]" />
                    <span className="micro text-haleon mt-1 block text-[10px]">Riel · {RIELES[e.riel].nombre}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 px-4 py-3">
                    {(Object.entries(e.minimos) as [Grupo, number][]).map(([g, m]) => (
                      <span key={g} className="border-ink-100 flex items-center gap-2 rounded-full border px-2.5 py-1 text-[12px]">
                        <span className="size-2 rounded-[2px]" style={{ background: GRUPOS[g].color }} />
                        {GRUPOS[g].nombre}
                        <span className="cifra font-semibold">≥ {m}</span>
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <aside className="flex flex-col gap-6">
            <section>
              <TituloSeccion>Reglas de conteo</TituloSeccion>
              <ul className="border-ink-100 divide-ink-100 flex flex-col divide-y rounded-md border bg-white">
                {REGLAS_APILADO_TEXTO.map((r) => (
                  <li key={r.regla} className="flex flex-col gap-0.5 px-4 py-2.5">
                    <span className="text-[12px] font-semibold">{r.regla}</span>
                    <span className="text-ink-500 text-[12px] leading-[17px]">{r.detalle}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <TituloSeccion>Discrepancias del documento</TituloSeccion>
              <ul className="border-ink-100 divide-ink-100 flex flex-col divide-y rounded-md border bg-white">
                {DISCREPANCIAS.map((d) => (
                  <li key={d.id} className="flex gap-3 px-4 py-2.5">
                    <span className="cifra text-aviso-700 text-[12px] font-semibold">{d.id}</span>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-[12px] leading-[17px]">{d.texto}</span>
                      <span className="text-ink-500 text-[11px]">Supuesto: {d.supuesto}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <p className="text-ink-500 text-[11px] leading-4">
              Transcrito de <em>AV Plan Victoria SWAT 3, julio 2026</em>. El entrepaño de Cuidado Oral (Sensodyne, Corega) y el de Today
              se tratan como exhibiciones aparte y aún no se modelan aquí.
            </p>
          </aside>
        </div>
      )}
    </div>
  )
}
