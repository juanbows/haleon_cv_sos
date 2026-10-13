"use client"

import { useState } from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"

const LOGOS = {
  haleon: { archivo: "/brand/haleon.png", proporcion: 6.41, etiqueta: "LOGO HALEON" },
  eficacia: { archivo: "/brand/eficacia.png", proporcion: 4.05, etiqueta: "LOGO EFICACIA" },
} as const

/**
 * Espacio de logo con la proporción real de cada marca. Si existe el archivo en
 * public/brand/ se muestra; si no, queda el marcador. Nunca recolorear ni deformar.
 */
export function LogoSlot({
  marca,
  alto = 16,
  negativo = false,
  neon = false,
}: {
  marca: keyof typeof LOGOS
  alto?: number
  negativo?: boolean
  /** Contorno tipo letrero de neón (pantalla de carga). Generado con `npm run logos:neon`. */
  neon?: boolean
}) {
  const logo = LOGOS[marca]
  const [falta, setFalta] = useState(false)
  const ancho = Math.round(alto * logo.proporcion)
  const archivo = neon
    ? logo.archivo.replace(".png", "-neon.png")
    : negativo
      ? logo.archivo.replace(".png", "-negativo.png")
      : logo.archivo

  if (falta) {
    return (
      <div
        style={{ width: ancho, height: alto }}
        className={cn(
          "flex items-center justify-center rounded-[3px] border border-dashed",
          negativo || neon ? "border-ink-500 text-ink-300" : "border-ink-300 text-ink-500"
        )}
        title={`Coloca el archivo en public${archivo}`}
      >
        <span className="font-mono text-[6px] tracking-wider">{logo.etiqueta}</span>
      </div>
    )
  }

  return (
    <Image
      src={archivo}
      alt={marca === "haleon" ? "Haleon" : "Eficacia"}
      width={ancho}
      height={alto}
      unoptimized
      onError={() => setFalta(true)}
      style={{ width: ancho, height: alto }}
    />
  )
}

/**
 * Las letras de Haleon llenan toda su altura; en Eficacia el texto ocupa menos de la mitad
 * por el óvalo. A igual altura, Haleon pesa el doble. Eficacia se dibuja 1,6 veces más alto
 * para que ambos ocupen el mismo ancho y se lean del mismo tamaño.
 */
const EQUILIBRIO_EFICACIA = 1.6

/** `alto` es la altura de las letras de Haleon. */
export function CoBrand({ alto = 12, negativo = false }: { alto?: number; negativo?: boolean }) {
  const altoEficacia = Math.round(alto * EQUILIBRIO_EFICACIA)
  return (
    <div className="flex items-center" style={{ gap: Math.round(alto * 0.9) }}>
      <LogoSlot marca="haleon" alto={alto} negativo={negativo} />
      <span className={cn("w-px", negativo ? "bg-ink-800" : "bg-ink-100")} style={{ height: altoEficacia }} />
      <LogoSlot marca="eficacia" alto={altoEficacia} negativo={negativo} />
    </div>
  )
}

export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="expandido text-[19px] font-extrabold leading-none whitespace-nowrap">Plan Victoria</span>
      <span className="bg-haleon inline-block h-[3px] w-4 rounded-[1px]" aria-hidden />
    </span>
  )
}
