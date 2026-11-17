"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { Camera, CheckCircle2, CircleDashed, ImagePlus, Loader2, TriangleAlert, Upload, XCircle } from "lucide-react"
import { motion } from "motion/react"

import { PantallaCaptura, type FotoAceptada } from "@/components/captura/captura-guiada"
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
import { CATEGORIAS, CUBOS, REGIONES, RIELES } from "@/domain/catalogo"
import { nombreEstandar, SECCIONES, type Seccion } from "@/domain/nombre-foto"
import { planogramaPara } from "@/domain/planogramas"
import type { ResultadoMedicion } from "@/domain/reglas"
import type { Categoria, FichaPDV, Mueble, Region, VarianteCubo } from "@/domain/tipos"
import { pedirPermisoSensores } from "@/lib/captura/sensores"
import { CHEQUEO_RIEL, chequeoFecha, ejemplos, validarFoto, type Chequeo, type FotoValidada } from "@/lib/validar-foto"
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

/** Secciones que liquida el plan: se espera al menos una foto de cada una. "Contexto" es opcional. */
const SECCIONES_DEL_PLAN: Seccion[] = ["otc", "cuidado-oral", "today"]

const MUEBLES: Record<Mueble, string> = { gondola: "Góndola de la droguería", multimarca: "Mueble multimarca" }

/** Ficha de la droguería en el mes: decide el planograma, los mínimos y el nombre de las fotos. */
interface FichaMes {
  categoria: Categoria
  region: Region
  cubo: VarianteCubo
  mueble: Mueble
  entrepanos: number
}

export interface MesMedicion {
  /** AAAA-MM */
  valor: string
  texto: string
}

function fichaInicial(d: FichaPDV): FichaMes {
  return { categoria: d.categoria, region: d.region, cubo: d.cubo, mueble: d.mueble, entrepanos: CATEGORIAS[d.categoria].entrepanos }
}

function lineasLog(r: ResultadoMedicion, fotos: number, ficha: FichaMes): TerminalLine[] {
  const lineas: TerminalLine[] = [
    { text: `${fotos} ${fotos === 1 ? "foto válida" : "fotos válidas"} · ficha ${ficha.categoria} · ${ficha.region} · ${ficha.cubo}`, color: "text-ink-300", delay: 350 },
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

function Miniatura({
  f,
  nombre,
  onSeccion,
  onQuitar,
}: {
  f: FotoValidada
  /** Nombre estándar, cuando la foto es válida, tiene sección y la ficha está confirmada. */
  nombre?: string
  onSeccion: (s: Seccion) => void
  onQuitar: () => void
}) {
  const falla = f.chequeos.find((c) => c.estado === "falla")
  const sinSeccion = f.valida && !f.seccion
  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-md border bg-white",
        falla ? "border-alerta" : sinSeccion || f.chequeos.some((c) => c.estado === "aviso") ? "border-aviso" : "border-ink-100"
      )}
    >
      <div className="bg-ink-950 relative aspect-[4/3]">
        {f.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL), no se optimiza
          <img src={f.url} alt={f.nombre} className="absolute inset-0 size-full object-cover" />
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
        <span className="micro bg-ink-900/80 text-ink-300 absolute top-2 left-2 rounded-[3px] px-1.5 text-[9px]">
          {f.demo ? "Ejemplo" : f.origen === "captura" ? "Tomada en el punto" : "Cargada"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <span className="truncate text-[12px] font-semibold" title={f.nombre}>{f.nombre}</span>
          <button type="button" onClick={onQuitar} className="text-ink-500 hover:text-ink-950 shrink-0 text-[11px]">
            Quitar
          </button>
        </div>
        {f.valida && (
          <label className="flex items-center gap-2">
            <span className="micro text-ink-500 shrink-0">Sección</span>
            <select
              value={f.seccion ?? ""}
              onChange={(e) => onSeccion(e.target.value as Seccion)}
              className={cn(
                "h-8 min-w-0 flex-1 rounded-sm border bg-white px-1.5 text-[12px]",
                sinSeccion ? "border-aviso text-aviso-700" : "border-ink-100"
              )}
            >
              <option value="" disabled>
                Elige la sección…
              </option>
              {(Object.keys(SECCIONES) as Seccion[]).map((s) => (
                <option key={s} value={s}>
                  {SECCIONES[s]}
                </option>
              ))}
            </select>
          </label>
        )}
        <ul className="flex flex-col gap-1">
          {f.chequeos.map((c) => (
            <li key={c.id} className="flex items-start gap-1.5 text-[11px] leading-[15px]" title={c.detalle}>
              <IconoChequeo c={c} />
              <span className="cifra shrink-0">{c.etiqueta}</span>
              {c.estado !== "ok" && <span className="text-ink-500">· {c.detalle}</span>}
            </li>
          ))}
        </ul>
        {nombre && (
          <span className="cifra text-ink-500 border-ink-100 mt-auto border-t pt-2 text-[10px] leading-[13px] break-all" title="Nombre estándar">
            {nombre}
          </span>
        )}
        {falla && (
          <span className="text-alerta-700 mt-auto text-[11px] font-semibold">No se usará en el análisis: reemplázala</span>
        )}
      </div>
    </li>
  )
}

