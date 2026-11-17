"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertTriangle, CircleHelp, Eye, EyeOff, Info, Scale, ShieldAlert } from "lucide-react"

import { DirectionAwareTabs } from "@/components/ui/direction-aware-tabs"
import { Typewriter } from "@/components/ui/typewriter"
import { Chip, GlifoCategoria, MedidorExhibicion } from "@/components/riel/glifos"
import { LienzoGondola, type ModoLienzo } from "@/components/riel/lienzo-gondola"
import { TablaGrupos } from "@/components/riel/tabla-grupos"
import { CoBrand } from "@/components/shell/logo-slot"
import { CUBOS, REGIONES, RIELES } from "@/domain/catalogo"
import { MESES_HISTORIAL } from "@/domain/mediciones"
import type { Marca, ResultadoMedicion, TipoMarca } from "@/domain/reglas"
import type { Grupo } from "@/domain/tipos"
import { fmt } from "@/lib/formato"
import { cn } from "@/lib/utils"

const MODOS: { id: number; modo: ModoLienzo; label: string }[] = [
  { id: 0, modo: "maquina", label: "Vista máquina" },
  { id: 1, modo: "color", label: "Vista a color" },
  { id: 2, modo: "planograma", label: "Contra planograma" },
]

export function resumen(r: ResultadoMedicion): string {
  const visibles = r.entrepanos.filter((e) => e.visible)
  const cumplen = visibles.filter((e) => e.grupos.every((g) => g.cumple)).length
  const frases = [`${cumplen} de ${r.entrepanos.length} entrepaños cumplen.`]
  for (const e of r.entrepanos) {
    if (!e.visible) {
      frases.push(`E${e.plan.prioridad} no aparece en las fotos: hay que revisarlo, no darlo por ausente.`)
      continue
    }
    for (const g of e.grupos.filter((x) => !x.cumple)) {
      const falta = g.minimo - g.caras
      frases.push(`En E${e.plan.prioridad} ${falta === 1 ? "falta 1 cara" : `faltan ${falta} caras`} de ${g.nombre} (${g.caras} de ${g.minimo}).`)
    }
  }
  if (r.intrusos) {
    const donde = [...new Set(r.entrepanos.filter((e) => e.marcas.some((m) => m.tipo === "intruso")).map((e) => `E${e.plan.prioridad}`))]
    frases.push(`Hay ${r.intrusos === 1 ? "1 producto que no es" : `${r.intrusos} productos que no son`} Haleon en ${donde.join(" y ")}.`)
  }
  if (r.gruposBajoMinimo.length === 0 && r.completa && !r.intrusos) frases.push("Todos los grupos cumplen su mínimo.")
  return frases.join(" ")
}

const ICONOS: Record<TipoMarca, { icono: typeof Info; clase: string; nombre: string }> = {
  riesgo: { icono: AlertTriangle, clase: "text-aviso", nombre: "Mínimo" },
  intruso: { icono: ShieldAlert, clase: "text-alerta", nombre: "Intruso" },
  duda: { icono: CircleHelp, clase: "text-aviso", nombre: "Duda" },
  criterio: { icono: Scale, clase: "text-efi-cyan", nombre: "Criterio" },
  supuesto: { icono: Info, clase: "text-ink-300", nombre: "Supuesto" },
  "no-visible": { icono: EyeOff, clase: "text-ink-300", nombre: "No visible" },
  fuera: { icono: Info, clase: "text-ink-300", nombre: "Ubicación" },
}

