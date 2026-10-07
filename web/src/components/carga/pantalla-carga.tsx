"use client"

// Pantalla de carga al abrir la web (inspirada en docs/diseno/pantalla-carga-mock.jpeg).
// Se muestra una vez por pestaña: un script en línea (ScriptCarga) la oculta antes de
// pintar si ya se vio, para que recargar una página no la repita ni parpadee.
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { LogoSlot } from "@/components/shell/logo-slot"
import { cn } from "@/lib/utils"

export const CLAVE_CARGA = "plan-victoria-carga"

/** Duración mínima de la animación: lo justo para que se lea, sin hacer esperar. */
const DURACION_MINIMA = 2400

const ESTADOS = ["Conectando con la base", "Calibrando rieles", "Leyendo planogramas", "Contando caras"]

const RADIO = 84
const PARTICULAS = Array.from({ length: 22 }, (_, i) => {
  const angulo = (i / 22) * Math.PI * 2 + (i % 3) * 0.35
  const distancia = 112 + ((i * 37) % 46)
  // Enteros: con decimales largos el HTML del servidor y el del navegador no coinciden al hidratar.
  return { x: Math.round(Math.cos(angulo) * distancia), y: Math.round(Math.sin(angulo) * distancia), retraso: ((i * 23) % 220) / 100, tam: 1 + (i % 3) }
})
const CHISPAS = Array.from({ length: 7 }, (_, i) => ({ desvio: (i - 3) * 9, largo: 14 + ((i * 7) % 18), retraso: i * 0.11 }))

