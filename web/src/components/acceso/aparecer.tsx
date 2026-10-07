"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"

/** Hijos que entran escalonados, de arriba abajo. */
export function Aparecer({ children, retraso = 0, className }: { children: React.ReactNode; retraso?: number; className?: string }) {
  const quieta = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial="oculto"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.07, delayChildren: retraso } } }}
    >
      {Array.isArray(children)
        ? children.map((hijo, i) => (
            <motion.div
              key={i}
              variants={{
                oculto: quieta ? {} : { opacity: 0, y: 12 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
              }}
            >
              {hijo}
            </motion.div>
          ))
        : children}
    </motion.div>
  )
}

/** Cuenta cuántas veces respondió el servidor, para repetir la animación del error. */
export function useIntento(estado: unknown) {
  const anterior = useRef(estado)
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    if (estado !== anterior.current) {
      anterior.current = estado
      setIntento((n) => n + 1)
    }
  }, [estado])
  return intento
}
