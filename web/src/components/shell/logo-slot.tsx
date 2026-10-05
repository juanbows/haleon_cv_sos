"use client"

import { useState } from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"

const LOGOS = {
  haleon: { archivo: "/brand/haleon.svg", proporcion: 6.42, etiqueta: "LOGO HALEON" },
  eficacia: { archivo: "/brand/eficacia.svg", proporcion: 4.02, etiqueta: "LOGO EFICACIA" },
} as const

/**
 * Espacio de logo con la proporción real de cada marca. Si existe el archivo en
 * public/brand/ se muestra; si no, queda el marcador. Nunca recolorear ni deformar.
 */
export function LogoSlot({
  marca,
  alto = 16,
  negativo = false,
}: {
  marca: keyof typeof LOGOS
  alto?: number
  negativo?: boolean
}) {
  const logo = LOGOS[marca]
  const [falta, setFalta] = useState(false)
  const ancho = Math.round(alto * logo.proporcion)
  const archivo = negativo ? logo.archivo.replace(".svg", "-negativo.svg") : logo.archivo

  if (falta) {
    return (
      <div
        style={{ width: ancho, height: alto }}
        className={cn(
          "flex items-center justify-center rounded-[3px] border border-dashed",
          negativo ? "border-ink-500 text-ink-300" : "border-ink-300 text-ink-500"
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

export function CoBrand({ alto = 16, negativo = false }: { alto?: number; negativo?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoSlot marca="haleon" alto={alto} negativo={negativo} />
      <span className={cn("h-4 w-px", negativo ? "bg-ink-800" : "bg-ink-100")} />
      <LogoSlot marca="eficacia" alto={alto} negativo={negativo} />
    </div>
  )
}

export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="expandido text-[22px] font-extrabold leading-none">Riel</span>
      <span className="bg-haleon inline-block h-[3px] w-4 rounded-[1px]" aria-hidden />
    </span>
  )
}
