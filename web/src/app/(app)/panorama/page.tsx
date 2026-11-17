import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"

import { Encabezado, TituloSeccion } from "@/components/shell/encabezado"
import { GlifoCategoria } from "@/components/riel/glifos"
import { Kpi } from "@/components/riel/kpi"
import { TablaDroguerias } from "@/components/riel/tabla-droguerias"
import { CATEGORIAS, GRUPOS, RIELES } from "@/domain/catalogo"
import { RESULTADOS } from "@/domain/mediciones"
import type { Categoria, Grupo } from "@/domain/tipos"
import { fmt } from "@/lib/formato"

export const metadata: Metadata = { title: "Panorama" }

export default function Panorama() {
  const total = RESULTADOS.length
  const porCategoria = (Object.keys(CATEGORIAS) as Categoria[]).map((c) => {
    const rs = RESULTADOS.filter((r) => r.ficha.categoria === c)
    const grupos = rs.flatMap((r) => r.entrepanos.flatMap((e) => e.grupos.filter((g) => g.evaluado)))
    return {
      categoria: c,
      pdv: rs.length,
      pct: grupos.length ? (grupos.filter((g) => g.cumple).length / grupos.length) * 100 : 0,
    }
  })
  const bajo = RESULTADOS.flatMap((r) => r.gruposBajoMinimo)
  const pdvConBajo = RESULTADOS.filter((r) => r.gruposBajoMinimo.length > 0).length
  const alertas = RESULTADOS.reduce((n, r) => n + r.intrusos, 0)
  const promedio = RESULTADOS.reduce((n, r) => n + r.puntaje, 0) / total
  const incompletas = RESULTADOS.filter((r) => !r.completa).length

  const conteoGrupos = new Map<Grupo, number>()
  for (const r of RESULTADOS) {
    for (const g of new Set(r.gruposBajoMinimo.map((x) => x.grupo))) {
      conteoGrupos.set(g, (conteoGrupos.get(g) ?? 0) + 1)
    }
  }
  const masIncumplidos = [...conteoGrupos.entries()].sort((a, b) => b[1] - a[1])
  const maxIncumplido = Math.max(1, ...masIncumplidos.map(([, n]) => n))

  const recientes = RESULTADOS.flatMap((r) =>
    r.entrepanos.flatMap((e) =>
      e.cajas
        .filter((c) => c.motivo === "intruso")
        .map((c) => ({ r, e, c }))
    )
  ).slice(0, 3)

  const cinta = `${total} droguerías · ${RESULTADOS.reduce((n, r) => n + r.entrepanos.length, 0)} entrepaños · ${alertas} alertas por verificar · medición septiembre 2026`

  return (
    <div className="flex flex-col">
      <div className="bg-ink-950 flex h-[26px] items-center overflow-hidden" aria-label={cinta}>
        <div className="animar-cinta flex whitespace-nowrap" aria-hidden>
          {[0, 1].map((k) => (
            <span key={k} className="micro text-haleon px-4 sm:px-8">
              {cinta} &nbsp;·&nbsp; {cinta}
            </span>
          ))}
        </div>
      </div>

      <Encabezado
        ceja="Plan Victoria · medición septiembre 2026"
        titulo="Panorama"
        acciones={
          <Link
            href="/mediciones/nueva"
            className="bg-ink-950 inline-flex h-10 items-center gap-2 rounded-sm px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="size-4" /> Nueva medición
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 px-4 sm:gap-6 sm:px-8 xl:grid-cols-4">
        <Kpi
          etiqueta="Droguerías en el programa"
          valor={total}
          pie={porCategoria.map((c) => `${c.pdv} ${CATEGORIAS[c.categoria].nombre}`).join(" · ")}
        />
        <Kpi
          etiqueta="Exhibición promedio"
          valor={promedio}
          decimales={1}
          sufijo=" / 50"
          pie={`Provisional · ${incompletas} incompleta`}
        />
        <Kpi etiqueta="Grupos bajo mínimo" valor={bajo.length} pie={`en ${pdvConBajo} droguerías`} />
        <Kpi etiqueta="Alertas por verificar" valor={alertas} pie="productos no Haleon en entrepaños" />
      </div>

      <section className="px-4 sm:px-8 pt-7">
        <TituloSeccion>Grupos que cumplen su mínimo, por categoría</TituloSeccion>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:gap-x-8 sm:gap-y-3 xl:grid-cols-4">
          {porCategoria.map((c) => (
            <div key={c.categoria} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <GlifoCategoria categoria={c.categoria} />
                <span className="cifra text-[13px] font-semibold">{fmt.pct(c.pct)}</span>
              </div>
              <div className="bg-ink-100 h-2 overflow-hidden rounded-[2px]">
                <div className="bg-haleon h-full" style={{ width: `${c.pct}%` }} />
              </div>
              <span className="text-ink-500 text-[11px]">
                {c.pdv} {c.pdv === 1 ? "droguería" : "droguerías"} · {CATEGORIAS[c.categoria].entrepanos} entrepaños
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 sm:px-8 pt-7">
        <TituloSeccion>Droguerías</TituloSeccion>
        <TablaDroguerias resultados={RESULTADOS} />
      </section>

      <div className="grid grid-cols-1 gap-6 px-4 sm:px-8 pt-7 pb-10 lg:grid-cols-2">
          <section>
            <TituloSeccion>Grupos más incumplidos</TituloSeccion>
            <div className="border-ink-100 flex flex-col gap-3 rounded-md border bg-white p-4">
              {masIncumplidos.map(([g, n]) => (
                <div key={g} className="flex flex-col gap-1">
                  <div className="flex justify-between text-[12px]">
                    <span>{GRUPOS[g].nombre}</span>
                    <span className="cifra text-aviso-700">
                      {n} {n === 1 ? "droguería" : "droguerías"}
                    </span>
                  </div>
                  <div className="bg-ink-100 h-2 overflow-hidden rounded-[2px]">
                    <div className="bg-aviso h-full" style={{ width: `${(n / maxIncumplido) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <TituloSeccion
              extra={
                <Link href="/alertas" className="text-efi-blue text-[12px] font-semibold hover:underline">
                  Verificar →
                </Link>
              }
            >
              Alertas recientes
            </TituloSeccion>
            <div className="flex flex-col gap-2">
              {recientes.map(({ r, e, c }) => (
                <Link
                  key={`${r.medicion.id}-${e.plan.prioridad}-${c.columna}`}
                  href="/alertas"
                  className="border-ink-100 hover:border-ink-300 flex items-center gap-3 rounded-md border bg-white p-2.5 transition-colors"
                >
                  <span className="bg-ink-950 relative size-10 shrink-0 overflow-hidden rounded-[4px]">
                    <span className="border-alerta absolute inset-2 rounded-[2px] border-[1.5px] border-dashed" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[12px] font-semibold">
                      {r.ficha.nombre} · {r.ficha.ciudad}
                    </span>
                    <span className="text-alerta-700 text-[11px]">
                      No pertenece a Haleon · E{e.plan.prioridad} {RIELES[e.plan.riel].tipo}
                    </span>
                  </span>
                  <span className="cifra text-ink-500 ml-auto text-[10px]">{fmt.fecha(r.medicion.fecha)}</span>
                </Link>
              ))}
            </div>
          </section>
      </div>
    </div>
  )
}
