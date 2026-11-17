"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft, Check, Download, Maximize2, RotateCcw } from "lucide-react"

import { Onboarding, TipsList } from "@/components/ui/onboarding"
import { Marca } from "@/components/shell/logo-slot"
import { extensionDe, nombreEstandar, SECCIONES, type Seccion } from "@/domain/nombre-foto"
import type { FichaPDV, Planograma } from "@/domain/tipos"
import { medirFoto } from "@/lib/captura/analizar"
import { useCamara, type OrigenFoto } from "@/lib/captura/camara"
import {
  indicadorLuz,
  indicadorNitidezFoto,
  indicadorNivel,
  indicadorResolucion,
  indicadorVertical,
  INDICADOR_RIELES,
  type Indicador,
} from "@/lib/captura/calidad"
import { pedirPermisoSensores, useSensores } from "@/lib/captura/sensores"
import { cn } from "@/lib/utils"

import { IconoIndicador, VisorCamara } from "./visor-camara"

const PASOS = [
  {
    titulo: "Góndola completa y de frente",
    texto: "Todos los entrepaños Haleon en la foto, con la cámara a media altura y perpendicular al mueble.",
    tips: ["Si no caben, toma una foto por entrepaño, sin solaparlas", "Incluye el de Cuidado Oral y Today si existen"],
  },
  {
    titulo: "El riel debe verse de borde a borde",
    texto: "El riel es la regla del sistema: con él encuentra cada entrepaño, endereza la foto y mide la escala.",
    tips: ["Si una caja alta tapa el riel, muévete un poco", "Sin flash: los empaques brillan y ocultan el texto"],
  },
  {
    titulo: "La cámara te ayuda",
    texto: "Mientras encuadras, la cámara mide si el teléfono está derecho, de frente, quieto, enfocado y con buena luz.",
    tips: ["Cuando todo esté en verde, toma la foto", "Las fotos salen con el nombre estándar: envíalas por WhatsApp como Documento"],
  },
]

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

type Fase = "guia" | "camara" | "revisar" | "lista"

/** Lo que la captura entrega a la medición al aceptar una foto (modo "medicion"). */
export interface FotoAceptada {
  archivo: Blob
  ancho: number
  alto: number
  seccion: Seccion
  tomada: Date
  origen: OrigenFoto
  extension: string
  indicadores: Indicador[]
}

/**
 * - "entrenamiento": la página /captura del equipo de campo. Empieza con la guía y termina en descargar las
 *   fotos con el nombre estándar para enviarlas por WhatsApp como documento.
 * - "medicion": dentro de Nueva medición, para el analista. Abre la cámara de una vez y cada foto aceptada
 *   pasa a la medición; no hay descargas (docs/CAPTURA_GUIADA.md §5.2).
 */
export type ModoCaptura = "entrenamiento" | "medicion"

interface FotoTomada {
  id: string
  archivo: Blob
  url: string
  seccion: Seccion
  tomada: Date
  origen: OrigenFoto
  extension: string
  ancho: number
  alto: number
  indicadores: Indicador[]
  /** Nombre estándar; se asigna al aceptar la foto, con su consecutivo en la sección. */
  nombre?: string
}

const TONO_FILA: Record<Indicador["estado"], string> = {
  ok: "text-haleon",
  aviso: "text-aviso",
  falla: "text-alerta",
  pendiente: "text-ink-500",
}

/** Fecha de la toma de una foto de la cámara del teléfono: la del EXIF o, sin ella, la del archivo. */
async function fechaDeToma(archivo: File): Promise<Date> {
  try {
    const { default: exifr } = await import("exifr")
    const exif = await exifr.parse(archivo, ["DateTimeOriginal"])
    if (exif?.DateTimeOriginal instanceof Date) return exif.DateTimeOriginal
  } catch {
    // Sin EXIF: se usa la fecha del archivo.
  }
  return new Date(archivo.lastModified || Date.now())
}

