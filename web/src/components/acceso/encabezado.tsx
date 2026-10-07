"use client"

import { motion, useReducedMotion } from "motion/react"

import { CoBrand } from "@/components/shell/logo-slot"

/** Co-branding en la esquina superior derecha del panel de acceso. */
export function LogosAcceso() {
  const quieta = useReducedMotion()
  return (
    <motion.div
      className="absolute top-6 right-6 lg:top-8 lg:right-10"
      initial={quieta ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <CoBrand alto={16} />
    </motion.div>
  )
}

/** La marca con su riel que se enciende, la frase y el título de la pantalla. */
export function EncabezadoAcceso({ titulo, detalle, tituloOculto }: { titulo: string; detalle?: string; tituloOculto?: boolean }) {
  const quieta = useReducedMotion()
  return (
    <header className="mb-8 flex flex-col">
      {/* Nivel 1: la marca, en negrita ancha */}
      <TituloMarca quieta={!!quieta} />

      {/* Lo que hace el sistema: contar las caras de cada grupo */}
      {/* Nivel 2: la frase, en peso ligero para que contraste con el título */}
      <p className="text-ink-500 mt-2 text-[21px] leading-snug font-light tracking-tight">
        {["Cada", "cara", "cuenta."].map((palabra, i) => (
          <motion.span
            key={palabra}
            className="inline-block pr-[0.28em]"
            initial={quieta ? false : { opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.75 + i * 0.12, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {palabra}
          </motion.span>
        ))}
      </p>

      {/* Separador neutro entre la marca y el formulario */}
      <motion.span
        aria-hidden
        className="bg-ink-100 mt-7 block h-px w-full origin-left"
        initial={quieta ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.5, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />

      {/* Nivel 3: la pantalla */}
      <motion.div
        className={tituloOculto ? "sr-only" : "mt-7"}
        initial={quieta ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.45 }}
      >
        <h1 className="text-[19px] font-semibold tracking-tight">{titulo}</h1>
        {detalle && <p className="text-ink-500 mt-1 text-[14px] leading-relaxed">{detalle}</p>}
      </motion.div>
    </header>
  )
}

const TITULO = "Plan Victoria"

/**
 * "Plan Victoria": cada letra sube desde una máscara al entrar y, ya quieto, un destello
 * verde Haleon lo recorre cada tanto. El texto sigue siendo tinta: el verde solo pasa.
 */
function TituloMarca({ quieta }: { quieta: boolean }) {
  const letras = [...TITULO]
  return (
    <div className="relative w-fit">
      <p className="expandido text-[40px] leading-[1.05] font-extrabold whitespace-nowrap" aria-label={TITULO}>
        {letras.map((letra, i) => (
          <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-bottom">
            <motion.span
              className="inline-block"
              initial={quieta ? false : { y: "105%", rotate: 6 }}
              animate={{ y: "0%", rotate: 0 }}
              transition={{ delay: 0.1 + i * 0.04, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              {letra === " " ? "\u00a0" : letra}
            </motion.span>
          </span>
        ))}
      </p>
      {!quieta && (
        <motion.span
          aria-hidden
          className="titulo-destello expandido pointer-events-none absolute inset-0 text-[40px] leading-[1.05] font-extrabold whitespace-nowrap"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
        >
          {TITULO}
        </motion.span>
      )}
    </div>
  )
}
