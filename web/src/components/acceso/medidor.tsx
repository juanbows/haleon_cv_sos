"use client"

import { motion } from "motion/react"

import { LONGITUD_MINIMA, nivel } from "@/lib/acceso/contrasena"
import { cn } from "@/lib/utils"

const TEXTOS = ["", "", "Buena", "Muy buena", "Excelente"]

/** Medidor de contraseña como cuatro entrepaños que se llenan con el riel verde. Mide longitud. */
export function Medidor({ contrasena }: { contrasena: string }) {
  const n = nivel(contrasena)
  const largo = [...contrasena].length
  const faltan = LONGITUD_MINIMA - largo

  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-ink-100 h-[5px] overflow-hidden rounded-full">
            <motion.div
              className={cn("h-full origin-left rounded-full", n === 1 ? "bg-aviso" : "bg-haleon")}
              initial={false}
              animate={{ scaleX: n >= i ? 1 : 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26, delay: (i - 1) * 0.04 }}
            />
          </div>
        ))}
      </div>
      <p className="micro text-ink-500 normal-case tracking-normal">
        {largo === 0
          ? `Mínimo ${LONGITUD_MINIMA} caracteres. Una frase corta es más fácil de recordar.`
          : faltan > 0
            ? `Faltan ${faltan} ${faltan === 1 ? "carácter" : "caracteres"}`
            : TEXTOS[n]}
      </p>
    </div>
  )
}
