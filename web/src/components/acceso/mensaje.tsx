"use client"

import { AnimatePresence, motion } from "motion/react"
import { CircleCheck, TriangleAlert } from "lucide-react"

/**
 * Error o confirmación del formulario. El error tiembla al aparecer y nunca es solo
 * color: lleva ícono y texto (regla de alertas de la identidad).
 */
export function Mensaje({ error, ok, intento }: { error?: string; ok?: string; intento: number }) {
  const texto = error ?? ok
  return (
    <AnimatePresence mode="wait">
      {texto && (
        <motion.div
          key={`${intento}-${texto}`}
          role={error ? "alert" : "status"}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto", x: error ? [0, -7, 7, -4, 4, 0] : 0 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.35, x: { duration: 0.4, delay: 0.1 } }}
          className="overflow-hidden"
        >
          <div
            className={
              error
                ? "border-alerta bg-alerta/[0.07] text-alerta-700 flex items-start gap-2 rounded-[4px] border-l-2 px-3 py-2.5 text-[13px]"
                : "border-haleon bg-haleon/[0.08] text-haleon-700 flex items-start gap-2 rounded-[4px] border-l-2 px-3 py-2.5 text-[13px]"
            }
          >
            {error ? (
              <TriangleAlert className="mt-px size-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <CircleCheck className="mt-px size-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>{texto}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
