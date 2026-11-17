"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Check, ShieldAlert, ShieldCheck } from "lucide-react"
import { motion } from "motion/react"

import {
  CutoutCard,
  CutoutCardContent,
  CutoutCardInsetLabel,
  CutoutCardMedia,
  CutoutCardPin,
  CutoutCorner,
  cutoutCardSurfaceClassName,
  useCutoutContentStaggerVariants,
} from "@/components/ui/cutout-card"
import {
  FamilyDrawerAnimatedContent,
  FamilyDrawerAnimatedWrapper,
  FamilyDrawerButton,
  FamilyDrawerClose,
  FamilyDrawerContent,
  FamilyDrawerHeader,
  FamilyDrawerOverlay,
  FamilyDrawerPortal,
  FamilyDrawerRoot,
  FamilyDrawerViewContent,
  useFamilyDrawer,
  type ViewsRegistry,
} from "@/components/ui/family-drawer"
import { Caja } from "@/components/riel/caja"
import { clase, RIELES } from "@/domain/catalogo"
import { UMBRAL_DISTANCIA, type Alerta } from "@/domain/alertas"
import type { TipoRiel } from "@/domain/tipos"
import { fmt } from "@/lib/formato"
import { cn } from "@/lib/utils"

type Decision = { tipo: "intruso" | "haleon" | "saltada"; motivo?: string }

const MOTIVOS = [
  "SKU Haleon que no está en la galería",
  "Etiqueta de precio tapa el empaque",
  "Reflejo o mala luz",
  "Está fuera del entrepaño",
  "Otro",
]

const Ctx = createContext<{ alerta: Alerta | undefined; resolver: (d: Decision) => void } | null>(null)

function VistaMotivos() {
  const ctx = useContext(Ctx)!
  const { setView } = useFamilyDrawer()
  return (
    <div className="px-2 pb-2">
      <FamilyDrawerHeader
        icon={<ShieldCheck className="text-haleon-700 size-8" strokeWidth={1.5} />}
        title="Es Haleon: ¿qué confundió al sistema?"
        description="El motivo se guarda junto a la corrección. Así el reentrenamiento sabe qué tipo de error corregir."
      />
      <div className="mt-6 flex flex-col gap-2">
        {MOTIVOS.map((m) => (
          <FamilyDrawerButton
            key={m}
            className="h-11 rounded-[12px] text-[14px]"
            onClick={() => {
              ctx.resolver({ tipo: "haleon", motivo: m })
              setView("listo")
            }}
          >
            {m}
          </FamilyDrawerButton>
        ))}
      </div>
    </div>
  )
}

function VistaListo() {
  return (
    <div className="px-2 pb-4">
      <FamilyDrawerHeader
        icon={<Check className="text-haleon-700 size-8" strokeWidth={1.5} />}
        title="Gracias: el modelo aprende de esto"
        description="La caja queda marcada como Haleon y entra al conjunto de correcciones del mes."
      />
      <FamilyDrawerClose asChild>
        <button type="button" className="bg-ink-950 mt-6 h-11 w-full rounded-[12px] text-[14px] font-semibold text-white">
          Siguiente alerta
        </button>
      </FamilyDrawerClose>
    </div>
  )
}

const VISTAS: ViewsRegistry = { default: VistaMotivos, listo: VistaListo }

