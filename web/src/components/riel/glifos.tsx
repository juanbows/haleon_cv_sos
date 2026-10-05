import { CATEGORIAS } from "@/domain/catalogo"
import type { ResultadoMedicion } from "@/domain/reglas"
import type { Categoria } from "@/domain/tipos"
import { cn } from "@/lib/utils"

/**
 * La categoría se dibuja como su número de entrepaños: Diamante 5, Oro 4, Plata 3, Bronce 2.
 * Sin medallas ni metales aunque el material impreso del programa los use.
 */
export function GlifoCategoria({
  categoria,
  conNombre = true,
  oscuro = false,
  className,
}: {
  categoria: Categoria
  conNombre?: boolean
  oscuro?: boolean
  className?: string
}) {
  const { nombre, entrepanos } = CATEGORIAS[categoria]
  return (
    <span className={cn("inline-flex items-center gap-2", className)} title={`${nombre} · ${entrepanos} entrepaños`}>
      <span className="flex flex-col gap-[2px]" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "block h-[2px] w-3.5 rounded-[1px]",
              i >= 5 - entrepanos ? (oscuro ? "bg-white" : "bg-ink-950") : oscuro ? "bg-ink-800" : "bg-ink-100"
            )}
          />
        ))}
      </span>
      {conNombre && <span className="expandido text-[12px] font-bold uppercase">{nombre}</span>}
    </span>
  )
}

/** Medidor del indicador de exhibición (0-50). Fórmula provisional, §6.13. */
export function MedidorExhibicion({
  puntaje,
  completa = true,
  oscuro = false,
  ancho = 120,
}: {
  puntaje: number
  completa?: boolean
  oscuro?: boolean
  ancho?: number
}) {
  const lleno = (puntaje / 50) * 100
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={cn("relative block h-2 overflow-hidden rounded-[2px]", oscuro ? "bg-ink-800" : "bg-ink-100")}
        style={{ width: ancho }}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={50}
        aria-valuenow={puntaje}
        aria-label="Indicador de exhibición"
      >
        <span
          className={cn("absolute inset-y-0 left-0", completa ? "bg-haleon" : "tramado text-ink-500")}
          style={{ width: `${lleno}%` }}
        />
      </span>
      <span className={cn("cifra text-[12px]", oscuro ? "text-white" : "text-ink-950")}>
        {puntaje}
        <span className={oscuro ? "text-ink-300" : "text-ink-500"}> / 50</span>
      </span>
    </span>
  )
}

/** Micro-góndola: una barra por entrepaño. Verde = todos sus grupos cumplen; ámbar = alguno no; tramado = no visible. */
export function GlifoGondola({ resultado, oscuro = false }: { resultado: ResultadoMedicion; oscuro?: boolean }) {
  return (
    <span className="flex w-4 flex-col gap-[2px]" aria-hidden>
      {resultado.entrepanos.map((e) => {
        const estado = !e.visible ? "no-visible" : e.grupos.every((g) => g.cumple) ? "ok" : "falla"
        return (
          <span
            key={e.plan.prioridad}
            className={cn(
              "block h-[4px] w-4 rounded-[1px]",
              estado === "ok" && (oscuro ? "bg-haleon" : "bg-haleon-700"),
              estado === "falla" && "bg-aviso",
              estado === "no-visible" && "tramado text-ink-500 bg-transparent"
            )}
          />
        )
      })}
    </span>
  )
}

export function Chip({
  tono,
  children,
  className,
}: {
  tono: "ok" | "aviso" | "alerta" | "neutro" | "maquina"
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "cifra inline-flex items-center rounded-full px-2 py-[1px] text-[11px] leading-[18px] whitespace-nowrap",
        tono === "ok" && "bg-haleon text-ink-950",
        tono === "aviso" && "bg-aviso text-ink-950",
        tono === "alerta" && "bg-alerta text-ink-950",
        tono === "neutro" && "bg-ink-100 text-ink-950",
        tono === "maquina" && "bg-efi-cyan text-ink-950",
        className
      )}
    >
      {children}
    </span>
  )
}
