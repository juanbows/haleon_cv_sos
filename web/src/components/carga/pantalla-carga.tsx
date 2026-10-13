"use client"

// Pantalla de carga al abrir la web (inspirada en docs/diseno/pantalla-carga-mock.jpeg).
// Se muestra una vez por pestaña: un script en línea (ScriptCarga) la oculta antes de
// pintar si ya se vio, para que recargar una página no la repita ni parpadee.
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { LogoSlot } from "@/components/shell/logo-slot"
import { CLAVE_CARGA, EVENTO_CARGA_LISTA, ID_CONTENIDO } from "@/lib/carga"
import { cn } from "@/lib/utils"

/** Duración mínima de la animación: lo justo para que se lea, sin hacer esperar. */
const DURACION_MINIMA = 2400

// Geometría del anillo (viewBox 240 × 240, centro 120)
const C = 120
const R_EXTERIOR = 92
const R_INTERIOR = 70

// Enteros: con decimales largos el HTML del servidor y el del navegador no coinciden al hidratar.
const PARTICULAS = Array.from({ length: 22 }, (_, i) => {
  const angulo = (i / 22) * Math.PI * 2 + (i % 3) * 0.35
  const distancia = 118 + ((i * 37) % 44)
  return { x: Math.round(Math.cos(angulo) * distancia), y: Math.round(Math.sin(angulo) * distancia), retraso: ((i * 23) % 220) / 100, tam: 1 + (i % 3) }
})
const CHISPAS = Array.from({ length: 7 }, (_, i) => ({ desvio: (i - 3) * 9, largo: 14 + ((i * 7) % 18), retraso: i * 0.11 }))

/** Punto sobre una circunferencia del anillo; grados desde las 12 en sentido horario. */
function punto(radio: number, grados: number) {
  const a = ((grados - 90) * Math.PI) / 180
  return `${Math.round(C + radio * Math.cos(a))} ${Math.round(C + radio * Math.sin(a))}`
}
function arco(radio: number, desde: number, hasta: number) {
  const grande = hasta - desde > 180 ? 1 : 0
  return `M ${punto(radio, desde)} A ${radio} ${radio} 0 ${grande} 1 ${punto(radio, hasta)}`
}

/** Estelas de energía que corren por fuera del anillo. */
const ESTELAS = [
  { d: arco(106, 200, 330), duracion: 2.4, retraso: 0 },
  { d: arco(112, 20, 150), duracion: 2.9, retraso: 0.6 },
  { d: arco(100, 110, 240), duracion: 2.2, retraso: 1.1 },
  { d: arco(116, 280, 400), duracion: 3.2, retraso: 0.3 },
]
/** Volutas de humo luminoso, como en el mock (a la izquierda y abajo del anillo). */
const VOLUTAS = [
  "M 30 150 C 10 120, 40 95, 25 70 S 45 30, 70 22",
  "M 48 196 C 30 180, 58 160, 40 140",
  "M 205 40 C 222 58, 214 76, 232 92",
]
/** Destellos fijos alrededor del anillo (grados). */
const DESTELLOS = [
  { angulo: 40, retraso: 0.2 },
  { angulo: 135, retraso: 0.9 },
  { angulo: 215, retraso: 0.5 },
  { angulo: 300, retraso: 1.3 },
]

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

    // La página de abajo no recibe foco ni clics mientras dura la animación.
    const contenido = document.getElementById(ID_CONTENIDO)
    contenido?.setAttribute("inert", "")
    const terminar = () => {
      contenido?.removeAttribute("inert")
      document.documentElement.dataset.cargaLista = "1"
      window.dispatchEvent(new Event(EVENTO_CARGA_LISTA))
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
        setTimeout(() => {
          setVisible(false)
          terminar()
        }, quieta ? 100 : 550)
        return
      }
      marco.current = requestAnimationFrame(avanzar)
    }
    marco.current = requestAnimationFrame(avanzar)
    return () => {
      cancelAnimationFrame(marco.current)
      window.removeEventListener("load", alCargar)
      contenido?.removeAttribute("inert")
    }
  }, [quieta])

  const completo = progreso >= 100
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
            className="relative flex w-full max-w-[780px] flex-col items-center px-6 py-10 sm:px-12 sm:py-12"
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

            {/* Haleon en neón: se enciende parpadeando, como un letrero */}
            <Neon quieta={!!quieta} retraso={0.25} brillo="blanco">
              <LogoSlot marca="haleon" alto={30} neon />
            </Neon>

            {/* Anillo doble + Eficacia */}
            <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
              <AnilloDoble progreso={progreso} completo={completo} anguloPunta={anguloPunta} quieta={!!quieta} />

              <Neon quieta={!!quieta} retraso={0.55} brillo="azul">
                <LogoSlot marca="eficacia" alto={46} neon />
              </Neon>
            </div>

            {/* Texto en dos líneas */}
            <motion.div
              className="mt-7 flex flex-col items-center gap-1 text-center font-light tracking-[0.08em] text-[#cdeefa] uppercase [text-shadow:0_0_14px_rgb(19_184_236/0.55)]"
              initial={quieta ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.5 }}
            >
              <p className="text-[17px] sm:text-[21px]">{completo ? "Plan Victoria listo" : "Cargando Plan Victoria"}</p>
              <p className="text-[15px] sm:text-[18px]">
                Espere un momento
                <PuntosCarga quieta={!!quieta} />
              </p>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Envoltura que enciende un logo como tubo de neón: parpadeo al encender y halo. */