function descargar(url: string, nombre: string) {
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** La pantalla del teléfono: visor, revisión y lista. La usan /captura y Nueva medición. */
export function PantallaCaptura({
  plan,
  ficha,
  modo,
  seccionInicial = "otc",
  onAgregar,
  onCerrar,
  marco,
}: {
  plan: Planograma
  ficha: FichaPDV
  modo: ModoCaptura
  seccionInicial?: Seccion
  onAgregar?: (foto: FotoAceptada) => void
  onCerrar?: () => void
  /** Clases del marco: tamaño y forma en cada pantalla. */
  marco: string
}) {
  const medicion = modo === "medicion"
  const [fase, setFase] = useState<Fase>(medicion ? "camara" : "guia")
  const [destello, setDestello] = useState(false)
  const [seccion, setSeccion] = useState<Seccion>(seccionInicial)
  const [fotos, setFotos] = useState<FotoTomada[]>([])
  const [revision, setRevision] = useState<FotoTomada | null>(null)
  const [midiendo, setMidiendo] = useState(false)
  const camara = useCamara()
  const sensores = useSensores(fase === "camara")
  const entradaTelefono = useRef<HTMLInputElement>(null)

  // Las vistas previas son object URLs: se liberan al salir.
  const vivas = useRef<FotoTomada[]>([])
  useEffect(() => {
    vivas.current = revision ? [...fotos, revision] : fotos
  }, [fotos, revision])
  useEffect(() => () => vivas.current.forEach((f) => URL.revokeObjectURL(f.url)), [])

  // En la medición se llega con un toque en "Tomar foto en el punto": la cámara se abre de una vez.
  const { encender } = camara
  useEffect(() => {
    if (medicion) void encender()
  }, [medicion, encender])

  function abrirCamara() {
    // En iPhone el permiso de los sensores solo se puede pedir dentro del toque: va antes de cualquier espera.
    void pedirPermisoSensores()
    setFase("camara")
    void camara.encender()
  }

  async function revisar(archivo: Blob, origen: OrigenFoto, tomada: Date, extension: string, enDisparo?: { nivel: number | null; vertical: number | null }) {
    setMidiendo(true)
    const m = await medirFoto(archivo)
    const indicadores: Indicador[] = m
      ? [indicadorResolucion(m.ancho, m.alto), indicadorNitidezFoto(m.nitidez), indicadorLuz(m.luzMedia, m.quemados)]
      : [{ id: "resolucion", etiqueta: "Ilegible", estado: "falla", detalle: "El navegador no pudo leer la foto. Expórtala como JPG." }]
    if (enDisparo) indicadores.push(indicadorNivel(enDisparo.nivel), indicadorVertical(enDisparo.vertical))
    else {
      indicadores.push({ id: "nivel", etiqueta: "Nivel", estado: "pendiente", detalle: "Tomada con la cámara del teléfono: no se midió" })
    }
    indicadores.push(INDICADOR_RIELES)
    setRevision({
      id: `${tomada.getTime()}-${archivo.size}`,
      archivo,
      url: URL.createObjectURL(archivo),
      seccion,
      tomada,
      origen,
      extension,
      ancho: m?.ancho ?? 0,
      alto: m?.alto ?? 0,
      indicadores,
    })
    setMidiendo(false)
    setFase("revisar")
  }

  async function disparar() {
    const enDisparo = { nivel: sensores.nivel, vertical: sensores.vertical }
    const tomada = new Date()
    setDestello(true)
    setTimeout(() => setDestello(false), 180)
    const r = await camara.tomarFoto()
    if (r) await revisar(r.archivo, r.origen, tomada, "jpg", enDisparo)
  }

  async function desdeTelefono(archivo: File) {
    await revisar(archivo, "camara-del-telefono", await fechaDeToma(archivo), extensionDe(archivo.name))
  }

  function repetir() {
    if (revision) URL.revokeObjectURL(revision.url)
    setRevision(null)
    setFase("camara")
  }

  function aceptar() {
    if (!revision) return
    if (medicion) {
      // La medición le pone el nombre estándar, con el consecutivo de todas sus fotos de la sección.
      const { archivo, ancho, alto, seccion: s, tomada, origen, extension, indicadores } = revision
      onAgregar?.({ archivo, ancho, alto, seccion: s, tomada, origen, extension, indicadores })
      setFotos((p) => [...p, revision])
      setRevision(null)
      setFase("lista")
      return
    }
    const n = fotos.filter((f) => f.seccion === revision.seccion).length + 1
    const nombre = nombreEstandar({
      codigo: ficha.id,
      categoria: ficha.categoria,
      region: ficha.region,
      cubo: ficha.cubo,
      mueble: ficha.mueble,
      seccion: revision.seccion,
      tomada: revision.tomada,
      n,
      extension: revision.extension,
    })
    setFotos((p) => [...p, { ...revision, nombre }])
    setRevision(null)
    setFase("lista")
  }

  async function descargarTodas() {
    for (const f of fotos) {
      descargar(f.url, f.nombre!)
      // Los navegadores ignoran varias descargas seguidas sin una pausa.
      await new Promise((ok) => setTimeout(ok, 350))
    }
  }

  const falla = revision?.indicadores.some((i) => i.estado === "falla")
  const mes = MESES[(fotos.at(-1)?.tomada ?? new Date()).getMonth()]
  const claseSalida =
    "bg-ink-900/85 border-ink-700 absolute top-3 left-3 z-50 flex h-9 items-center gap-1.5 rounded-full border pr-3.5 pl-2.5 text-[13px] font-semibold text-white backdrop-blur transition-colors hover:bg-ink-800"

  return (
    <div className={cn("border-ink-800 relative overflow-hidden bg-black", marco)}>
      <div className="absolute top-2 left-1/2 z-40 hidden h-7 w-28 -translate-x-1/2 rounded-full bg-black lg:block" aria-hidden />
      {/* Salida de la captura en cualquier paso. En /captura, en escritorio, está en el texto de la izquierda. */}
      {medicion ? (
        <button type="button" onClick={onCerrar} className={claseSalida}>
          <ArrowLeft className="size-4" strokeWidth={2} />
          Medición
        </button>
      ) : (
        <Link href="/panorama" className={cn(claseSalida, "lg:hidden")}>
          <ArrowLeft className="size-4" strokeWidth={2} />
          Panorama
        </Link>
      )}

      <VisorCamara
        video={camara.video}
        estado={camara.estado}
        sensores={sensores}
        activo={fase === "camara"}
        plan={plan}
        seccion={seccion}
        onSeccion={setSeccion}
        tomadas={fotos.length}
        ultima={fotos.at(-1)?.url}
        onDisparar={disparar}
        onCamaraTelefono={() => entradaTelefono.current?.click()}
        onVerFotos={() => setFase("lista")}
        pie={`${SECCIONES[seccion]} · ${ficha.nombre}`}
      />
      <input
        ref={entradaTelefono}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) void desdeTelefono(f)
        }}
      />

      <AnimatePresence>
        {destello && (
          <motion.div className="absolute inset-0 z-50 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0.9 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
        )}
      </AnimatePresence>
      {midiendo && (
        <div className="bg-ink-950/70 absolute inset-0 z-40 flex items-center justify-center">
          <span className="micro text-ink-100 text-[11px]">Revisando la foto…</span>
        </div>
      )}

      {fase === "guia" && (
        <div className="bg-ink-950/95 absolute inset-0 z-40 flex flex-col px-6 pt-16 pb-10">
          <Onboarding totalSteps={PASOS.length} onComplete={abrirCamara} className="flex flex-1 flex-col">
            <Onboarding.StepIndicator className="mb-8 justify-center" />
            {PASOS.map((p, i) => (
              <Onboarding.Step key={p.titulo} step={i + 1} className="flex flex-1 flex-col gap-6">
                <Onboarding.Header>
                  <div className="flex flex-col gap-3 text-left">
                    <span className="micro text-efi-cyan">Paso {i + 1} de {PASOS.length}</span>
                    <h2 className="expandido text-[26px] leading-[30px] font-extrabold text-white">{p.titulo}</h2>
                    <p className="text-ink-300 text-[14px] leading-[21px]">{p.texto}</p>
                  </div>
                </Onboarding.Header>
                <TipsList className="[&_ol]:flex [&_ol]:flex-col [&_ol]:gap-3 [&_[data-slot=tips-list-item-number]]:text-efi-cyan [&_[data-slot=tips-list-item-number]]:shrink-0 [&_[data-slot=tips-list-item-number]]:font-mono [&_[data-slot=tips-list-item-number]]:text-[12px]">
                  {p.tips.map((t, k) => (
                    <TipsList.Item key={t} number={k + 1} className="border-ink-800 flex items-baseline gap-3 border-t pt-3">
                      <span className="text-ink-100 text-[13px]">{t}</span>
                    </TipsList.Item>
                  ))}
                </TipsList>
              </Onboarding.Step>
            ))}
            <Onboarding.Navigation backLabel="Atrás" nextLabel="Siguiente" completeLabel="Abrir cámara" className="mt-auto" />
          </Onboarding>
        </div>
      )}

      <AnimatePresence>
        {(fase === "revisar" || fase === "lista") && (
          <motion.div
            className="bg-ink-900 border-ink-800 absolute inset-x-0 bottom-0 z-40 flex max-h-[88%] flex-col gap-4 overflow-y-auto rounded-t-[28px] border-t px-6 pt-5 pb-10"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
          >
            <span className="bg-ink-700 mx-auto h-1 w-10 shrink-0 rounded-full" aria-hidden />
            {fase === "revisar" && revision ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="micro text-efi-cyan">Revisión de la foto · {SECCIONES[revision.seccion]}</span>
                  <a href={revision.url} target="_blank" rel="noreferrer" className="text-ink-300 flex items-center gap-1 text-[12px] hover:text-white">
                    <Maximize2 className="size-3.5" /> Ampliar
                  </a>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL) */}
                <img src={revision.url} alt="Foto tomada" className="bg-ink-950 h-44 w-full shrink-0 rounded-xl object-contain" />
                <ul className="flex flex-col gap-1.5">
                  {revision.indicadores.map((i) => (
                    <li key={i.id} className="flex items-start gap-2 text-[12px] leading-4">
                      <IconoIndicador i={i} className={cn("mt-0.5 size-3.5", TONO_FILA[i.estado])} />
                      <span className="cifra shrink-0 text-white">{i.etiqueta}</span>
                      <span className="text-ink-300">· {i.detalle}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-ink-300 text-[12px] leading-[18px]">
                  Amplía la foto: si no se lee la variante de las cajas (Forte, Max, Ultra), no sirve para identificar productos.
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={repetir}
                    className={cn(
                      "flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-[14px]",
                      falla ? "bg-white font-semibold text-ink-950" : "border-ink-700 border text-white"
                    )}
                  >
                    <RotateCcw className="size-4" /> Repetir
                  </button>
                  <button
                    type="button"
                    onClick={aceptar}
                    className={cn(
                      "flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-[14px]",
                      falla ? "border-ink-700 border text-white" : "bg-haleon text-ink-950 font-semibold"
                    )}
                  >
                    <Check className="size-4" /> {falla ? "Usar igual" : "Usar foto"}
                  </button>
                </div>
              </>
            ) : medicion ? (
              <>
                <span className="micro text-haleon">
                  {fotos.length} {fotos.length === 1 ? "foto agregada" : "fotos agregadas"} · {ficha.nombre}
                </span>
                <h3 className="text-[20px] leading-6 font-semibold text-white">Ya están en la medición</h3>
                <p className="text-ink-300 text-[13px] leading-5">
                  Toma una foto por sección del plan: OTC, Cuidado Oral y Today. Si una góndola no cabe con el texto legible, toma dos
                  con traslape.
                </p>
                <ul className="flex flex-col gap-2">
                  {fotos.map((f) => (
                    <li key={f.id} className="border-ink-800 flex items-center gap-3 rounded-xl border p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL) */}
                      <img src={f.url} alt="" className="size-10 shrink-0 rounded-md object-cover" />
                      <span className="text-[13px] text-white">{SECCIONES[f.seccion]}</span>
                      {f.indicadores.some((i) => i.estado === "falla") && <span className="text-alerta text-[11px]">con fallas</span>}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setFase("camara")} className="border-ink-700 h-12 flex-1 rounded-xl border text-[14px] text-white">
                    Otra foto
                  </button>
                  <button type="button" onClick={onCerrar} className="h-12 flex-1 rounded-xl bg-white text-[14px] font-semibold text-ink-950">
                    Volver a la medición
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="micro text-haleon">
                  {fotos.length} {fotos.length === 1 ? "foto lista" : "fotos listas"} · {ficha.nombre} · {mes}
                </span>
                <h3 className="text-[20px] leading-6 font-semibold text-white">Descárgalas y envíalas como Documento</h3>
                <p className="text-ink-300 text-[13px] leading-5">
                  En el grupo de WhatsApp: 📎 → Documento → elige las fotos de Descargas. Ya llevan el nombre estándar, con la droguería,
                  su ficha y la sección. Si falta algún entrepaño, toma otra foto sin solapar la anterior.
                </p>
                <ul className="flex flex-col gap-2">
                  {fotos.map((f) => (
                    <li key={f.id} className="border-ink-800 flex items-center gap-3 rounded-xl border p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL) */}
                      <img src={f.url} alt="" className="size-10 shrink-0 rounded-md object-cover" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="cifra text-[11px] leading-[14px] break-all text-white">{f.nombre}</span>
                        <span className="text-ink-500 text-[11px]">
                          {SECCIONES[f.seccion]}
                          {f.indicadores.some((i) => i.estado === "falla") && <span className="text-alerta"> · con fallas</span>}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => descargar(f.url, f.nombre!)}
                        aria-label={`Descargar ${f.nombre}`}
                        className="text-ink-300 hover:bg-ink-800 flex size-9 shrink-0 items-center justify-center rounded-lg hover:text-white"
                      >
                        <Download className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setFase("camara")} className="border-ink-700 h-12 flex-1 rounded-xl border text-[14px] text-white">
                    Otra foto
                  </button>
                  <button
                    type="button"
                    onClick={descargarTodas}
                    disabled={fotos.length === 0}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-[14px] font-semibold text-ink-950 disabled:opacity-40"
                  >
                    <Download className="size-4" /> Descargar {fotos.length > 1 ? "todas" : ""}
                  </button>
                </div>
                <Link href="/mediciones/nueva" className="text-ink-300 text-center text-[12px] hover:text-white">
                  Ir a la medición →
                </Link>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Página /captura: la captura del equipo de campo, con la explicación al lado en escritorio. */
export function CapturaGuiada({ plan, ficha }: { plan: Planograma; ficha: FichaPDV }) {
  return (
    <div className="grid min-h-dvh grid-cols-1 items-center justify-items-center lg:grid-cols-[380px_390px] lg:justify-center lg:gap-10 lg:px-6 lg:py-10">
      <div className="hidden max-w-sm flex-col gap-4 lg:flex">
        <Link href="/panorama" className="micro text-ink-300 hover:text-white">
          ← Panorama
        </Link>
        <Marca className="text-white" />
        <h1 className="expandido text-[34px] leading-[40px] font-extrabold">Captura guiada</h1>
        <p className="text-ink-300 text-[14px] leading-[22px]">
          Lo que ve el equipo de campo en el teléfono. Mientras encuadra, la cámara mide si el teléfono está derecho, de frente,
          quieto, enfocado y con buena luz; después revisa cada foto y le pone el nombre estándar.
        </p>
        <p className="text-ink-500 text-[12px] leading-[18px]">
          Nivel, inclinación, movimiento, nitidez y luz son medidas reales del teléfono y de la imagen. Encontrar los rieles en vivo
          requiere el modelo de rieles (fase 2). Para la cámara en vivo hace falta HTTPS; en un computador se usa la cámara web.
          El analista usa la misma cámara desde Nueva medición.
        </p>
      </div>
      <PantallaCaptura
        plan={plan}
        ficha={ficha}
        modo="entrenamiento"
        marco="h-dvh w-full lg:h-[844px] lg:w-[390px] lg:rounded-[48px] lg:border-[10px] lg:shadow-2xl"
      />
    </div>
  )
}