function Campo({ etiqueta, children, nota }: { etiqueta: string; children: React.ReactNode; nota?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="micro text-ink-500">{etiqueta}</span>
      {children}
      {nota && <span className="text-ink-500 text-[11px] leading-[14px]">{nota}</span>}
    </label>
  )
}

const CLASE_SELECT = "border-ink-100 h-9 rounded-sm border bg-white px-2 text-[13px] disabled:bg-paper disabled:text-ink-500"

/** Una foto tomada en el punto, con la revisión que hizo la captura guiada, en el formato de la medición. */
function desdeCaptura(f: FotoAceptada, mes: string): FotoValidada {
  const chequeos: Chequeo[] = [
    ...f.indicadores.filter((i) => ["resolucion", "nitidez", "luz"].includes(i.id)).map((i) => i as Chequeo),
    { id: "original", etiqueta: "Tomada en el punto", estado: "ok", detalle: "Con la captura guiada: calidad revisada al tomarla" },
    ...f.indicadores.filter((i) => (i.id === "nivel" || i.id === "vertical") && i.estado !== "pendiente").map((i) => i as Chequeo),
    chequeoFecha(f.tomada, mes),
    CHEQUEO_RIEL,
  ]
  return {
    id: `captura-${f.tomada.getTime()}-${f.archivo.size}`,
    nombre: `Captura de ${SECCIONES[f.seccion]} · ${f.tomada.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`,
    url: URL.createObjectURL(f.archivo),
    ancho: f.ancho,
    alto: f.alto,
    megapixeles: (f.ancho * f.alto) / 1e6,
    bytes: f.archivo.size,
    fecha: f.tomada.toISOString(),
    tomada: f.tomada.toISOString(),
    extension: f.extension,
    origen: "captura",
    seccion: f.seccion,
    archivo: f.archivo,
    chequeos,
    valida: chequeos.every((c) => c.estado !== "falla"),
  }
}

