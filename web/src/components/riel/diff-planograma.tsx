import type { FilaDiff, TipoFila } from "@/domain/alineacion"
import { clase } from "@/domain/catalogo"
import type { ColumnaObservada, ColumnaPlan, SkuId } from "@/domain/tipos"
import { cn } from "@/lib/utils"

const LEYENDA: Partial<Record<TipoFila, string>> = {
  faltante: "Falta",
  sustitucion: "Otro producto",
  desorden: "Fuera de orden",
  adicional: "Adicional",
  intruso: "No Haleon",
  hueco: "Hueco",
  duda: "Duda",
  "pila-distinta": "Pila distinta",
}

/**
 * Diff de planograma: lo esperado arriba, lo observado abajo, alineados columna por columna
 * como un diff de código. PLANTEAMIENTO §4.1.3 y prompt de diseño §5.2.
 */
export function DiffPlanograma({ filas, oscuro = true }: { filas: FilaDiff[]; oscuro?: boolean }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid w-max grid-flow-col gap-x-[3px]" style={{ gridTemplateRows: "auto 10px auto auto" }}>
        <span className={cn("micro sticky left-0 z-10 row-start-1 pr-2 self-end", oscuro ? "bg-ink-950 text-ink-300" : "bg-paper text-ink-500")}>Plan</span>
        <span className="row-start-2" />
        <span className={cn("micro sticky left-0 z-10 row-start-3 pr-2 self-start", oscuro ? "bg-ink-950 text-ink-300" : "bg-paper text-ink-500")}>Real</span>
        <span className="row-start-4" />
        {filas.map((f, i) => (
          <Fila key={i} fila={f} oscuro={oscuro} />
        ))}
      </div>
    </div>
  )
}

function Fila({ fila, oscuro }: { fila: FilaDiff; oscuro: boolean }) {
  const t = fila.tipo
  const destacada = t !== "igual"
  const tono =
    t === "intruso" ? "alerta" : t === "faltante" || t === "hueco" ? "neutro" : t === "adicional" || t === "duda" ? "punteado" : "aviso"
  return (
    <>
      <div className="row-start-1 flex flex-col-reverse justify-start self-end">
        {fila.plan ? <PilaPlan col={fila.plan} /> : <Vacio oscuro={oscuro} />}
      </div>
      <div className="row-start-2 flex justify-center">
        <span className={cn("w-px", destacada ? "bg-aviso" : oscuro ? "bg-ink-800" : "bg-ink-100")} />
      </div>
      <div
        className={cn(
          "relative row-start-3 flex flex-col-reverse self-start rounded-[3px]",
          destacada && tono === "aviso" && "ring-aviso ring-[1.5px]",
          destacada && tono === "alerta" && "ring-alerta ring-[1.5px]",
          destacada && tono === "punteado" && "outline-ink-500 outline-dashed outline-[1.5px]"
        )}
      >
        {fila.obs ? <PilaObs col={fila.obs} /> : <Faltante sku={fila.plan?.[0].sku} oscuro={oscuro} />}
      </div>
      <span className={cn("micro row-start-4 h-4 text-center text-[9px]", t === "intruso" ? "text-alerta" : "text-aviso")}>
        {destacada ? LEYENDA[t] : ""}
      </span>
    </>
  )
}

function Mini({ sku, atenuado }: { sku: SkuId; atenuado?: boolean }) {
  const c = clase(sku)
  const intruso = c.tipo === "no-haleon"
  return (
    <span
      title={intruso ? "No pertenece a Haleon" : c.nombre}
      className={cn("flex items-center justify-center overflow-hidden rounded-[2px] px-0.5", atenuado && "opacity-40")}
      style={{
        width: Math.max(22, c.ancho * 38),
        height: Math.max(16, c.alto * 38),
        background: intruso ? "#6b706b" : c.tipo === "desconocido" ? "#3a3f3a" : c.color,
        color: c.tinta,
      }}
    >
      <span className="truncate text-[8px] leading-none font-semibold">{intruso || c.tipo === "desconocido" ? "?" : c.corto}</span>
    </span>
  )
}

function PilaPlan({ col }: { col: ColumnaPlan }) {
  return col.map((i, k) => <Mini key={k} sku={i.sku} />)
}

function PilaObs({ col }: { col: ColumnaObservada }) {
  if ("hueco" in col) {
    return (
      <span className="text-ink-500 tramado micro flex h-6 items-center justify-center rounded-[2px] px-1 text-[8px]" style={{ width: Math.max(30, col.hueco * 4) }}>
        {col.hueco} cm
      </span>
    )
  }
  return col.map((i, k) => <Mini key={k} sku={i.sku} atenuado={i.fondo} />)
}

function Vacio({ oscuro }: { oscuro: boolean }) {
  return <span className={cn("block h-4 w-[22px] rounded-[2px] border border-dashed", oscuro ? "border-ink-800" : "border-ink-100")} />
}

function Faltante({ sku, oscuro }: { sku?: SkuId; oscuro: boolean }) {
  const c = sku ? clase(sku) : undefined
  return (
    <span
      title={c ? `Falta: ${c.nombre}` : "Falta"}
      className={cn("tramado rounded-[2px] border", oscuro ? "border-ink-700 text-ink-700" : "border-ink-300 text-ink-300")}
      style={{ width: Math.max(22, (c?.ancho ?? 0.8) * 38), height: Math.max(16, (c?.alto ?? 0.5) * 38) }}
    />
  )
}
