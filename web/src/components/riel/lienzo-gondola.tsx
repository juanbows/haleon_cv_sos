"use client"

import { motion, useReducedMotion } from "motion/react"

import { clase, RIELES } from "@/domain/catalogo"
import type { CajaEvaluada, ResultadoEntrepano } from "@/domain/reglas"
import type { ColumnaPlan, Grupo } from "@/domain/tipos"
import { cn } from "@/lib/utils"

import { ALTO_UNIDAD, Caja, type ModoCaja } from "./caja"
import { DiffPlanograma } from "./diff-planograma"

export type ModoLienzo = ModoCaja | "planograma"

const ALTO_BANDA = ALTO_UNIDAD * 1.25
/** Escala de dibujo de un hueco: ~8 cm por unidad de ancho de caja. */
const CM_POR_UNIDAD = 8

export function LienzoGondola({
  entrepanos,
  modo,
  resaltar,
  onResaltar,
  escaneo = false,
  oscuro = true,
  ocultarDictamen = false,
}: {
  entrepanos: ResultadoEntrepano[]
  modo: ModoLienzo
  resaltar?: Grupo | null
  onResaltar?: (g: Grupo | null) => void
  escaneo?: boolean
  oscuro?: boolean
  /** Auditoría ciega: no mostrar ningún dictamen del sistema. */
  ocultarDictamen?: boolean
}) {
  const reducir = useReducedMotion()
  const animar = escaneo && !reducir

  if (modo === "planograma") {
    return (
      <div className="flex flex-col gap-5">
        {entrepanos.map((e) => (
          <div key={e.plan.prioridad} className="flex flex-col gap-2">
            <EtiquetaEntrepano e={e} oscuro={oscuro} ocultarDictamen={ocultarDictamen} />
            {e.visible ? (
              <DiffPlanograma filas={e.diff} oscuro={oscuro} />
            ) : (
              <NoVisible oscuro={oscuro} />
            )}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="relative flex flex-col gap-3">
      {animar && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-30 h-[2px] bg-gradient-to-r from-efi-blue to-efi-cyan shadow-[0_0_16px_2px_rgba(19,184,236,0.6)]"
          initial={{ top: "0%", opacity: 1 }}
          animate={{ top: "100%", opacity: [1, 1, 0] }}
          transition={{ duration: 2.2, ease: "easeInOut" }}
        />
      )}
      {entrepanos.map((e, bi) => (
        <motion.section
          key={e.plan.prioridad}
          aria-label={`Entrepaño ${e.plan.prioridad}, ${RIELES[e.plan.riel].tipo}`}
          className="flex flex-col gap-1.5"
          initial={animar ? { opacity: 0.15, filter: "saturate(0)" } : false}
          animate={{ opacity: 1, filter: "saturate(1)" }}
          transition={{ delay: animar ? 0.25 + bi * 0.38 : 0, duration: 0.45 }}
        >
          <EtiquetaEntrepano e={e} oscuro={oscuro} ocultarDictamen={ocultarDictamen} />
          {e.visible ? (
            <Banda e={e} modo={modo} resaltar={resaltar} onResaltar={onResaltar} retraso={animar ? 0.35 + bi * 0.38 : null} />
          ) : (
            <NoVisible oscuro={oscuro} />
          )}
          <Riel e={e} animar={animar} retraso={0.2 + bi * 0.38} />
        </motion.section>
      ))}
    </div>
  )
}

function EtiquetaEntrepano({ e, oscuro, ocultarDictamen }: { e: ResultadoEntrepano; oscuro: boolean; ocultarDictamen?: boolean }) {
  const fallan = e.grupos.filter((g) => g.evaluado && !g.cumple).length
  return (
    <div className="flex items-center gap-2">
      <span className={cn("micro", oscuro ? "text-white" : "text-ink-950")}>E{e.plan.prioridad}</span>
      <span className={cn("micro", oscuro ? "text-ink-300" : "text-ink-500")}>{RIELES[e.plan.riel].tipo}</span>
      {ocultarDictamen ? null : !e.visible ? (
        <span className="micro text-ink-500">· no visible</span>
      ) : fallan > 0 ? (
        <span className="micro text-aviso">· {fallan} {fallan === 1 ? "grupo bajo mínimo" : "grupos bajo mínimo"}</span>
      ) : (
        <span className={cn("micro", oscuro ? "text-haleon" : "text-haleon-700")}>· cumple</span>
      )}
    </div>
  )
}

function Banda({
  e,
  modo,
  resaltar,
  onResaltar,
  retraso,
}: {
  e: ResultadoEntrepano
  modo: ModoCaja
  resaltar?: Grupo | null
  onResaltar?: (g: Grupo | null) => void
  retraso: number | null
}) {
  const columnas = e.observado?.columnas ?? []
  return (
    <div className="flex items-end gap-[3px] px-1" style={{ height: ALTO_BANDA }}>
      {columnas.map((col, ci) => {
        if ("hueco" in col) {
          return (
            <motion.div
              key={ci}
              className="text-ink-500 tramado relative flex h-[55%] items-center justify-center rounded-t-[2px]"
              style={{ flex: `${col.hueco / CM_POR_UNIDAD} 1 0` }}
              initial={retraso !== null ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ delay: (retraso ?? 0) + ci * 0.02 }}
            >
              <span className="micro bg-ink-900 text-ink-300 rounded-[3px] px-1.5 text-[10px]">Hueco · {col.hueco} cm</span>
            </motion.div>
          )
        }
        const ancho = Math.max(...col.map((i) => clase(i.sku).ancho))
        return (
          <motion.div
            key={ci}
            className="flex flex-col-reverse"
            style={{ flex: `${ancho} 1 0`, minWidth: 0 }}
            initial={retraso !== null ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: (retraso ?? 0) + ci * 0.025, duration: 0.25 }}
          >
            {col.map((item, nivel) => {
              const ev = e.cajas.find((x) => x.columna === ci && x.nivel === nivel) as CajaEvaluada | undefined
              const grupo = ev?.grupo ?? null
              return (
                <Caja
                  key={nivel}
                  sku={item.sku}
                  modo={modo}
                  confianza={item.confianza}
                  cuenta={ev?.cuenta}
                  motivo={ev?.motivo}
                  parado={item.parado}
                  fondo={item.fondo}
                  atenuada={!!resaltar && grupo !== resaltar}
                  resaltada={!!resaltar && grupo === resaltar}
                  onEnter={grupo ? () => onResaltar?.(grupo) : undefined}
                  onLeave={grupo ? () => onResaltar?.(null) : undefined}
                />
              )
            })}
          </motion.div>
        )
      })}
    </div>
  )
}

function Riel({ e, animar, retraso }: { e: ResultadoEntrepano; animar: boolean; retraso: number }) {
  return (
    <div className="relative">
      <motion.div
        className="bg-haleon h-[5px] origin-left rounded-[2px] shadow-[0_0_10px_rgba(48,234,3,0.45)]"
        initial={animar ? { scaleX: 0 } : false}
        animate={{ scaleX: 1 }}
        transition={{ delay: retraso, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      />
      <span className="micro text-haleon mt-1 block text-[10px]">Riel · {RIELES[e.plan.riel].nombre}</span>
    </div>
  )
}

function NoVisible({ oscuro }: { oscuro: boolean }) {
  return (
    <div
      className={cn(
        "tramado flex items-center justify-center rounded-[4px] border border-dashed",
        oscuro ? "border-ink-800 text-ink-700" : "border-ink-300 text-ink-300"
      )}
      style={{ height: ALTO_BANDA * 0.7 }}
    >
      <span className={cn("micro rounded-[3px] px-2 py-0.5", oscuro ? "bg-ink-900 text-ink-300" : "bg-paper text-ink-500")}>
        No visible en las fotos · no visible ≠ ausente
      </span>
    </div>
  )
}

/** Vista del planograma de referencia (sin observación), para la página de Planogramas. */
export function LienzoPlanograma({ columnas }: { columnas: ColumnaPlan[] }) {
  return (
    <div className="flex items-end gap-[3px]" style={{ height: ALTO_BANDA }}>
      {columnas.map((col, ci) => {
        const ancho = Math.max(...col.map((i) => clase(i.sku).ancho))
        return (
          <div key={ci} className="flex flex-col-reverse" style={{ flex: `${ancho} 1 0`, minWidth: 0 }}>
            {col.map((item, nivel) => (
              <Caja key={nivel} sku={item.sku} modo="color" parado={item.parado} />
            ))}
          </div>
        )
      })}
    </div>
  )
}
