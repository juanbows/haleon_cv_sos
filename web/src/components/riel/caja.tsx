import { clase } from "@/domain/catalogo"
import type { Motivo } from "@/domain/reglas"
import type { SkuId } from "@/domain/tipos"
import { fmt } from "@/lib/formato"
import { cn } from "@/lib/utils"

export type ModoCaja = "color" | "maquina"

export const MOTIVOS: Record<Motivo, string> = {
  cara: "Cara válida",
  "apilado-valido": "Apilado válido",
  "apilado-con-cubo": "Apilado válido por tener cubo",
  "apilado-sin-cubo": "Apilado sin cubo: no cuenta",
  "apilado-no-valido": "Apilado no válido: no cuenta",
  criterio: "Regla de criterio: la decide el auditor",
  discrepancia: "Contado por la discrepancia D6",
  "parado-no-permitido": "Parado no permitido: no cuenta",
  fondo: "Producto al fondo: no cuenta",
  intruso: "No pertenece a Haleon",
  "no-identificable": "No identificable",
  "otro-haleon": "Referencia Haleon adicional: permitida, no suma",
  cubo: "Cubo: cuenta como cara",
  exhibidor: "Exhibidor contado como cara (supuesto D4)",
  "fuera-de-entrepano": "Fuera de su entrepaño: no suma aquí",
}

export const ALTO_UNIDAD = 64

/** Caja de producto dibujada a partir de su clase visual. No es una foto: es la reconstrucción del sistema. */
export function Caja({
  sku,
  modo,
  confianza,
  cuenta = true,
  motivo,
  parado,
  fondo,
  atenuada,
  resaltada,
  onEnter,
  onLeave,
}: {
  sku: SkuId
  modo: ModoCaja
  confianza?: number
  cuenta?: boolean
  motivo?: Motivo
  parado?: boolean
  fondo?: boolean
  atenuada?: boolean
  resaltada?: boolean
  onEnter?: () => void
  onLeave?: () => void
}) {
  const c = clase(sku)
  const alto = c.alto * ALTO_UNIDAD
  const intruso = c.tipo === "no-haleon"
  const duda = c.tipo === "desconocido"
  const baja = confianza !== undefined && confianza < 0.7 && !intruso && !duda
  const etiqueta = intruso
    ? `No pertenece a Haleon · ${fmt.d2(confianza ?? 0)}`
    : duda
      ? "No identificable"
      : `${c.nombre}${confianza !== undefined ? ` · ${fmt.d2(confianza)}` : ""}`
  const descripcion = [etiqueta, motivo ? MOTIVOS[motivo] : null, parado ? "Parado" : null].filter(Boolean).join(" — ")

  return (
    <div
      role="img"
      aria-label={descripcion}
      title={descripcion}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={cn(
        "group/caja relative w-full shrink-0 transition-[opacity,box-shadow] duration-200",
        atenuada && "opacity-25",
        fondo && "opacity-35 -translate-y-1 scale-90",
        !cuenta && !intruso && !duda && modo === "maquina" && "opacity-55"
      )}
      style={{ height: alto }}
    >
      {modo === "color" && <CajaColor sku={sku} />}
      {modo === "maquina" && (
        <>
          {intruso ? (
            <svg className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" aria-hidden>
              <rect
                x="0" y="0" width="100%" height="100%"
                className="fill-alerta/15 stroke-alerta animar-hormigas"
                strokeWidth="1.5" strokeDasharray="5 5"
              />
            </svg>
          ) : duda ? (
            <div className="border-ink-500 text-ink-300 absolute inset-0 flex items-center justify-center rounded-t-[2px] border-[1.5px] border-dashed text-sm">?</div>
          ) : (
            <div className={cn("absolute inset-0 rounded-t-[2px]", resaltada ? "bg-efi-cyan/25" : "bg-efi-cyan/10")} />
          )}
          {!intruso && !duda && <Corchetes tono={baja ? "aviso" : !cuenta ? "apagado" : "cian"} cerrado={resaltada} />}
          {!cuenta && !intruso && !duda && (
            <span className="micro text-ink-300 absolute top-0.5 right-1 text-[9px]" aria-hidden>×</span>
          )}
          <span
            className={cn(
              "pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 -translate-x-1/2 rounded-[4px] border px-2 py-[2px] whitespace-nowrap",
              "bg-ink-900 micro text-[10px]",
              intruso ? "border-alerta text-alerta opacity-100" : "border-ink-800 text-white opacity-0 group-hover/caja:opacity-100",
              baja && "border-aviso text-aviso"
            )}
          >
            {intruso ? etiqueta : c.corto + (confianza !== undefined ? ` · ${fmt.d2(confianza)}` : "")}
          </span>
        </>
      )}
      {parado && modo === "maquina" && (
        <span className="micro text-efi-cyan absolute -top-3.5 left-0 text-[9px]" aria-hidden>↕</span>
      )}
    </div>
  )
}

function CajaColor({ sku }: { sku: SkuId }) {
  const c = clase(sku)
  const intruso = c.tipo === "no-haleon"
  const duda = c.tipo === "desconocido"
  const botella = sku === "SC"
  return (
    <div
      className={cn(
        "absolute inset-0 flex items-end justify-center overflow-hidden px-0.5 pb-1",
        botella ? "rounded-t-[40%]" : "rounded-t-[2px]",
        (c.tipo === "cubo" || c.tipo === "exhibidor") && "ring-1 ring-white/30 ring-inset"
      )}
      style={{ background: intruso ? "#6b706b" : duda ? "#3a3f3a" : c.color, color: c.tinta }}
    >
      {botella && <span className="absolute top-0 left-1/2 h-2 w-1/3 -translate-x-1/2 rounded-b-sm bg-white/80" aria-hidden />}
      <span className="truncate text-center text-[9px] leading-[10px] font-semibold">
        {intruso ? "" : duda ? "?" : c.corto}
      </span>
      {(c.tipo === "cubo" || c.tipo === "exhibidor") && (
        <span className="micro absolute top-1 left-1 text-[8px] opacity-80">{c.tipo === "cubo" ? "Cubo" : "Exhib."}</span>
      )}
    </div>
  )
}

export function Corchetes({ tono = "cian", cerrado }: { tono?: "cian" | "aviso" | "apagado"; cerrado?: boolean }) {
  const color = tono === "cian" ? "border-efi-cyan" : tono === "aviso" ? "border-aviso" : "border-ink-500"
  if (cerrado) return <span className={cn("absolute inset-0 border-[1.5px]", color)} aria-hidden />
  const base = cn("absolute size-2.5", color)
  return (
    <span aria-hidden>
      <span className={cn(base, "top-0 left-0 border-t-[1.5px] border-l-[1.5px]")} />
      <span className={cn(base, "top-0 right-0 border-t-[1.5px] border-r-[1.5px]")} />
      <span className={cn(base, "bottom-0 left-0 border-b-[1.5px] border-l-[1.5px]")} />
      <span className={cn(base, "right-0 bottom-0 border-r-[1.5px] border-b-[1.5px]")} />
    </span>
  )
}
