"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, CircleDashed, ImagePlus, Loader2, TriangleAlert, XCircle } from "lucide-react"
import { motion } from "motion/react"

import {
  DynamicContainer,
  DynamicIsland,
  DynamicIslandProvider,
  useDynamicIslandSize,
} from "@/components/ui/dynamic-island"
import { GridBeam } from "@/components/ui/grid-beam"
import {
  TerminalAnimationBlinkingCursor,
  TerminalAnimationCommandBar,
  TerminalAnimationContainer,
  TerminalAnimationContent,
  TerminalAnimationOutput,
  TerminalAnimationRoot,
  TerminalAnimationWindow,
  type TerminalLine,
} from "@/components/ui/terminal-animation"
import { GlifoCategoria } from "@/components/riel/glifos"
import { CUBOS, REGIONES, RIELES } from "@/domain/catalogo"
import type { ResultadoMedicion } from "@/domain/reglas"
import type { FichaPDV } from "@/domain/tipos"
import { ejemplos, validarFoto, type Chequeo, type FotoValidada } from "@/lib/validar-foto"
import { cn } from "@/lib/utils"

const ETAPAS = [
  "Validando calidad",
  "Detectando rieles",
  "Rectificando entrepaños",
  "Detectando caras",
  "Identificando productos",
  "Aplicando reglas del Plan Victoria",
]
const MS_ETAPA = 1100

function lineasLog(r: ResultadoMedicion, fotos: number): TerminalLine[] {
  const lineas: TerminalLine[] = [
    { text: `${fotos} ${fotos === 1 ? "foto válida" : "fotos válidas"} · ficha ${r.ficha.categoria} · ${r.ficha.region} · ${r.ficha.cubo}`, color: "text-ink-300", delay: 350 },
    { text: `planograma → ${r.planograma?.clave}`, color: "text-efi-cyan", delay: 500 },
    { text: `${r.entrepanos.filter((e) => e.visible).length} de ${r.entrepanos.length} rieles detectados`, color: "text-haleon", delay: 600 },
  ]
  for (const e of r.entrepanos) {
    if (!e.visible) {
      lineas.push({ text: `E${e.plan.prioridad} ${RIELES[e.plan.riel].tipo} · no visible en las fotos`, color: "text-ink-500", delay: 300 })
      continue
    }
    const caras = e.cajas.filter((c) => c.cuenta).length
    const falla = e.grupos.find((g) => !g.cumple)
    lineas.push({
      text: `E${e.plan.prioridad} ${RIELES[e.plan.riel].tipo} · ${caras} caras válidas${falla ? ` · ${falla.nombre} ${falla.caras} de ${falla.minimo}` : " · cumple"}`,
      color: falla ? "text-aviso" : "text-white",
      delay: 320,
    })
  }
  if (r.intrusos) lineas.push({ text: `${r.intrusos} ${r.intrusos === 1 ? "producto" : "productos"} no Haleon → cola de verificación`, color: "text-alerta", delay: 300 })
  lineas.push({ text: `exhibición propuesta · ${r.puntaje} / 50 (fórmula provisional)`, color: "text-haleon", delay: 400 })
  return lineas
}

function Isla({ etapa, listo }: { etapa: number; listo: boolean }) {
  const { setSize } = useDynamicIslandSize()
  const aplicado = useRef<string | null>(null)
  useEffect(() => {
    const tam = listo ? "compact" : "long"
    // setSize cambia de identidad en cada render: solo se aplica cuando el tamaño cambia de verdad.
    if (aplicado.current !== tam) {
      aplicado.current = tam
      setSize(tam)
    }
  }, [listo, setSize])
  return (
    <DynamicIsland id="estado-analisis">
      <DynamicContainer className={cn("flex h-full w-full items-center gap-4 px-5", listo ? "justify-center" : "justify-between")}>
        {listo ? (
          <>
            <CheckCircle2 className="text-haleon size-5 shrink-0" />
            <span className="text-[14px] font-semibold text-white">Análisis listo</span>
          </>
        ) : (
          <>
            <Loader2 className="text-efi-cyan size-6 shrink-0 animate-spin" />
            <motion.div
              key={etapa}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex min-w-0 flex-1 flex-col items-start gap-1"
            >
              <span className="truncate text-[15px] font-semibold text-white">{ETAPAS[etapa]}</span>
              <span className="micro text-ink-300">
                Paso {etapa + 1} de {ETAPAS.length}
              </span>
            </motion.div>
          </>
        )}
      </DynamicContainer>
    </DynamicIsland>
  )
}

