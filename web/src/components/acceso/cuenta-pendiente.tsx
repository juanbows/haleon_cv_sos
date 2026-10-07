"use client"

// Solo se ve si una cuenta fue desactivada por un administrador: las cuentas nuevas
// entran directo al panel (registro directo, decisión del 2026-10-06).
import { motion, useReducedMotion } from "motion/react"

import { revisarEstado, salir } from "@/lib/acceso/acciones"
import { cn } from "@/lib/utils"

import { Aparecer } from "./aparecer"
import { BotonAcceso } from "./boton-acceso"

export function CuentaPendiente({ correo }: { correo: string }) {
  const quieta = useReducedMotion()
  return (
    <Aparecer retraso={0.2} className="flex flex-col gap-6">
      <div className="relative p-5">
        <svg className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
          <rect x="0" y="0" width="100%" height="100%" rx="4" fill="none" stroke="#ffb020" strokeWidth="1.25" strokeDasharray="5 5" className="animar-hormigas" />
        </svg>
        {["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"].map(
          (pos, i) => (
            <motion.span
              key={pos}
              aria-hidden
              className={cn("border-aviso absolute size-4", pos)}
              initial={quieta ? false : { opacity: 0, scale: 1.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 + i * 0.06, type: "spring", stiffness: 420, damping: 24 }}
            />
          ),
        )}
        <div className="micro text-aviso-700 flex items-center gap-2">
          <span className="relative flex size-2">
            {!quieta && <span className="bg-aviso absolute inline-flex size-full animate-ping rounded-full opacity-70" />}
            <span className="bg-aviso relative inline-flex size-2 rounded-full" />
          </span>
          Sin acceso
        </div>
        <p className="mt-2 text-[15px] font-semibold break-all">{correo}</p>
        <p className="text-ink-500 mt-1 text-[13px]">
          Esta cuenta está desactivada. Si crees que es un error, escribe al administrador del programa en Eficacia.
        </p>
      </div>

      <form action={revisarEstado}>
        <BotonAcceso ocupado="Revisando">Revisar de nuevo</BotonAcceso>
      </form>
      <form action={salir}>
        <button type="submit" className="text-ink-500 hover:text-ink-950 text-[13px] underline-offset-4 hover:underline">
          Salir
        </button>
      </form>
    </Aparecer>
  )
}