export function PantallaCarga() {
  const quieta = useReducedMotion()
  const [visible, setVisible] = useState(true)
  const [progreso, setProgreso] = useState(0)
  const marco = useRef<number>(0)

  useEffect(() => {
    let vista = false
    try {
      vista = sessionStorage.getItem(CLAVE_CARGA) === "1"
    } catch {}
    if (vista) {
      // Ya oculta por CSS desde antes de pintar; aquí solo se desmonta.
      marco.current = requestAnimationFrame(() => setVisible(false))
      return () => cancelAnimationFrame(marco.current)
    }

    let cargada = document.readyState === "complete"
    const alCargar = () => (cargada = true)
    window.addEventListener("load", alCargar)

    const inicio = performance.now()
    const duracion = quieta ? 500 : DURACION_MINIMA
    const avanzar = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion)
      const suave = 1 - Math.pow(1 - t, 3)
      // Hasta que el navegador termine de cargar, el anillo se detiene en 92 %.
      const valor = Math.round(suave * (cargada ? 100 : 92))
      setProgreso(valor)
      if (valor >= 100) {
        try {
          sessionStorage.setItem(CLAVE_CARGA, "1")
        } catch {}
        setTimeout(() => setVisible(false), quieta ? 100 : 550)
        return
      }
      marco.current = requestAnimationFrame(avanzar)
    }
    marco.current = requestAnimationFrame(avanzar)
    return () => {
      cancelAnimationFrame(marco.current)
      window.removeEventListener("load", alCargar)
    }
  }, [quieta])

  const completo = progreso >= 100
  const estado = ESTADOS[Math.min(ESTADOS.length - 1, Math.floor(progreso / 25))]
  const anguloPunta = (progreso / 100) * 360 - 90

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          id="pantalla-carga"
          role="status"
          aria-live="polite"
          aria-label={`Cargando Plan Victoria, ${progreso} por ciento`}
          className="bg-ink-950 fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-4 text-white"
          exit={{ opacity: 0, scale: 1.03, filter: "blur(6px)" }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Fondo: retícula de puntos y dos focos de luz con los colores de las marcas */}
          <div className="reticula-puntos absolute inset-0 opacity-40" />
          <motion.div
            aria-hidden
            className="absolute -bottom-40 -left-40 size-[520px] rounded-full bg-[#13b8ec]/20 blur-[120px]"
            animate={quieta ? undefined : { opacity: [0.5, 0.9, 0.5] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            aria-hidden
            className="bg-haleon/15 absolute -top-40 -right-40 size-[520px] rounded-full blur-[120px]"
            animate={quieta ? undefined : { opacity: [0.9, 0.5, 0.9] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* Marco con corchetes de detección */}
          <motion.div
            className="relative flex w-full max-w-[760px] flex-col items-center px-6 py-10 sm:px-12 sm:py-12"
            initial={quieta ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="absolute inset-0 rounded-[6px] border border-[#13b8ec]/20 shadow-[0_0_40px_-8px_rgb(19_184_236/0.35),inset_0_0_40px_-12px_rgb(19_184_236/0.25)]" />
            {(["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"] as const).map(
              (pos, i) => (
                <motion.span
                  key={pos}
                  aria-hidden
                  className={cn("border-efi-cyan absolute size-12 [filter:drop-shadow(0_0_6px_rgb(19_184_236/0.9))]", pos)}
                  initial={quieta ? false : { opacity: 0, x: i % 2 ? 24 : -24, y: i < 2 ? -24 : 24 }}
                  animate={completo ? { opacity: 0, x: i % 2 ? 30 : -30, y: i < 2 ? -30 : 30 } : { opacity: 1, x: 0, y: 0 }}
                  transition={{ delay: completo ? 0 : 0.15 + i * 0.06, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                />
              ),
            )}
            {/* Muescas laterales, como en el mock */}
            <span aria-hidden className="bg-efi-cyan/50 absolute top-1/2 -left-px h-16 w-[2px] -translate-y-1/2" />
            <span aria-hidden className="bg-efi-cyan/50 absolute top-1/2 -right-px h-16 w-[2px] -translate-y-1/2" />

            {/* Haleon */}
            <motion.div
              className="[filter:drop-shadow(0_0_10px_rgb(255_255_255/0.25))]"
              initial={quieta ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.5 }}
            >
              <LogoSlot marca="haleon" alto={26} negativo />
            </motion.div>

            {/* Anillo de progreso + Eficacia */}
            <div className="mt-8 flex flex-col items-center gap-8 sm:flex-row sm:gap-12">
              <div className="relative size-[220px] shrink-0">
                {/* Partículas que titilan alrededor */}
                {!quieta &&
                  PARTICULAS.map((p, i) => (
                    <motion.span
                      key={i}
                      aria-hidden
                      className={cn("absolute rounded-full", i % 2 ? "bg-haleon" : "bg-efi-cyan")}
                      style={{ left: 110 + p.x, top: 110 + p.y, width: p.tam, height: p.tam }}
                      animate={{ opacity: [0, 1, 0], scale: [0.5, 1.4, 0.5] }}
                      transition={{ duration: 2.2, repeat: Infinity, delay: p.retraso }}
                    />
                  ))}

                <svg viewBox="0 0 220 220" className="absolute inset-0 size-full" aria-hidden>
                  <defs>
                    <linearGradient id="carga-degradado" x1="0" y1="1" x2="1" y2="0">
                      <stop offset="0%" stopColor="#1e5da1" />
                      <stop offset="45%" stopColor="#13b8ec" />
                      <stop offset="100%" stopColor="#30ea03" />
                    </linearGradient>
                    <filter id="carga-brillo" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="4" result="difuso" />
                      <feMerge>
                        <feMergeNode in="difuso" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Marcas exteriores que giran despacio */}
                  <motion.g
                    style={{ originX: "110px", originY: "110px" }}
                    animate={quieta ? undefined : { rotate: -360 }}
                    transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                  >
                    {Array.from({ length: 60 }, (_, i) => (
                      <line
                        key={i}
                        x1="110"
                        y1="8"
                        x2="110"
                        y2={i % 5 === 0 ? 15 : 12}
                        stroke="#13b8ec"
                        strokeOpacity={i % 5 === 0 ? 0.5 : 0.2}
                        strokeWidth="1"
                        transform={`rotate(${i * 6} 110 110)`}
                      />
                    ))}
                  </motion.g>

                  {/* Pista y arco de progreso */}
                  <circle cx="110" cy="110" r={RADIO} fill="none" stroke="#1c201c" strokeWidth="9" />
                  <circle
                    cx="110"
                    cy="110"
                    r={RADIO}
                    fill="none"
                    stroke="url(#carga-degradado)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray="100"
                    strokeDashoffset={100 - progreso}
                    transform="rotate(-90 110 110)"
                    filter="url(#carga-brillo)"
                  />

                  {/* Anillo interior de escaneo */}
                  <motion.circle
                    cx="110"
                    cy="110"
                    r="66"
                    fill="none"
                    stroke="#13b8ec"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                    strokeDasharray="3 7"
                    style={{ originX: "110px", originY: "110px" }}
                    animate={quieta ? undefined : { rotate: 360 }}
                    transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                  />
                </svg>

                {/* Punta luminosa del arco, con chispas */}
                {progreso > 1 && !completo && (
                  <div aria-hidden className="absolute top-1/2 left-1/2 size-0" style={{ transform: `rotate(${anguloPunta}deg)` }}>
                    <span
                      className="absolute size-3 -translate-y-1/2 rounded-full bg-white shadow-[0_0_12px_4px_rgb(48_234_3/0.8)]"
                      style={{ left: RADIO - 6 }}
                    />
                    {!quieta &&
                      CHISPAS.map((c, i) => (
                        <motion.span
                          key={i}
                          className="bg-haleon absolute h-px origin-left rounded-full"
                          style={{ left: RADIO, width: c.largo, rotate: c.desvio }}
                          animate={{ x: [0, 22], opacity: [0, 1, 0], scaleX: [0.4, 1, 0.2] }}
                          transition={{ duration: 0.7, repeat: Infinity, delay: c.retraso, ease: "easeOut" }}
                        />
                      ))}
                  </div>
                )}

                {/* Porcentaje */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <motion.p
                    className="cifra text-[44px] leading-none font-medium tabular-nums"
                    animate={completo ? { scale: [1, 1.12, 1], color: ["#ffffff", "#30ea03", "#ffffff"] } : undefined}
                    transition={{ duration: 0.5 }}
                  >
                    {progreso}
                    <span className="text-haleon text-[22px]">%</span>
                  </motion.p>
                  <p className="micro text-ink-300 mt-2">{completo ? "Listo" : "Cargando"}</p>
                </div>

                {/* Destello al completar */}
                <AnimatePresence>
                  {completo && !quieta && (
                    <motion.span
                      aria-hidden
                      className="border-haleon absolute inset-[18px] rounded-full border-2"
                      initial={{ opacity: 0.9, scale: 1 }}
                      animate={{ opacity: 0, scale: 1.35 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  )}
                </AnimatePresence>
              </div>

              {/* Eficacia */}
              <motion.div
                className="[filter:drop-shadow(0_0_12px_rgb(19_184_236/0.35))]"
                initial={quieta ? false : { opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4, duration: 0.5 }}
              >
                <LogoSlot marca="eficacia" alto={44} negativo />
              </motion.div>
            </div>

            {/* Texto */}
            <div className="mt-9 flex flex-col items-center gap-2 text-center">
              <p className="micro text-ink-100 text-[12px] tracking-[0.18em]">Cargando Plan Victoria</p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={estado}
                  className="micro text-efi-cyan normal-case tracking-[0.06em]"
                  initial={quieta ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.25 }}
                >
                  {estado}
                  <PuntosCarga quieta={!!quieta} />
                </motion.p>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function PuntosCarga({ quieta }: { quieta: boolean }) {
  if (quieta) return <span>…</span>
  return (
    <span className="inline-flex">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}>
          .
        </motion.span>
      ))}
    </span>
  )
}

/**
 * Corre antes de pintar: si esta pestaña ya vio la pantalla de carga, la oculta por CSS
 * para que recargar una página no la muestre de nuevo (ni un instante).
 */
export function ScriptCarga() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{
        __html: `try{if(sessionStorage.getItem("${CLAVE_CARGA}")==="1")document.documentElement.dataset.carga="vista"}catch(e){}`,
      }}
    />
  )
}