function IconoChequeo({ c }: { c: Chequeo }) {
  if (c.estado === "ok") return <CheckCircle2 className="text-haleon-700 size-3.5 shrink-0" />
  if (c.estado === "aviso") return <TriangleAlert className="text-aviso-700 size-3.5 shrink-0" />
  if (c.estado === "falla") return <XCircle className="text-alerta-700 size-3.5 shrink-0" />
  return <CircleDashed className="text-ink-300 size-3.5 shrink-0" />
}

function Miniatura({ f, onQuitar }: { f: FotoValidada; onQuitar: () => void }) {
  const falla = f.chequeos.find((c) => c.estado === "falla")
  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-md border bg-white",
        falla ? "border-alerta" : f.chequeos.some((c) => c.estado === "aviso") ? "border-aviso" : "border-ink-100"
      )}
    >
      <div className="bg-ink-950 relative aspect-[4/3]">
        {f.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL), no se optimiza
          <img src={f.url} alt={f.nombre} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col justify-end gap-1.5 p-3" aria-hidden>
            {[0, 1, 2].map((k) => (
              <div key={k} className="flex flex-col gap-0.5">
                <div className="flex h-5 items-end gap-0.5">
                  {Array.from({ length: 9 }, (_, i) => (
                    <span key={i} className="bg-ink-700 flex-1 rounded-t-[1px]" style={{ height: `${50 + ((i * 37 + k * 11) % 50)}%` }} />
                  ))}
                </div>
                <span className="bg-haleon h-[2px] rounded" />
              </div>
            ))}
          </div>
        )}
        {f.demo && <span className="micro bg-ink-900/80 text-ink-300 absolute top-2 left-2 rounded-[3px] px-1.5 text-[9px]">Ejemplo</span>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <span className="truncate text-[12px] font-semibold" title={f.nombre}>{f.nombre}</span>
          <button type="button" onClick={onQuitar} className="text-ink-500 hover:text-ink-950 shrink-0 text-[11px]">
            Quitar
          </button>
        </div>
        <ul className="flex flex-col gap-1">
          {f.chequeos.map((c) => (
            <li key={c.id} className="flex items-start gap-1.5 text-[11px] leading-[15px]" title={c.detalle}>
              <IconoChequeo c={c} />
              <span className="cifra shrink-0">{c.etiqueta}</span>
              {c.estado !== "ok" && <span className="text-ink-500">· {c.detalle}</span>}
            </li>
          ))}
        </ul>
        {falla && (
          <span className="text-alerta-700 mt-auto text-[11px] font-semibold">No se usará en el análisis: reemplázala</span>
        )}
      </div>
    </li>
  )
}