export function NuevaMedicion({
  droguerias,
  resultados,
  meses,
}: {
  droguerias: FichaPDV[]
  resultados: ResultadoMedicion[]
  meses: MesMedicion[]
}) {
  const [pdv, setPdv] = useState(droguerias[0].id)
  const [mes, setMes] = useState(meses[0].valor)
  const [ficha, setFicha] = useState<FichaMes>(() => fichaInicial(droguerias[0]))
  const [confirmada, setConfirmada] = useState(false)
  const [fotos, setFotos] = useState<FotoValidada[]>([])
  const [leyendo, setLeyendo] = useState(false)
  const [etapa, setEtapa] = useState<number | null>(null)
  const [arrastre, setArrastre] = useState(false)
  const [capturando, setCapturando] = useState<Seccion | null>(null)
  const [tabsTerminal, setTabsTerminal] = useState<{ label: string; command: string; lines: TerminalLine[] }[]>([])
  const input = useRef<HTMLInputElement>(null)

  const drogueria = droguerias.find((d) => d.id === pdv)!
  const r = resultados.find((x) => x.ficha.id === pdv)!
  const validas = fotos.filter((f) => f.valida)
  const sinSeccion = validas.filter((f) => !f.seccion).length
  const listo = etapa !== null && etapa >= ETAPAS.length
  const plan = planogramaPara(ficha.categoria, ficha.region, ficha.cubo, ficha.mueble)
  // Para el visor basta un planograma de referencia: sin el de multimarca, se usa el de góndola.
  const planVisor = plan ?? planogramaPara(ficha.categoria, ficha.region, ficha.cubo, "gondola")!
  const fichaCaptura: FichaPDV = { ...drogueria, categoria: ficha.categoria, region: ficha.region, cubo: ficha.cubo, mueble: ficha.mueble }

  /** Nombre estándar de cada foto válida con sección: el consecutivo cuenta por sección, en el orden de la lista. */
  const nombres = useMemo(() => {
    const m = new Map<string, string>()
    if (!confirmada) return m
    const n: Partial<Record<Seccion, number>> = {}
    for (const f of fotos) {
      if (!f.valida || !f.seccion) continue
      n[f.seccion] = (n[f.seccion] ?? 0) + 1
      m.set(
        f.id,
        nombreEstandar({
          codigo: pdv,
          categoria: ficha.categoria,
          region: ficha.region,
          cubo: ficha.cubo,
          mueble: ficha.mueble,
          seccion: f.seccion,
          tomada: new Date(f.tomada),
          n: n[f.seccion]!,
          extension: f.extension,
        })
      )
    }
    return m
  }, [fotos, confirmada, pdv, ficha])

  const porSeccion = (s: Seccion) => validas.filter((f) => f.seccion === s).length
  const faltantes = SECCIONES_DEL_PLAN.filter((s) => porSeccion(s) === 0)

  function cambiarDrogueria(id: string) {
    setPdv(id)
    setFicha(fichaInicial(droguerias.find((d) => d.id === id)!))
    setConfirmada(false)
  }

  function cambiarFicha(cambio: Partial<FichaMes>) {
    setFicha((f) => {
      const nueva = { ...f, ...cambio }
      // Bronce no tiene variante con cubo; al cambiar de categoría se propone su número de entrepaños.
      if (nueva.categoria === "bronce") nueva.cubo = "sin-cubo"
      if (cambio.categoria) nueva.entrepanos = CATEGORIAS[cambio.categoria].entrepanos
      return nueva
    })
    setConfirmada(false)
  }

  const agregar = useCallback(
    async (lista: FileList | File[]) => {
      setLeyendo(true)
      const nuevas = await Promise.all([...lista].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)).map((f) => validarFoto(f, mes)))
      setFotos((prev) => [...prev, ...nuevas.filter((n) => !prev.some((p) => p.id === n.id))])
      setLeyendo(false)
    },
    [mes]
  )

  function tomarEnElPunto() {
    // En iPhone el permiso de los sensores solo se puede pedir dentro del toque.
    void pedirPermisoSensores()
    setCapturando(faltantes[0] ?? "otc")
  }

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
  const asignarSeccion = (f: FotoValidada, s: Seccion) => setFotos((p) => p.map((x) => (x.id === f.id ? { ...x, seccion: s } : x)))

  const nombreMes = meses.find((m) => m.valor === mes)?.texto ?? mes

  function analizar() {
    // El registro se arma una vez al empezar: un arreglo nuevo en cada render reiniciaría la animación de la terminal.
    setTabsTerminal([{ label: "análisis", command: `riel analizar --pdv ${pdv} --mes ${mes} --fotos ${validas.length}`, lines: lineasLog(r, validas.length, ficha) }])
    setEtapa(0)
  }

  const pendiente = !confirmada
    ? "Confirma la ficha del mes"
    : validas.length === 0
      ? "Agrega al menos una foto válida"
      : sinSeccion
        ? `Elige la sección de ${sinSeccion} ${sinSeccion === 1 ? "foto" : "fotos"}`
        : null

  if (etapa !== null) {
    return (
      <DynamicIslandProvider initialSize="compact">
        <div className="flex flex-col gap-6 px-4 pb-10 sm:px-8">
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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-ink-500 max-w-xl text-[12px]">
              Prototipo: todavía no hay modelo de visión. El análisis muestra la medición de demostración de {drogueria.nombre}; las
              fotos solo se revisaron en tu navegador y no se enviaron a ningún lado.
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

  const conFotos = fotos.length > 0
  const sinCuboPorCategoria = ficha.categoria === "bronce"

  return (
    <div className="grid grid-cols-1 gap-6 px-4 pb-10 sm:px-8 xl:grid-cols-[1fr_340px] xl:grid-rows-[auto_1fr]">
      {/* 1. Droguería, mes y ficha: obligatoria antes de agregar fotos. En teléfono va primero. */}
      <aside className="border-ink-100 flex flex-col gap-4 rounded-md border bg-white p-4 xl:col-start-2 xl:row-start-1">
        <div className="flex items-center justify-between">
          <span className="micro text-ink-950">1 · Droguería y ficha del mes</span>
          <GlifoCategoria categoria={ficha.categoria} />
        </div>
        <Campo etiqueta="Droguería" nota={conFotos ? "Quita las fotos para cambiar de droguería o de mes." : undefined}>
          <select value={pdv} disabled={conFotos} onChange={(e) => cambiarDrogueria(e.target.value)} className={CLASE_SELECT}>
            {droguerias.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre} · {d.ciudad}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Mes de medición">
          <select
            value={mes}
            disabled={conFotos}
            onChange={(e) => {
              setMes(e.target.value)
              setConfirmada(false)
            }}
            className={CLASE_SELECT}
          >
            {meses.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.texto}
              </option>
            ))}
          </select>
        </Campo>

        {confirmada ? (
          <div className="bg-haleon/10 flex flex-col gap-2 rounded-sm p-3">
            <span className="text-haleon-700 flex items-center gap-1.5 text-[12px] font-semibold">
              <CheckCircle2 className="size-4" /> Ficha confirmada para {nombreMes.toLowerCase()}
            </span>
            <span className="text-[12px] leading-[17px]">
              {CATEGORIAS[ficha.categoria].nombre} · {REGIONES[ficha.region]} · {CUBOS[ficha.cubo]} · {MUEBLES[ficha.mueble]} ·{" "}
              {ficha.entrepanos} {ficha.entrepanos === 1 ? "entrepaño" : "entrepaños"} OTC
            </span>
            <button type="button" onClick={() => setConfirmada(false)} className="text-efi-blue self-start text-[12px] font-semibold hover:underline">
              Cambiar la ficha
            </button>
          </div>
        ) : (
          <div className="bg-paper flex flex-col gap-3 rounded-sm p-3">
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Categoría">
                <select value={ficha.categoria} onChange={(e) => cambiarFicha({ categoria: e.target.value as Categoria })} className={CLASE_SELECT}>
                  {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
                    <option key={c} value={c}>
                      {CATEGORIAS[c].nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Entrepaños OTC">
                <select value={ficha.entrepanos} onChange={(e) => cambiarFicha({ entrepanos: Number(e.target.value) })} className={CLASE_SELECT}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <Campo
              etiqueta="Región"
              nota={ficha.categoria === "plata" || ficha.categoria === "bronce" ? "Plata y Bronce usan los mínimos de todo el país." : undefined}
            >
              <select value={ficha.region} onChange={(e) => cambiarFicha({ region: e.target.value as Region })} className={CLASE_SELECT}>
                {(Object.keys(REGIONES) as Region[]).map((rg) => (
                  <option key={rg} value={rg}>
                    {REGIONES[rg]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Cubo" nota={sinCuboPorCategoria ? "Bronce no tiene variante con cubo." : undefined}>
              <select
                value={ficha.cubo}
                disabled={sinCuboPorCategoria}
                onChange={(e) => cambiarFicha({ cubo: e.target.value as VarianteCubo })}
                className={CLASE_SELECT}
              >
                {(Object.keys(CUBOS) as VarianteCubo[]).map((c) => (
                  <option key={c} value={c}>
                    {CUBOS[c]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Mueble" nota={!plan ? "Sin planograma transcrito para este mueble: el análisis no podrá comparar el orden." : undefined}>
              <select value={ficha.mueble} onChange={(e) => cambiarFicha({ mueble: e.target.value as Mueble })} className={CLASE_SELECT}>
                {(Object.keys(MUEBLES) as Mueble[]).map((m) => (
                  <option key={m} value={m}>
                    {MUEBLES[m]}
                  </option>
                ))}
              </select>
            </Campo>

            <span className="text-ink-500 text-[11px] leading-[15px]">
              Decide el planograma, los mínimos y el nombre de las fotos. Revísala cada mes: si cambió en la droguería, corrígela
              antes de confirmar.
            </span>
            <button
              type="button"
              onClick={() => setConfirmada(true)}
              className="bg-ink-950 h-10 rounded-sm text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              Confirmar ficha
            </button>
          </div>
        )}
      </aside>

      {/* 2. Fotos por sección: tomadas en el punto o cargadas. */}
      <section className="flex flex-col gap-5 xl:col-start-1 xl:row-span-2 xl:row-start-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="micro text-ink-950 mr-1">2 · Fotos por sección</span>
          {SECCIONES_DEL_PLAN.map((s) => {
            const n = porSeccion(s)
            return (
              <span
                key={s}
                className={cn(
                  "flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px]",
                  n ? "border-haleon/40 bg-haleon/10 text-haleon-700" : "border-ink-100 text-ink-500 bg-white"
                )}
              >
                {n ? <CheckCircle2 className="size-3.5" /> : <CircleDashed className="size-3.5" />}
                {SECCIONES[s]} · {n ? `${n} ${n === 1 ? "foto" : "fotos"}` : "falta"}
              </span>
            )
          })}
        </div>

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
            onDragOver={(e) => {
              e.preventDefault()
              if (confirmada) setArrastre(true)
            }}
            onDragLeave={() => setArrastre(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastre(false)
              if (confirmada) agregar(e.dataTransfer.files)
            }}
            className="flex min-h-[240px] flex-col items-center justify-center gap-4 px-6 py-8 text-center"
          >
            <ImagePlus className="text-efi-cyan size-8" strokeWidth={1.5} />
            <p className="expandido text-[20px] leading-[26px] font-extrabold text-white sm:text-[22px]">Fotos de cada sección del plan</p>
            <p className="micro text-ink-300">OTC · Cuidado Oral · Today · originales, mínimo 8 MP</p>
            <div className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={!confirmada}
                onClick={tomarEnElPunto}
                className="text-ink-950 flex h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-white text-[14px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <Camera className="size-4" /> Tomar foto en el punto
              </button>
              <button
                type="button"
                disabled={!confirmada}
                onClick={() => input.current?.click()}
                className="border-ink-700 flex h-11 flex-1 items-center justify-center gap-2 rounded-sm border text-[14px] font-semibold text-white transition-colors hover:bg-ink-800 disabled:opacity-40"
              >
                <Upload className="size-4" /> Cargar fotos
              </button>
            </div>
            <p className="text-ink-500 text-[12px]">
              {!confirmada
                ? "Primero confirma la ficha del mes"
                : leyendo
                  ? "Revisando fotos…"
                  : "o suéltalas aquí · se revisan en tu navegador: resolución, nitidez, luz y fecha"}
            </p>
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

        <div className="flex items-center justify-between gap-3">
          <span className="text-ink-500 text-[13px]">
            {fotos.length === 0 ? "Aún no hay fotos." : `${fotos.length} ${fotos.length === 1 ? "foto" : "fotos"} · ${validas.length} ${validas.length === 1 ? "válida" : "válidas"}`}
          </span>
          {fotos.length === 0 && confirmada && (
            <button type="button" onClick={() => setFotos(ejemplos(mes))} className="text-efi-blue text-[13px] font-semibold hover:underline">
              Probar con fotos de ejemplo
            </button>
          )}
        </div>

        {fotos.length > 0 && (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fotos.map((f) => (
              <Miniatura key={f.id} f={f} nombre={nombres.get(f.id)} onSeccion={(s) => asignarSeccion(f, s)} onQuitar={() => quitar(f)} />
            ))}
          </ul>
        )}
      </section>

      {/* 3. Protocolo y análisis */}
      <div className="flex flex-col gap-5 xl:col-start-2 xl:row-start-2">
        <div className="border-ink-100 flex flex-col gap-2 rounded-md border bg-white p-4 text-[12px]">
          <span className="micro text-ink-500">Protocolo de captura</span>
          <ul className="text-ink-500 flex list-disc flex-col gap-1 pl-4 leading-[17px]">
            <li>Una foto por sección: OTC, Cuidado Oral y Today</li>
            <li>Todos los entrepaños de la sección, de frente</li>
            <li>El riel completo, de borde a borde</li>
            <li>Sin flash: los empaques brillan</li>
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={pendiente !== null}
            onClick={analizar}
            className="bg-ink-950 h-11 rounded-sm text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-30"
          >
            {pendiente ?? `Analizar ${validas.length} ${validas.length === 1 ? "foto válida" : "fotos válidas"}`}
          </button>
          {confirmada && validas.length > 0 && faltantes.length > 0 && (
            <span className="text-aviso-700 text-[12px] leading-4">
              Sin foto de {faltantes.map((s) => SECCIONES[s]).join(" ni de ")}: {faltantes.length === 1 ? "esa sección quedará" : "esas secciones quedarán"} sin medir.
            </span>
          )}
        </div>
      </div>

      {capturando && (
        <div className="bg-ink-950/90 fixed inset-0 z-[60] flex items-center justify-center" role="dialog" aria-modal="true" aria-label="Tomar foto en el punto">
          <PantallaCaptura
            plan={planVisor}
            ficha={fichaCaptura}
            modo="medicion"
            seccionInicial={capturando}
            onAgregar={(f) => setFotos((p) => [...p, desdeCaptura(f, mes)])}
            onCerrar={() => setCapturando(null)}
            marco="h-dvh w-full lg:h-[min(844px,calc(100dvh-32px))] lg:w-[390px] lg:rounded-[40px] lg:border-[10px] lg:shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
