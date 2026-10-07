"use client"

// La vitrina del acceso: una góndola vista por "el ojo de la máquina" (IDENTIDAD_VISUAL §4).
// Retícula de puntos, rieles que se encienden, productos en dither cian, detecciones que
// saltan de caja en caja y una línea de escaneo.
import { useEffect, useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"

interface Producto {
  x: number // % del ancho de la vitrina
  ancho: number // %
  alto: number // relativo: 84 = la caja más alta llena el entrepaño
  sku: string
}

interface Entrepano {
  etiqueta: string
  y: number // % del alto de la zona de entrepaños: posición del riel
  largo: number // fracción del ancho que ocupa el riel
  productos: Producto[]
}

const ENTREPANOS: Entrepano[] = [
  {
    etiqueta: "Riel · 9 síntomas de la gripa",
    y: 30,
    largo: 0.88,
    productos: [
      { x: 6, ancho: 9, alto: 74, sku: "Gripa MS" },
      { x: 16, ancho: 9, alto: 74, sku: "Gripa MS" },
      { x: 27, ancho: 8, alto: 52, sku: "Dolex Gripa" },
      { x: 37, ancho: 10, alto: 58, sku: "Advil Gripa" },
      { x: 49, ancho: 10, alto: 58, sku: "Advil Gripa" },
      { x: 61, ancho: 9, alto: 56, sku: "Gripa Max" },
      { x: 72, ancho: 9, alto: 56, sku: "Gripa Max" },
    ],
  },
  {
    etiqueta: "Riel · Prueba Dolex 5X",
    y: 59,
    largo: 0.72,
    productos: [
      { x: 6, ancho: 12, alto: 70, sku: "Rápida Acción" },
      { x: 20, ancho: 12, alto: 70, sku: "Rápida Acción" },
      { x: 34, ancho: 8, alto: 40, sku: "Avanzado" },
      { x: 44, ancho: 8, alto: 50, sku: "Forte" },
      { x: 54, ancho: 8, alto: 50, sku: "Forte" },
    ],
  },
  {
    etiqueta: "Riel · Máxima potencia",
    y: 88,
    largo: 0.8,
    productos: [
      { x: 6, ancho: 10, alto: 54, sku: "Advil Max" },
      { x: 18, ancho: 10, alto: 54, sku: "Advil Max" },
      { x: 30, ancho: 9, alto: 46, sku: "Ultra" },
      { x: 41, ancho: 4, alto: 82, sku: "Voltaren" },
      { x: 47, ancho: 9, alto: 44, sku: "Fem" },
      { x: 58, ancho: 9, alto: 44, sku: "Espalda y Cuello" },
    ],
  },
]

// Orden en que el sistema "detecta" cajas: salta entre entrepaños.
const RECORRIDO: [number, number][] = [
  [0, 1], [1, 3], [2, 3], [0, 4], [1, 0], [2, 5], [0, 6], [1, 2], [2, 0], [0, 2],
]
const CONFIANZAS = [0.97, 0.94, 0.91, 0.98, 0.96, 0.89, 0.95, 0.93, 0.97, 0.92]

const PERIODO_ESCANEO = 6 // s
/** Alto de cada entrepaño, en % de la zona: las cajas escalan con la pantalla y nunca se cruzan. */
const ALTO_ENTREPANO = 22

/** Escala con la pantalla, con un tope para que en pantallas altas las cajas no se estiren. */
function altoCaja(p: Producto, extra = 0) {
  return `min(calc(${(p.alto / 84) * 100}% - 14px + ${extra}px), ${Math.round(p.alto * 1.5) + extra}px)`
}

export function Vitrina({ compacta = false }: { compacta?: boolean }) {
  const quieta = useReducedMotion()
  const [paso, setPaso] = useState(0)

  useEffect(() => {
    if (quieta || compacta) return
    const deteccion = setInterval(() => setPaso((p) => (p + 1) % RECORRIDO.length), 1700)
    return () => clearInterval(deteccion)
  }, [quieta, compacta])

  const [iEntrepano, iProducto] = RECORRIDO[paso]
  const enfocado = ENTREPANOS[iEntrepano].productos[iProducto]

  return (
    <div className="bg-ink-950 relative isolate flex h-full w-full flex-col overflow-hidden text-white" aria-hidden>
      {/* Retícula de puntos + brillo que la recorre */}
      <div className="reticula-puntos absolute inset-0 opacity-70" />
      {!quieta && <div className="reticula-brillo absolute inset-0" />}

      {/* Línea de escaneo */}
      {!quieta && !compacta && (
        <motion.div
          className="absolute inset-x-0 z-20 h-px"
          style={{ background: "linear-gradient(90deg, transparent, #13b8ec 20%, #1e5da1 80%, transparent)" }}
          initial={{ top: "0%", opacity: 0 }}
          animate={{ top: ["0%", "100%"], opacity: [0, 1, 1, 0] }}
          transition={{ duration: PERIODO_ESCANEO, ease: "linear", repeat: Infinity, times: [0, 0.05, 0.9, 1] }}
        >
          <div className="absolute inset-x-0 -top-6 h-6 bg-gradient-to-b from-transparent to-[#13b8ec]/10" />
        </motion.div>
      )}

      {/* Zona de entrepaños: ocupa lo que deja libre el pie, así nada se monta sobre el titular */}
      <div className="relative min-h-0 flex-1">
        {ENTREPANOS.map((e, i) =>
          compacta && i !== 1 ? null : (
            <div
              key={e.etiqueta}
              className="absolute inset-x-0"
              style={compacta ? { top: "45%", height: 0 } : { top: `${e.y - ALTO_ENTREPANO}%`, height: `${ALTO_ENTREPANO}%` }}
            >
              {!compacta &&
                e.productos.map((p, j) => (
                  <motion.div
                    key={j}
                    className="producto-dither absolute bottom-[10px] rounded-[2px]"
                    style={{ left: `${p.x}%`, width: `${p.ancho}%`, height: altoCaja(p) }}
                    initial={quieta ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.9 + i * 0.25 + j * 0.05, duration: 0.5 }}
                  />
                ))}

              {/* Detección que salta de caja en caja */}
              {!compacta && iEntrepano === i && (
                <AnimatePresence mode="popLayout">
                  <Deteccion key={paso} producto={enfocado} confianza={CONFIANZAS[paso]} quieta={!!quieta} />
                </AnimatePresence>
              )}

              <motion.div
                className="riel-luz bg-haleon absolute bottom-0 left-[4%] h-[5px] origin-left rounded-full"
                style={{ width: `${e.largo * 92}%` }}
                initial={quieta ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.2 + i * 0.3, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              />
              <Etiqueta texto={e.etiqueta} retraso={0.5 + i * 0.3} quieta={!!quieta} />
            </div>
          ),
        )}
      </div>

      {/* Pie: el titular, en su propio espacio */}
      {!compacta && (
        <div className="relative z-30 shrink-0 px-12 pt-4 pb-12">
          <Titular quieta={!!quieta} />
        </div>
      )}
    </div>
  )
}

function Etiqueta({ texto, retraso, quieta }: { texto: string; retraso: number; quieta: boolean }) {
  const letras = useMemo(() => [...texto.toUpperCase()], [texto])
  return (
    <div className="micro text-haleon/90 absolute left-[4%] whitespace-pre" style={{ top: "calc(100% + 10px)" }}>
      {letras.map((l, i) => (
        <motion.span
          key={i}
          initial={quieta ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: retraso + i * 0.025, duration: 0.01 }}
        >
          {l}
        </motion.span>
      ))}
    </div>
  )
}