function Neon({
  children,
  retraso,
  brillo,
  quieta,
}: {
  children: React.ReactNode
  retraso: number
  brillo: "blanco" | "azul"
  quieta: boolean
}) {
  return (
    <motion.div
      className={
        brillo === "blanco"
          ? "[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_6px_rgb(255_255_255/0.75))_drop-shadow(0_0_16px_rgb(48_234_3/0.35))]"
          : "[filter:drop-shadow(0_0_1px_#9fd0ff)_drop-shadow(0_0_7px_rgb(79_156_245/0.85))_drop-shadow(0_0_18px_rgb(19_184_236/0.4))]"
      }
      initial={quieta ? false : { opacity: 0 }}
      animate={{ opacity: quieta ? 1 : [0, 1, 0.15, 1, 0.45, 1] }}
      transition={{ delay: retraso, duration: 0.9, times: [0, 0.15, 0.3, 0.5, 0.7, 1] }}
    >
      {children}
    </motion.div>
  )
}

function AnilloDoble({
  progreso,
  completo,
  anguloPunta,
  quieta,
}: {
  progreso: number
  completo: boolean
  anguloPunta: number
  quieta: boolean
}) {
  return (
    <div className="relative size-[240px] shrink-0">
      {/* Partículas que titilan alrededor */}
      {!quieta &&
        PARTICULAS.map((p, i) => (
          <motion.span
            key={i}
            aria-hidden
            className={cn("absolute rounded-full", i % 2 ? "bg-haleon" : "bg-efi-cyan")}
            style={{ left: C + p.x, top: C + p.y, width: p.tam, height: p.tam }}
            animate={{ opacity: [0, 1, 0], scale: [0.5, 1.4, 0.5] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: p.retraso }}
          />
        ))}

      <svg viewBox="0 0 240 240" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="carga-exterior" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#1e5da1" />
            <stop offset="45%" stopColor="#13b8ec" />
            <stop offset="100%" stopColor="#30ea03" />
          </linearGradient>
          <linearGradient id="carga-interior" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#13b8ec" />
            <stop offset="100%" stopColor="#1e5da1" />
          </linearGradient>
          <linearGradient id="carga-estela" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#13b8ec" stopOpacity="0" />
            <stop offset="50%" stopColor="#7df9ff" />
            <stop offset="100%" stopColor="#30ea03" stopOpacity="0" />
          </linearGradient>
          <filter id="carga-brillo" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="difuso" />
            <feMerge>
              <feMergeNode in="difuso" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="carga-humo" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" result="difuso" />
            <feMerge>
              <feMergeNode in="difuso" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Volutas de humo luminoso */}
        {!quieta &&
          VOLUTAS.map((d, i) => (
            <motion.path
              key={i}
              d={d}
              fill="none"
              stroke={i === 2 ? "#30ea03" : "#13b8ec"}
              strokeWidth="1.8"
              strokeLinecap="round"
              filter="url(#carga-humo)"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 0.95, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.7, ease: "easeInOut" }}
            />
          ))}

        {/* Halo fino exterior */}
        <circle cx={C} cy={C} r="106" fill="none" stroke="#13b8ec" strokeOpacity="0.12" strokeWidth="1" />

        {/* Arco exterior: el progreso */}
        <circle cx={C} cy={C} r={R_EXTERIOR} fill="none" stroke="#151915" strokeWidth="11" />
        <circle
          cx={C}
          cy={C}
          r={R_EXTERIOR}
          fill="none"
          stroke="url(#carga-exterior)"
          strokeWidth="11"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - progreso}
          transform={`rotate(-90 ${C} ${C})`}
          filter="url(#carga-brillo)"
        />

        {/* Arco interior: arranca abajo y acompaña al exterior */}
        <circle cx={C} cy={C} r={R_INTERIOR} fill="none" stroke="#121512" strokeWidth="7" />
        <circle
          cx={C}
          cy={C}
          r={R_INTERIOR}
          fill="none"
          stroke="url(#carga-interior)"
          strokeWidth="7"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - progreso * 0.78}
          transform={`rotate(90 ${C} ${C})`}
          filter="url(#carga-brillo)"
        />

        {/* Estelas de energía que corren por fuera */}
        {!quieta &&
          ESTELAS.map((e, i) => (
            <motion.path
              key={i}
              d={e.d}
              fill="none"
              stroke="url(#carga-estela)"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="28 72"
              filter="url(#carga-humo)"
              animate={{ strokeDashoffset: [100, -28], opacity: [0, 1, 1, 0] }}
              transition={{ duration: e.duracion, repeat: Infinity, delay: e.retraso, ease: "easeInOut", times: [0, 0.2, 0.8, 1] }}
            />
          ))}
      </svg>

      {/* Destellos alrededor del anillo */}
      {!quieta &&
        DESTELLOS.map((d, i) => (
          <div key={i} aria-hidden className="absolute top-1/2 left-1/2 size-0" style={{ transform: `rotate(${d.angulo - 90}deg)` }}>
            <motion.span
              className="absolute top-0 h-px origin-left rounded-full bg-gradient-to-r from-white/80 via-[#7df9ff]/60 to-transparent"
              style={{ left: 104, width: 30 }}
              animate={{ opacity: [0, 1, 0], scaleX: [0.2, 1, 0.3] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: d.retraso, ease: "easeOut" }}
            />
          </div>
        ))}

      {/* Punta luminosa del arco exterior: destello en cruz y chispas */}
      {progreso > 1 && !completo && (
        <div aria-hidden className="absolute top-1/2 left-1/2 size-0" style={{ transform: `rotate(${anguloPunta}deg)` }}>
          <span className="absolute size-3 -translate-y-1/2 rounded-full bg-white shadow-[0_0_14px_5px_rgb(48_234_3/0.85)]" style={{ left: R_EXTERIOR - 6 }} />
          {!quieta && (
            <motion.span
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: R_EXTERIOR }}
              animate={{ rotate: [0, 90], scale: [0.8, 1.15, 0.8] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            >
              <span className="absolute top-1/2 left-1/2 h-px w-9 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-transparent via-white to-transparent" />
              <span className="absolute top-1/2 left-1/2 h-9 w-px -translate-x-1/2 -translate-y-1/2 bg-gradient-to-b from-transparent via-white to-transparent" />
            </motion.span>
          )}
          {!quieta &&
            CHISPAS.map((c, i) => (
              <motion.span
                key={i}
                className="bg-haleon absolute h-px origin-left rounded-full"
                style={{ left: R_EXTERIOR, width: c.largo, rotate: c.desvio }}
                animate={{ x: [0, 22], opacity: [0, 1, 0], scaleX: [0.4, 1, 0.2] }}
                transition={{ duration: 0.7, repeat: Infinity, delay: c.retraso, ease: "easeOut" }}
              />
            ))}
        </div>
      )}

      {/* Porcentaje con el degradado cian → verde */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.p
          className="from-efi-cyan to-haleon bg-gradient-to-r bg-clip-text text-[46px] leading-none font-normal text-transparent tabular-nums [filter:drop-shadow(0_0_10px_rgb(19_184_236/0.45))]"
          animate={completo ? { scale: [1, 1.12, 1] } : undefined}
          transition={{ duration: 0.5 }}
        >
          {progreso}%
        </motion.p>
      </div>

      {/* Destello al completar */}
      <AnimatePresence>
        {completo && !quieta && (
          <motion.span
            aria-hidden
            className="border-haleon absolute inset-[22px] rounded-full border-2"
            initial={{ opacity: 0.9, scale: 1 }}
            animate={{ opacity: 0, scale: 1.35 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </div>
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
