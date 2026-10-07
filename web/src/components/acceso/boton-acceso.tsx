"use client"

import { useFormStatus } from "react-dom"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"

/**
 * Botón principal del acceso: tinta con el destello del degradado Eficacia barriéndolo
 * (como en el mockup). Mientras el servidor responde, una línea de escaneo lo recorre.
 */
export function BotonAcceso({ children, ocupado }: { children: React.ReactNode; ocupado: string }) {
  const { pending } = useFormStatus()
  return (
    <motion.button
      type="submit"
      disabled={pending}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.985 }}
      className={cn(
        "bg-ink-950 group relative h-12 w-full overflow-hidden rounded-[4px] text-[15px] font-semibold text-white",
        "shadow-[0_1px_0_rgb(255_255_255/0.06)_inset,0_8px_24px_-12px_rgb(19_184_236/0.45)] transition-shadow",
        "hover:shadow-[0_1px_0_rgb(255_255_255/0.06)_inset,0_10px_28px_-10px_rgb(19_184_236/0.7)] disabled:cursor-progress"
      )}
    >
      <span aria-hidden className="destello absolute inset-y-0 left-0 w-2/3" />
      <span className="relative z-10 flex items-center justify-center gap-2">
        {pending ? (
          <>
            {ocupado}
            <span className="micro text-efi-cyan">
              <PuntosEspera />
            </span>
          </>
        ) : (
          children
        )}
      </span>
      {pending && (
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden">
          <span className="escaneo-boton bg-efi-cyan absolute inset-y-0 w-2/5" />
        </span>
      )}
    </motion.button>
  )
}

function PuntosEspera() {
  return (
    <span className="inline-flex gap-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        >
          ·
        </motion.span>
      ))}
    </span>
  )
}
