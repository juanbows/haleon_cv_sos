import type { Metadata } from "next"
import Link from "next/link"

import { Chip, GlifoCategoria, GlifoGondola, MedidorExhibicion } from "@/components/riel/glifos"
import { Encabezado, TituloSeccion } from "@/components/shell/encabezado"
import { CATEGORIAS, CUBOS, REGIONES } from "@/domain/catalogo"
import { DROGUERIAS } from "@/domain/droguerias"
import { resultadoDePdv } from "@/domain/mediciones"
import { fmt } from "@/lib/formato"

export const metadata: Metadata = { title: "Droguerías" }

export default function Droguerias() {
  return (
    <div className="flex flex-col pb-10">
      <Encabezado ceja="Plan Victoria · fichas de septiembre 2026" titulo="Droguerías" />
      <section className="px-4 sm:px-8">
        <TituloSeccion
          extra={<span className="text-ink-500 text-[12px]">La ficha decide contra cuál de los 16 planogramas de góndola se compara cada medición</span>}
        >
          {DROGUERIAS.length} droguerías inscritas
        </TituloSeccion>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {DROGUERIAS.map((d) => {
            const r = resultadoDePdv(d.id)
            const region = d.categoria === "plata" || d.categoria === "bronce" ? "Total país" : REGIONES[d.region]
            const qs = new URLSearchParams({ categoria: d.categoria, region: d.region, cubo: d.cubo }).toString()
            return (
              <article key={d.id} className="border-ink-100 flex flex-col rounded-md border bg-white">
                <header className="flex items-start justify-between gap-3 px-4 pt-4">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[15px] font-semibold">{d.nombre}</h3>
                    <span className="text-ink-500 text-[12px]">
                      {d.barrio}, {d.ciudad}
                    </span>
                  </div>
                  <GlifoCategoria categoria={d.categoria} />
                </header>

                <dl className="border-ink-100 mx-4 mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-y py-3 text-[12px]">
                  <div>
                    <dt className="micro text-ink-500">Entrepaños</dt>
                    <dd className="cifra">{CATEGORIAS[d.categoria].entrepanos} + Cuidado Oral / Today</dd>
                  </div>
                  <div>
                    <dt className="micro text-ink-500">Región</dt>
                    <dd>{region}</dd>
                  </div>
                  <div>
                    <dt className="micro text-ink-500">Cubo</dt>
                    <dd>{CUBOS[d.cubo]}</dd>
                  </div>
                  <div>
                    <dt className="micro text-ink-500">Mueble</dt>
                    <dd>{d.mueble === "gondola" ? "Góndola de la droguería" : "Mueble multimarca"}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="micro text-ink-500">Pago mensual al PDV · transferencia mínima</dt>
                    <dd className="cifra">
                      {fmt.cop(CATEGORIAS[d.categoria].pagoMensual)} · {fmt.cop(CATEGORIAS[d.categoria].transferenciaMinima)}
                    </dd>
                  </div>
                </dl>

                {r && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <GlifoGondola resultado={r} />
                      <div className="flex flex-col gap-1">
                        <MedidorExhibicion puntaje={r.puntaje} completa={r.completa} ancho={72} />
                        <span className="text-ink-500 text-[11px]">Medición del {fmt.fecha(r.medicion.fecha)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1">
                      {r.gruposBajoMinimo.length > 0 && <Chip tono="aviso">{r.gruposBajoMinimo.length} bajo mínimo</Chip>}
                      {r.intrusos > 0 && <Chip tono="alerta">{r.intrusos} no Haleon</Chip>}
                      {!r.completa && <Chip tono="neutro">Incompleta</Chip>}
                      {r.gruposBajoMinimo.length === 0 && r.intrusos === 0 && r.completa && <Chip tono="ok">Cumple</Chip>}
                    </div>
                  </div>
                )}

                <footer className="border-ink-100 mt-auto flex border-t text-[12px] font-semibold">
                  {r && (
                    <Link href={`/analisis/${r.medicion.id}`} className="hover:bg-paper flex-1 px-4 py-2.5 transition-colors">
                      Ver análisis →
                    </Link>
                  )}
                  <Link
                    href={`/planogramas?${qs}`}
                    className="border-ink-100 text-efi-blue hover:bg-paper flex-1 border-l px-4 py-2.5 transition-colors"
                  >
                    Planograma aplicado →
                  </Link>
                </footer>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