export function NuevaMedicion({ droguerias, resultados }: { droguerias: FichaPDV[]; resultados: ResultadoMedicion[] }) {
  const [pdv, setPdv] = useState(droguerias[0].id)
  const [mes, setMes] = useState("2026-09")
  const [fotos, setFotos] = useState<FotoValidada[]>([])
  const [leyendo, setLeyendo] = useState(false)
  const [etapa, setEtapa] = useState<number | null>(null)
  const [arrastre, setArrastre] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const ficha = droguerias.find((d) => d.id === pdv)!
  const r = resultados.find((x) => x.ficha.id === pdv)!
  const validas = fotos.filter((f) => f.valida)
  const listo = etapa !== null && etapa >= ETAPAS.length

  const agregar = useCallback(
    async (lista: FileList | File[]) => {
      setLeyendo(true)
      const nuevas = await Promise.all([...lista].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)).map((f) => validarFoto(f, mes)))
      setFotos((prev) => [...prev, ...nuevas.filter((n) => !prev.some((p) => p.id === n.id))])
      setLeyendo(false)
    },
    [mes]
  )

  useEffect(() => {
    if (etapa === null || etapa >= ETAPAS.length) return
    const t = setTimeout(() => setEtapa((e) => (e ?? 0) + 1), MS_ETAPA)
    return () => clearTimeout(t)
  }, [etapa])

  const vigentes = useRef<FotoValidada[]>([])
  useEffect(() => {
    vigentes.current = fotos
  }, [fotos])
  useEffect(() => () => vigentes.current.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [])

  const quitar = (f: FotoValidada) => {
    if (f.url) URL.revokeObjectURL(f.url)
    setFotos((p) => p.filter((x) => x.id !== f.id))
  }

  const region = ficha.categoria === "plata" || ficha.categoria === "bronce" ? "Total país" : REGIONES[ficha.region]
  // Memorizado: un arreglo nuevo en cada render reiniciaría la animación de la terminal.
  const tabsTerminal = useMemo(
    () => [{ label: "análisis", command: `riel analizar --pdv ${ficha.id} --mes ${mes} --fotos ${validas.length}`, lines: lineasLog(r, validas.length) }],
    [ficha.id, mes, validas.length, r]
  )

  if (etapa !== null) {
    return (
      <DynamicIslandProvider initialSize="compact">
        <div className="flex flex-col gap-6 px-4 sm:px-8 pb-10">
          <div className="h-[88px]">
            <Isla etapa={Math.min(etapa, ETAPAS.length - 1)} listo={listo} />
          </div>
          <TerminalAnimationRoot
            tabs={tabsTerminal}
            alwaysDark
            hideCursorOnComplete={false}
            className="dark flex w-full justify-center"
          >
            <TerminalAnimationContainer className="w-full max-w-[52rem] pt-0 md:pt-0">
              <TerminalAnimationWindow className="bg-ink-950 border-ink-800 rounded-xl border" minHeight="20rem" animateOnVisible={false}>
                <TerminalAnimationContent className="font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-ink-500 text-sm select-none">$</span>
                    <TerminalAnimationCommandBar className="text-sm text-white" cursor={<TerminalAnimationBlinkingCursor />} />
                  </div>
                  <TerminalAnimationOutput
                    className="mt-2"
                    renderLine={(line: TerminalLine, _i: number, visible: boolean) =>
                      visible ? (
                        <div className="leading-relaxed">
                          <span className={cn("text-[13px]", line.color ?? "text-ink-300")}>{line.text || " "}</span>
                        </div>
                      ) : null
                    }
                  />
                </TerminalAnimationContent>
              </TerminalAnimationWindow>
            </TerminalAnimationContainer>
          </TerminalAnimationRoot>
          <div className="flex items-center justify-between gap-4">
            <p className="text-ink-500 max-w-xl text-[12px]">
              Prototipo: todavía no hay modelo de visión. El análisis muestra la medición de demostración de {ficha.nombre}; las
              fotos solo se validaron en tu navegador y no se enviaron a ningún lado.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setEtapa(null)} className="text-ink-500 hover:text-ink-950 h-10 px-3 text-[13px]">
                Volver
              </button>
              <Link
                href={`/analisis/${r.medicion.id}?escaneo=1`}
                aria-disabled={!listo}
                className={cn(
                  "bg-ink-950 inline-flex h-10 items-center rounded-sm px-5 text-[13px] font-semibold text-white transition-opacity",
                  !listo && "pointer-events-none opacity-40"
                )}
              >
                Ver análisis →
              </Link>
            </div>
          </div>
        </div>
      </DynamicIslandProvider>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-6 px-4 sm:px-8 pb-10 xl:grid-cols-[1fr_340px]">
      <section className="flex flex-col gap-5">
        <GridBeam
          colorVariant="eficacia"
          theme="dark"
          rows={3}
          cols={6}
          active={arrastre || leyendo}
          breathe
          borderRadius={8}
          className="bg-ink-950"
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setArrastre(true)
            }}
            onDragLeave={() => setArrastre(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastre(false)
              agregar(e.dataTransfer.files)
            }}
            className="flex min-h-[240px] cursor-pointer flex-col items-center justify-center gap-3 px-6 py-10 text-center"
          >
            <ImagePlus className="text-efi-cyan size-8" strokeWidth={1.5} />
            <p className="expandido text-[22px] font-extrabold text-white">Suelta aquí las fotos originales de la góndola</p>
            <p className="micro text-ink-300">JPG · mínimo 8 MP · enviadas como archivo, no como foto de WhatsApp</p>
            <p className="text-ink-500 text-[12px]">{leyendo ? "Leyendo fotos…" : "o haz clic para elegirlas · se validan en tu navegador"}</p>
          </div>
        </GridBeam>
        <input
          ref={input}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) agregar(e.target.files)
            e.target.value = ""
          }}
        />

        <div className="flex items-center justify-between">
          <span className="text-ink-500 text-[13px]">
            {fotos.length === 0 ? "Aún no hay fotos." : `${fotos.length} ${fotos.length === 1 ? "foto" : "fotos"} · ${validas.length} ${validas.length === 1 ? "válida" : "válidas"}`}
          </span>
          {fotos.length === 0 && (
            <button type="button" onClick={() => setFotos(ejemplos(mes))} className="text-efi-blue text-[13px] font-semibold hover:underline">
              Probar con fotos de ejemplo
            </button>
          )}
        </div>

        {fotos.length > 0 && (
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {fotos.map((f) => (
              <Miniatura key={f.id} f={f} onQuitar={() => quitar(f)} />
            ))}
          </ul>
        )}
      </section>

      <aside className="flex flex-col gap-5">
        <div className="border-ink-100 flex flex-col gap-4 rounded-md border bg-white p-4">
          <label className="flex flex-col gap-1.5">
            <span className="micro text-ink-500">Droguería</span>
            <select
              value={pdv}
              onChange={(e) => setPdv(e.target.value)}
              className="border-ink-100 h-10 rounded-sm border bg-white px-2 text-[13px]"
            >
              {droguerias.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre} · {d.ciudad}
                </option>
              ))}
            </select>
          </label>
          <div className="bg-paper flex flex-col gap-2 rounded-sm p-3">
            <div className="flex items-center justify-between">
              <span className="micro text-ink-500">Ficha del mes</span>
              <GlifoCategoria categoria={ficha.categoria} />
            </div>
            <span className="micro text-ink-950">
              {region} · {CUBOS[ficha.cubo]} · Góndola
            </span>
            <span className="text-ink-500 text-[11px]">Si la ficha cambió este mes, actualízala antes de analizar: decide el planograma.</span>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="micro text-ink-500">Mes de medición</span>
            <select value={mes} onChange={(e) => setMes(e.target.value)} className="border-ink-100 h-10 rounded-sm border bg-white px-2 text-[13px]">
              <option value="2026-09">Septiembre 2026</option>
              <option value="2026-10">Octubre 2026</option>
            </select>
          </label>
        </div>

        <div className="border-ink-100 flex flex-col gap-2 rounded-md border bg-white p-4 text-[12px]">
          <span className="micro text-ink-500">Protocolo de captura</span>
          <ul className="text-ink-500 flex list-disc flex-col gap-1 pl-4 leading-[17px]">
            <li>Todos los entrepaños Haleon en la foto, de frente</li>
            <li>El riel completo, de borde a borde</li>
            <li>Sin flash: los empaques brillan</li>
            <li>Enviar como archivo, no como foto</li>
          </ul>
        </div>

        <button
          type="button"
          disabled={validas.length === 0}
          onClick={() => setEtapa(0)}
          className="bg-ink-950 h-11 rounded-sm text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-30"
        >
          {validas.length ? `Analizar ${validas.length} ${validas.length === 1 ? "foto válida" : "fotos válidas"}` : "Agrega al menos una foto válida"}
        </button>
      </aside>
    </div>
  )
}
