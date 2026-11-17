"use client"

// Sensores de movimiento del teléfono para la captura guiada: giro (nivel), inclinación (de frente) y
// velocidad de giro (quieto). Ver docs/CAPTURA_GUIADA.md §4.2.
import { useEffect, useRef, useState } from "react"

import { inclinacion } from "./calidad"

type ConPermiso = { requestPermission?: () => Promise<"granted" | "denied"> }

/**
 * En iPhone hay que pedir permiso para leer los sensores, y solo se puede dentro de un toque. Llamarla al
 * principio del manejador del clic, antes de cualquier `await`. En Android no pide nada.
 */
export function pedirPermisoSensores(): Promise<boolean> {
  const evento = typeof DeviceMotionEvent === "undefined" ? undefined : (DeviceMotionEvent as unknown as ConPermiso)
  if (!evento?.requestPermission) return Promise.resolve(true)
  return evento.requestPermission().then((r) => r === "granted").catch(() => false)
}

export interface LecturaSensores {
  /** Grados con signo respecto al horizonte; null sin acelerómetro. */
  nivel: number | null
  /** Grados que el teléfono se aparta de estar parado. */
  vertical: number | null
  /** Velocidad de giro en grados por segundo; null sin giroscopio. */
  giro: number | null
}

const SUAVIZADO = 0.2
const MS_REFRESCO = 150

/** Lee los sensores mientras `activo`, suavizados y a ~7 lecturas por segundo para no recargar la interfaz. */
export function useSensores(activo: boolean): LecturaSensores {
  const [lectura, setLectura] = useState<LecturaSensores>({ nivel: null, vertical: null, giro: null })
  const acumulado = useRef<LecturaSensores>({ nivel: null, vertical: null, giro: null })

  useEffect(() => {
    if (!activo || typeof window === "undefined") return
    const suave = (previo: number | null, nuevo: number) => (previo === null ? nuevo : previo + (nuevo - previo) * SUAVIZADO)

    function onMovimiento(e: DeviceMotionEvent) {
      const a = acumulado.current
      const g = e.accelerationIncludingGravity
      if (g && g.x !== null && g.y !== null && g.z !== null) {
        const inc = inclinacion({ x: g.x, y: g.y, z: g.z })
        if (inc) {
          a.nivel = suave(a.nivel, inc.nivel)
          a.vertical = suave(a.vertical, inc.vertical)
        }
      }
      const r = e.rotationRate
      if (r && (r.alpha !== null || r.beta !== null || r.gamma !== null)) {
        a.giro = suave(a.giro, Math.hypot(r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0))
      }
    }

    window.addEventListener("devicemotion", onMovimiento)
    const t = setInterval(() => setLectura({ ...acumulado.current }), MS_REFRESCO)
    return () => {
      window.removeEventListener("devicemotion", onMovimiento)
      clearInterval(t)
    }
  }, [activo])

  return lectura
}
