import type { ReactNode } from "react"

export function Encabezado({
  ceja,
  titulo,
  acciones,
}: {
  ceja: ReactNode
  titulo: string
  acciones?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-4 pt-5 pb-5 sm:px-8 sm:pt-6">
      <div className="flex flex-col gap-1.5">
        <span className="micro text-ink-500">{ceja}</span>
        <h1 className="expandido text-[28px] leading-[34px] font-extrabold sm:text-[34px] sm:leading-[40px]">{titulo}</h1>
      </div>
      {acciones && <div className="flex items-center gap-3">{acciones}</div>}
    </header>
  )
}

/** Título de sección apoyado sobre un riel fino: el travesaño como divisor. */
export function TituloSeccion({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2 className="text-ink-500 max-w-full text-[13px] font-semibold">{children}</h2>
      <span className="bg-ink-100 h-px flex-1" />
      {extra}
    </div>
  )
}