export function Verificacion({ alertas }: { alertas: Alerta[] }) {
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({})
  const [seleccion, setSeleccion] = useState<string | undefined>(alertas[0]?.id)
  const evidencia = useRef<HTMLElement>(null)
  const [cajonAbierto, setCajonAbierto] = useState(false)
  const [pestana, setPestana] = useState<"pendientes" | "resueltas">("pendientes")

  const pendientes = alertas.filter((a) => !decisiones[a.id] || decisiones[a.id].tipo === "saltada")
  const resueltas = alertas.filter((a) => decisiones[a.id] && decisiones[a.id].tipo !== "saltada")
  const lista = pestana === "pendientes" ? pendientes : resueltas
  const actual = alertas.find((a) => a.id === seleccion)
  const confirmadas = resueltas.filter((a) => decisiones[a.id].tipo === "intruso").length

  const siguiente = useCallback(
    (desde: string | undefined, nuevas: Record<string, Decision>) => {
      const abiertas = alertas.filter((a) => !nuevas[a.id] || nuevas[a.id].tipo === "saltada")
      const idx = abiertas.findIndex((a) => a.id === desde)
      const prox = abiertas[(idx + 1) % Math.max(abiertas.length, 1)]
      setSeleccion(prox && prox.id !== desde ? prox.id : abiertas.find((a) => a.id !== desde)?.id)
    },
    [alertas]
  )

  const resolver = useCallback(
    (d: Decision) => {
      if (!actual) return
      const nuevas = { ...decisiones, [actual.id]: d }
      setDecisiones(nuevas)
      if (d.tipo !== "haleon") siguiente(actual.id, nuevas)
    },
    [actual, decisiones, siguiente]
  )

  useEffect(() => {
    function onKey(ev: KeyboardEvent) {
      if (cajonAbierto || !actual || ev.metaKey || ev.ctrlKey || ev.altKey) return
      if ((ev.target as HTMLElement)?.closest("input, textarea")) return
      if (ev.key === "a" || ev.key === "A") resolver({ tipo: "intruso" })
      if (ev.key === "d" || ev.key === "D") setCajonAbierto(true)
      if (ev.key === "ArrowRight") resolver({ tipo: "saltada" })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [actual, cajonAbierto, resolver])

  const ctx = useMemo(() => ({ alerta: actual, resolver }), [actual, resolver])

  return (
    <Ctx.Provider value={ctx}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 pb-5">
        <p className="text-ink-500 text-[13px]">
          Tu decisión entrena al modelo. Una alerta falsa cuesta un clic; un intruso aceptado suma caras que no existen.
        </p>
        <div className="flex items-center gap-4">
          <span className="text-[12px]">
            Confirmadas este mes · <span className="cifra font-semibold">{confirmadas}</span>
            <span className="text-ink-500"> de {resueltas.length} resueltas</span>
          </span>
          <span className="micro text-ink-500 border-ink-100 hidden rounded-sm border bg-white px-2 py-1 md:inline">
            A confirmar · D es Haleon · → saltar
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 px-4 sm:px-8 pb-10 lg:grid-cols-[320px_1fr]">
        <aside className="border-ink-100 flex flex-col overflow-hidden rounded-md border bg-white">
          <div className="border-ink-100 flex border-b" role="tablist">
            {(["pendientes", "resueltas"] as const).map((p) => (
              <button
                key={p}
                role="tab"
                type="button"
                aria-selected={pestana === p}
                onClick={() => setPestana(p)}
                className={cn(
                  "flex-1 border-b-2 py-2.5 text-[12px] font-semibold capitalize",
                  pestana === p ? "border-haleon text-ink-950" : "text-ink-500 border-transparent"
                )}
              >
                {p} · {p === "pendientes" ? pendientes.length : resueltas.length}
              </button>
            ))}
          </div>
          <ul className="flex flex-col">
            {lista.length === 0 && (
              <li className="text-ink-500 px-4 py-8 text-center text-[12px]">
                {pestana === "pendientes" ? "No quedan alertas por verificar." : "Aún no hay alertas resueltas."}
              </li>
            )}
            {lista.map((a) => {
              const d = decisiones[a.id]
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSeleccion(a.id)
                      // En una sola columna la evidencia queda debajo de la lista: se lleva a la vista.
                      if (window.matchMedia("(max-width: 1023px)").matches) evidencia.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }}
                    className={cn(
                      "border-ink-100 flex w-full items-center gap-3 border-b px-3 py-2.5 text-left transition-colors",
                      seleccion === a.id ? "bg-paper" : "hover:bg-paper/60"
                    )}
                  >
                    <span className="bg-ink-950 relative size-10 shrink-0 rounded-[4px]">
                      <span
                        className={cn(
                          "absolute inset-2 rounded-[2px] border-[1.5px] border-dashed",
                          a.tipo === "intruso" ? "border-alerta" : "border-ink-500"
                        )}
                      />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[12px] font-semibold">{a.pdvNombre}</span>
                      <span className="text-ink-500 truncate text-[11px]">
                        E{a.prioridad} {RIELES[a.riel as TipoRiel].tipo} · posición {a.posicion}
                      </span>
                      {d && d.tipo !== "saltada" ? (
                        <span className={cn("text-[11px]", d.tipo === "intruso" ? "text-alerta-700" : "text-haleon-700")}>
                          {d.tipo === "intruso" ? "Confirmado no Haleon" : `Es Haleon · ${d.motivo}`}
                        </span>
                      ) : (
                        <span className={cn("text-[11px]", a.tipo === "intruso" ? "text-alerta-700" : "text-aviso-700")}>
                          {a.tipo === "intruso" ? "No pertenece a Haleon" : "No identificable"}
                          {d?.tipo === "saltada" && " · saltada"}
                        </span>
                      )}
                    </span>
                    <span className="cifra text-ink-500 self-start text-[10px]">{fmt.d2(a.item.confianza)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        <section ref={evidencia} aria-live="polite" className="scroll-mt-16">{actual ? <Evidencia alerta={actual} decision={decisiones[actual.id]} onConfirmar={() => resolver({ tipo: "intruso" })} onHaleon={() => setCajonAbierto(true)} onSaltar={() => resolver({ tipo: "saltada" })} /> : null}</section>
      </div>

      <FamilyDrawerRoot key={actual?.id} views={VISTAS} open={cajonAbierto} onOpenChange={setCajonAbierto}>
        <FamilyDrawerPortal>
          <FamilyDrawerOverlay />
          <FamilyDrawerContent>
            <FamilyDrawerClose />
            <FamilyDrawerAnimatedWrapper>
              <FamilyDrawerAnimatedContent>
                <FamilyDrawerViewContent />
              </FamilyDrawerAnimatedContent>
            </FamilyDrawerAnimatedWrapper>
          </FamilyDrawerContent>
        </FamilyDrawerPortal>
      </FamilyDrawerRoot>
    </Ctx.Provider>
  )
}

function Evidencia({
  alerta: a,
  decision,
  onConfirmar,
  onHaleon,
  onSaltar,
}: {
  alerta: Alerta
  decision?: Decision
  onConfirmar: () => void
  onHaleon: () => void
  onSaltar: () => void
}) {
  const stagger = useCutoutContentStaggerVariants()
  const intruso = a.tipo === "intruso"
  const supera = a.distancia > UMBRAL_DISTANCIA
  const resuelta = decision && decision.tipo !== "saltada"

  return (
    <CutoutCard key={a.id} className={cn(cutoutCardSurfaceClassName, "dark bg-ink-900 text-white")}>
      <CutoutCardMedia className="h-64 bg-[#050605] sm:h-80">
        <div className="absolute inset-x-10 bottom-[60px] flex origin-bottom scale-[1.25] items-end justify-center gap-[3px] sm:scale-[1.9]">
          {a.vecinoIzq && (
            <div className="w-28 opacity-30">
              <Caja sku={a.vecinoIzq} modo="color" />
            </div>
          )}
          <div className="w-32">
            <Caja sku={a.item.sku} modo="maquina" confianza={a.item.confianza} cuenta={false} motivo={intruso ? "intruso" : "no-identificable"} />
          </div>
          {a.vecinoDer && (
            <div className="w-28 opacity-30">
              <Caja sku={a.vecinoDer} modo="color" />
            </div>
          )}
        </div>
        <div className="bg-haleon absolute inset-x-10 bottom-11 h-[4px] rounded-[2px] shadow-[0_0_10px_rgba(48,234,3,0.45)]" />
        <CutoutCardInsetLabel className="bg-ink-900 bottom-0 left-0 rounded-tr-[20px] px-5 py-3">
          <span className="micro text-ink-300">
            E{a.prioridad} · {RIELES[a.riel as TipoRiel].tipo} · posición {a.posicion}
          </span>
          <CutoutCorner className="text-ink-900 absolute -right-[31px] -bottom-px rotate-90" />
          <CutoutCorner className="text-ink-900 absolute -top-[31px] -left-px rotate-90" />
        </CutoutCardInsetLabel>
        <CutoutCardPin
          className={cn(
            "text-ink-950 top-0 right-0 rounded-bl-[16px] px-4 py-2 text-[13px] font-semibold",
            intruso ? "bg-alerta" : "bg-aviso"
          )}
        >
          {intruso ? `No pertenece a Haleon · ${fmt.d2(a.item.confianza)}` : "No identificable"}
          <CutoutCorner className={cn("absolute top-0 -left-[23px] -rotate-90", intruso ? "text-alerta" : "text-aviso")} size={24} />
          <CutoutCorner className={cn("absolute right-0 -bottom-[23px] -rotate-90", intruso ? "text-alerta" : "text-aviso")} size={24} />
        </CutoutCardPin>
      </CutoutCardMedia>

      <CutoutCardContent className="flex flex-col gap-5 p-5 sm:p-6">
        <motion.div initial="hidden" animate="show" variants={stagger.container} className="contents">
          <motion.div variants={stagger.item} className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[18px] font-semibold">
              {a.pdvNombre} <span className="text-ink-300 font-normal">· {a.ciudad}</span>
            </h2>
            <Link href={`/analisis/${a.medicionId}`} className="text-efi-cyan text-[12px] font-semibold hover:underline">
              Ver en el análisis →
            </Link>
          </motion.div>

          <motion.dl variants={stagger.item} className="grid grid-cols-1 gap-4 text-[13px] md:grid-cols-3">
            <div className="flex flex-col gap-1">
              <dt className="micro text-ink-300">Más parecido en la galería</dt>
              <dd>{clase(a.parecido).nombre}</dd>
              <dd className="flex items-center gap-2">
                <span className="bg-ink-800 relative h-1.5 w-28 overflow-hidden rounded-[2px]">
                  <span className={cn("absolute inset-y-0 left-0", supera ? "bg-alerta" : "bg-haleon")} style={{ width: `${Math.min(1, a.distancia / 0.6) * 100}%` }} />
                  <span className="absolute inset-y-[-2px] w-px bg-white" style={{ left: `${(UMBRAL_DISTANCIA / 0.6) * 100}%` }} />
                </span>
                <span className="cifra text-ink-300 text-[11px] whitespace-nowrap">
                  {fmt.d2(a.distancia)} · umbral {fmt.d2(UMBRAL_DISTANCIA)}
                </span>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="micro text-ink-300">El planograma esperaba aquí</dt>
              <dd>{a.esperado ? clase(a.esperado).nombre : "Nada: la caja está insertada entre dos posiciones"}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="micro text-ink-300">Medición</dt>
              <dd>
                {fmt.fecha(a.fecha)} · confianza de rechazo <span className="cifra">{fmt.d2(a.item.confianza)}</span>
              </dd>
            </div>
          </motion.dl>

          <motion.div variants={stagger.item} className="border-ink-800 flex flex-wrap items-center gap-3 border-t pt-5">
            {resuelta ? (
              <span className={cn("flex items-center gap-2 text-[13px] font-semibold", decision.tipo === "intruso" ? "text-alerta" : "text-haleon")}>
                {decision.tipo === "intruso" ? <ShieldAlert className="size-4" /> : <ShieldCheck className="size-4" />}
                {decision.tipo === "intruso" ? "Confirmado: no pertenece a Haleon" : `Corregido: es Haleon · ${decision.motivo}`}
              </span>
            ) : (
              <>
                <button type="button" onClick={onConfirmar} className="bg-alerta text-ink-950 h-10 rounded-sm px-4 text-[13px] font-semibold hover:opacity-90">
                  {intruso ? "Confirmar: no es Haleon" : "No es Haleon"} <kbd className="cifra ml-1 hidden opacity-70 md:inline">A</kbd>
                </button>
                <button type="button" onClick={onHaleon} className="border-ink-700 h-10 rounded-sm border px-4 text-[13px] font-semibold text-white hover:bg-ink-800">
                  Es Haleon <kbd className="cifra ml-1 hidden opacity-60 md:inline">D</kbd>
                </button>
                <button type="button" onClick={onSaltar} className="text-ink-300 h-10 px-3 text-[13px] hover:text-white">
                  Saltar <kbd className="cifra ml-1 hidden opacity-60 md:inline">→</kbd>
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      </CutoutCardContent>
    </CutoutCard>
  )
}