function ListaMarcas({ marcas }: { marcas: Marca[] }) {
  if (marcas.length === 0) {
    return <p className="text-ink-300 text-[12px]">Nada para revisar en este entrepaño.</p>
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {marcas.map((m, i) => {
        const { icono: Icono, clase, nombre } = ICONOS[m.tipo]
        return (
          <li key={i} className="flex items-start gap-2 text-[12px] leading-[17px]">
            <Icono className={cn("mt-px size-3.5 shrink-0", clase)} strokeWidth={1.75} />
            <span className={cn("micro w-[68px] shrink-0 pt-px text-[9px]", clase)}>{nombre}</span>
            <span className="text-ink-100">{m.texto}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function VistaAnalisis({ resultado: r, escaneo }: { resultado: ResultadoMedicion; escaneo: boolean }) {
  const [resaltar, setResaltar] = useState<Grupo | null>(null)
  const [ciego, setCiego] = useState(false)
  const [confirmada, setConfirmada] = useState(false)
  const anterior = r.medicion.historial.at(-1) ?? r.puntaje
  const delta = r.puntaje - anterior
  const historial = ciego ? r.medicion.historial : [...r.medicion.historial, r.puntaje]
  const paraRevisar = r.marcas.filter((m) => m.tipo !== "supuesto").length

  const tabsLienzo = MODOS.map(({ id, modo, label }) => ({
    id,
    label,
    content: (
      <LienzoGondola
        entrepanos={r.entrepanos}
        modo={ciego && modo !== "color" ? "color" : modo}
        resaltar={ciego ? null : resaltar}
        onResaltar={ciego ? undefined : setResaltar}
        escaneo={escaneo && id === 0}
        ocultarDictamen={ciego}
      />
    ),
  }))

  const tabsEntrepanos = r.entrepanos.map((e, i) => {
    const ok = e.visible && e.grupos.every((g) => g.cumple)
    return {
      id: i,
      label: (
        <>
          <span className={cn("size-1.5 rounded-full", ciego || !e.visible ? "bg-ink-500" : ok ? "bg-haleon" : "bg-aviso")} />
          E{e.plan.prioridad}
        </>
      ),
      content: (
        <div className="flex flex-col gap-4 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="micro text-ink-300">
              E{e.plan.prioridad} · {RIELES[e.plan.riel].tipo} · riel {RIELES[e.plan.riel].nombre}
            </span>
            {e.huecosCm > 0 && <span className="micro text-ink-300">Hueco · {e.huecosCm} cm</span>}
          </div>
          {ciego ? (
            <div className="border-ink-800 text-ink-300 rounded-md border border-dashed p-4 text-[12px] leading-5">
              Modo ciego: la propuesta del sistema está oculta. Cuenta las caras de cada grupo sin verla; al salir del
              modo se comparan ambos conteos. Así se mide el sesgo de automatización (PLANTEAMIENTO §4.2, H1).
            </div>
          ) : (
            <>
              <TablaGrupos grupos={e.grupos} resaltar={resaltar} onResaltar={setResaltar} />
              <div className="flex flex-col gap-2">
                <span className="micro text-ink-300">Para el auditor</span>
                <ListaMarcas marcas={e.marcas} />
              </div>
            </>
          )}
        </div>
      ),
    }
  })

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-ink-800 flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b px-4 py-3 sm:px-8 lg:h-16 lg:flex-nowrap lg:py-0">
        <nav className="micro text-ink-300 flex w-full min-w-0 items-center gap-1.5 truncate lg:w-auto" aria-label="Ruta">
          <Link href="/panorama" className="hover:text-white">Panorama</Link>
          <span>/</span>
          <Link href="/droguerias" className="hidden hover:text-white sm:inline">{r.ficha.ciudad}</Link>
          <span className="hidden sm:inline">/</span>
          <span className="text-white">{r.ficha.nombre}</span>
          <span>/</span>
          <span>Medición {fmt.fecha(r.medicion.fecha)}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:shrink-0 lg:flex-nowrap">
          <GlifoCategoria categoria={r.ficha.categoria} oscuro />
          {ciego ? (
            <span className="micro text-ink-500">Puntaje oculto</span>
          ) : (
            <MedidorExhibicion puntaje={r.puntaje} completa={r.completa} oscuro />
          )}
          {!ciego && (
            <span className={cn("cifra text-[11px]", delta > 0 ? "text-haleon" : delta < 0 ? "text-aviso" : "text-ink-300")}>
              {fmt.signo(delta)} vs agosto
            </span>
          )}
          <button
            type="button"
            onClick={() => setCiego((v) => !v)}
            aria-pressed={ciego}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[12px] transition-colors",
              ciego ? "border-efi-cyan text-efi-cyan" : "border-ink-800 text-ink-300 hover:text-white"
            )}
          >
            {ciego ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            Auditoría ciega
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <section className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-5 sm:px-6" aria-label="Góndola reconstruida">
          <div className="micro text-ink-500 flex flex-wrap gap-x-3">
            <span>{r.ficha.categoria === "plata" || r.ficha.categoria === "bronce" ? "Total país" : REGIONES[r.ficha.region]}</span>
            <span>· {CUBOS[r.ficha.cubo]}</span>
            <span>· Góndola</span>
            <span>· {r.medicion.fotos} {r.medicion.fotos === 1 ? "foto" : "fotos"}</span>
            <span>· Planograma {r.planograma?.clave}</span>
          </div>
          <div className="border-ink-800 relative flex-1 rounded-md border bg-[#050605] p-3 sm:p-5">
            <DirectionAwareTabs
              tabs={tabsLienzo}
              className="bg-ink-900 border-ink-800 mb-4 border"
              tabClassName="text-ink-300"
              activeTabClassName="text-white"
              bubbleClassName="bg-ink-800 mix-blend-normal border-ink-700"
            />
            <Leyenda />
          </div>
        </section>

        <aside className="bg-ink-900 border-ink-800 flex w-full shrink-0 flex-col gap-5 border-t p-4 sm:p-6 xl:w-[520px] xl:border-t-0 xl:border-l">
          <p className="text-ink-300 min-h-[66px] text-[15px] leading-[22px] italic">
            {ciego ? (
              "Propuesta oculta mientras dura la auditoría ciega."
            ) : (
              <Typewriter
                key={r.medicion.id}
                delay={escaneo ? 2.4 : 0.2}
                duration={Math.min(3, resumen(r).length / 55)}
                texts={[]}
                baseText={`“${resumen(r)}”`}
                cursorClassName="bg-efi-cyan"
              />
            )}
          </p>

          <DirectionAwareTabs
            tabs={tabsEntrepanos}
            className="bg-ink-950 border-ink-800 border"
            tabClassName="text-ink-300"
            activeTabClassName="text-white"
            bubbleClassName="bg-ink-800 mix-blend-normal border-ink-700"
          />

          <div className="border-ink-800 mt-auto flex flex-col gap-4 border-t pt-4">
            <div>
              <span className="micro text-ink-300 mb-2 block">Historial · exhibición / 50</span>
              <div className="flex gap-2">
                {historial.map((v, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1">
                    <div className="bg-ink-800 h-2.5 w-full overflow-hidden rounded-[2px]">
                      <div className={cn("h-full", i === historial.length - 1 ? "bg-haleon" : "bg-ink-300")} style={{ width: `${(v / 50) * 100}%` }} />
                    </div>
                    <span className="micro text-ink-500 text-[9px]">{MESES_HISTORIAL[i]} · {v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-ink-300 text-[12px]">
                {ciego ? (
                  <span>Cuenta cada grupo sin ver la propuesta</span>
                ) : confirmada ? (
                  <span className="text-haleon">Propuesta confirmada por el auditor</span>
                ) : (
                  <>
                    <span className="cifra text-white">{paraRevisar}</span> {paraRevisar === 1 ? "punto" : "puntos"} para revisar ·{" "}
                    {r.completa ? "medición completa" : "medición incompleta"}
                  </>
                )}
              </span>
              <button
                type="button"
                disabled={ciego || confirmada}
                onClick={() => setConfirmada(true)}
                className="bg-haleon text-ink-950 h-9 rounded-sm px-4 text-[13px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                {confirmada ? "Confirmada" : "Confirmar propuesta"}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Chip tono="neutro" className="bg-ink-800 text-ink-300">Puntaje con fórmula provisional (§6.13)</Chip>
              <CoBrand negativo alto={12} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Leyenda() {
  return (
    <div className="micro text-ink-500 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-800 pt-3 text-[10px]">
      <span className="flex items-center gap-1.5"><span className="border-efi-cyan size-2.5 border-t-[1.5px] border-l-[1.5px]" /> Identificada</span>
      <span className="flex items-center gap-1.5"><span className="border-aviso size-2.5 border-t-[1.5px] border-l-[1.5px]" /> Confianza baja</span>
      <span className="flex items-center gap-1.5"><span className="border-alerta size-2.5 border-[1.5px] border-dashed" /> No Haleon</span>
      <span className="flex items-center gap-1.5"><span className="border-ink-500 text-ink-300 flex size-3 items-center justify-center border border-dashed text-[8px]">?</span> No identificable</span>
      <span className="flex items-center gap-1.5"><span className="text-ink-300">×</span> No cuenta (apilado, fondo)</span>
      <span className="flex items-center gap-1.5"><span className="tramado text-ink-500 size-3" /> Hueco o no visible</span>
      <span className="ml-auto normal-case tracking-normal">Reconstrucción esquemática · datos de demostración</span>
    </div>
  )
}