function Deteccion({ producto, confianza, quieta }: { producto: Producto; confianza: number; quieta: boolean }) {
  const margen = 6
  return (
    <motion.div
      className="pointer-events-none absolute z-20"
      style={{
        left: `calc(${producto.x}% - ${margen}px)`,
        width: `calc(${producto.ancho}% + ${margen * 2}px)`,
        bottom: 10 - margen,
        height: altoCaja(producto, margen * 2),
      }}
      initial={quieta ? false : { opacity: 0, scale: 1.25 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.25 } }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
    >
      {/* Hormigas en marcha mientras "decide" */}
      <motion.svg
        className="absolute inset-0 size-full overflow-visible"
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ delay: 0.55, duration: 0.2 }}
      >
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="none"
          stroke="#13b8ec"
          strokeWidth="1"
          strokeDasharray="4 4"
          className="animar-hormigas"
        />
      </motion.svg>

      {/* Corchetes que se cierran sobre la caja */}
      {(["top-0 left-0 border-t-[1.5px] border-l-[1.5px]", "top-0 right-0 border-t-[1.5px] border-r-[1.5px]", "bottom-0 left-0 border-b-[1.5px] border-l-[1.5px]", "right-0 bottom-0 border-r-[1.5px] border-b-[1.5px]"] as const).map(
        (pos, i) => (
          <motion.span
            key={pos}
            className={cn("border-efi-cyan absolute size-3", pos)}
            initial={quieta ? false : { opacity: 0, x: i % 2 ? 6 : -6, y: i < 2 ? -6 : 6 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ delay: 0.45, duration: 0.25 }}
          />
        ),
      )}

      {/* Lo que dice la máquina */}
      <motion.div
        className="micro bg-efi-cyan text-ink-950 absolute -top-5 left-0 rounded-[2px] px-1.5 py-px whitespace-nowrap"
        initial={quieta ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65, duration: 0.25 }}
      >
        {producto.sku} · {confianza.toFixed(2).replace(".", ",")}
      </motion.div>
    </motion.div>
  )
}

function Titular({ quieta }: { quieta: boolean }) {
  const palabras = "Cada entrepaño Haleon, verificado antes de que alguien lo pida.".split(" ")
  return (
    <h2 className="max-w-[520px] text-[32px] leading-[1.08] font-extrabold" style={{ fontVariationSettings: '"wdth" 112' }}>
      {palabras.map((p, i) => (
        <motion.span
          key={i}
          className="inline-block pr-[0.25em]"
          initial={quieta ? false : { opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ delay: 1.4 + i * 0.07, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {p}
        </motion.span>
      ))}
    </h2>
  )
}
