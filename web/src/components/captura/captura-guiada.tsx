"use client"

import { useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft, Check, Image as ImageIcon, RotateCcw, TriangleAlert, ZapOff } from "lucide-react"

import { Onboarding, TipsList } from "@/components/ui/onboarding"
import { LienzoPlanograma } from "@/components/riel/lienzo-gondola"
import { Marca } from "@/components/shell/logo-slot"
import type { Planograma } from "@/domain/tipos"
import { cn } from "@/lib/utils"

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
    titulo: "Envía el archivo original",
    texto: "Por WhatsApp, usa la opción Documento. Como foto, se comprime a 1.600 px y se pierden la fecha y el detalle.",
    tips: ["Nunca reenvíes una foto de otro mes", "Nombra la foto con el código del punto de venta"],
  },
]

type Fase = "guia" | "camara" | "verificar" | "lista"

export function CapturaGuiada({ plan }: { plan: Planograma }) {
  const [fase, setFase] = useState<Fase>("guia")
  const [destello, setDestello] = useState(false)
  const [tomadas, setTomadas] = useState(0)

  function disparar() {
    setDestello(true)
    setTimeout(() => {
      setDestello(false)
      setFase("verificar")
    }, 180)
  }

  return (
    <div className="grid min-h-dvh grid-cols-1 items-center justify-items-center lg:grid-cols-[380px_390px] lg:justify-center lg:gap-10 lg:px-6 lg:py-10">
      <div className="hidden max-w-sm flex-col gap-4 lg:flex">
        <Link href="/panorama" className="micro text-ink-300 hover:text-white">
          ← Panorama
        </Link>
        <Marca className="text-white" />
        <h1 className="expandido text-[34px] leading-[40px] font-extrabold">Captura guiada</h1>
        <p className="text-ink-300 text-[14px] leading-[22px]">
          Lo que vería el equipo de campo en el teléfono. La foto se valida antes de salir del punto de venta: así se evitan las
          fotos reenviadas, los entrepaños fuera de cuadro y los rieles tapados.
        </p>
        <p className="text-ink-500 text-[12px] leading-[18px]">
          Los indicadores en vivo son una simulación: detectar el riel y medir el ángulo en tiempo real requiere el modelo de visión.
        </p>
      </div>

      <div className="border-ink-800 relative h-dvh w-full overflow-hidden bg-black lg:h-[844px] lg:w-[390px] lg:rounded-[48px] lg:border-[10px] lg:shadow-2xl">
        <div className="absolute top-2 left-1/2 z-40 hidden h-7 w-28 -translate-x-1/2 rounded-full bg-black lg:block" aria-hidden />
        {/* En el teléfono no hay panel lateral: esta es la salida de la captura en cualquier paso. */}
        <Link
          href="/panorama"
          className="bg-ink-900/85 border-ink-700 absolute top-3 left-3 z-50 flex h-9 items-center gap-1.5 rounded-full border pr-3.5 pl-2.5 text-[13px] font-semibold text-white backdrop-blur transition-colors hover:bg-ink-800 lg:hidden"
        >
          <ArrowLeft className="size-4" strokeWidth={2} />
          Panorama
        </Link>

        {/* Vista de cámara: la góndola esquemática como si fuera el visor */}
        <div className="absolute inset-0 flex flex-col justify-center gap-5 px-4 blur-[0.4px]">
          {plan.entrepanos.slice(0, 3).map((e) => (
            <div key={e.prioridad} className="flex flex-col gap-1">
              <LienzoPlanograma columnas={e.columnas} />
              <div className="bg-haleon h-[3px] rounded-[2px]" />
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70" aria-hidden />

        {fase === "camara" && (
          <>
            {/* Esquinas del encuadre y guías de riel */}
            <div className="pointer-events-none absolute inset-x-6 top-[170px] bottom-[210px]" aria-hidden>
              {["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"].map((c) => (
                <span key={c} className={cn("absolute size-6 border-white", c)} />
              ))}
            </div>
            <div className="pointer-events-none absolute inset-x-4 top-[46%] border-t border-dashed border-efi-cyan/80" aria-hidden />
            <div className="pointer-events-none absolute inset-x-4 top-[63%] border-t border-dashed border-efi-cyan/80" aria-hidden />

            <div className="absolute inset-x-3 top-14 z-30 flex flex-wrap justify-center gap-1.5">
              {["Riel detectado", "Frontal · 3°", "12 MP", "Luz"].map((t) => (
                <span key={t} className="micro bg-ink-950/80 text-haleon flex items-center gap-1 rounded-full px-2 py-1 text-[10px]">
                  <Check className="size-3" /> {t}
                </span>
              ))}
              <span className="micro bg-aviso text-ink-950 flex items-center gap-1 rounded-full px-2 py-1 text-[10px]">
                <TriangleAlert className="size-3" /> Acércate 20 cm
              </span>
            </div>
            <span className="micro text-ink-500 absolute inset-x-0 top-[112px] z-30 text-center text-[9px]">Simulación · requiere el modelo</span>

            <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-between px-10 pt-6 pb-12">
              <button type="button" className="text-ink-300 flex flex-col items-center gap-1 text-[10px]" aria-label="Galería">
                <ImageIcon className="size-6" /> Galería
              </button>
              <button
                type="button"
                onClick={disparar}
                aria-label="Tomar foto"
                className="from-efi-blue to-efi-cyan flex size-[74px] items-center justify-center rounded-full bg-gradient-to-br p-[3px] shadow-[0_0_24px_rgba(19,184,236,0.45)] transition-transform active:scale-95"
              >
                <span className="flex size-full items-center justify-center rounded-full bg-black">
                  <span className="size-[58px] rounded-full bg-white" />
                </span>
              </button>
              <span className="text-ink-300 flex flex-col items-center gap-1 text-center text-[10px]" title="Sin flash: los empaques brillan">
                <ZapOff className="size-6" /> Sin flash
              </span>
            </div>
            <span className="micro text-ink-300 absolute inset-x-0 bottom-5 z-30 text-center text-[10px]">
              {tomadas} {tomadas === 1 ? "foto tomada" : "fotos tomadas"} · Droguería San Rafael
            </span>
          </>
        )}

        <AnimatePresence>
          {destello && (
            <motion.div className="absolute inset-0 z-50 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0.9 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          )}
        </AnimatePresence>

        {fase === "guia" && (
          <div className="bg-ink-950/95 absolute inset-0 z-40 flex flex-col px-6 pt-16 pb-10">
            <Onboarding totalSteps={PASOS.length} onComplete={() => setFase("camara")} className="flex flex-1 flex-col">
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
          {(fase === "verificar" || fase === "lista") && (
            <motion.div
              className="bg-ink-900 border-ink-800 absolute inset-x-0 bottom-0 z-40 flex flex-col gap-4 rounded-t-[28px] border-t px-6 pt-5 pb-10"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
            >
              <span className="bg-ink-700 mx-auto h-1 w-10 rounded-full" aria-hidden />
              {fase === "verificar" ? (
                <>
                  <span className="micro text-efi-cyan">Prueba de legibilidad</span>
                  <h3 className="text-[20px] leading-6 font-semibold text-white">¿Se lee «Forte» en la caja roja?</h3>
                  <p className="text-ink-300 text-[13px] leading-5">
                    Si no se lee la palabra de variante, la foto no sirve para identificar productos. Es la forma más rápida de saberlo
                    sin esperar el análisis.
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setFase("camara")}
                      className="border-ink-700 flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border text-[14px] text-white"
                    >
                      <RotateCcw className="size-4" /> Repetir
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTomadas((n) => n + 1)
                        setFase("lista")
                      }}
                      className="bg-haleon text-ink-950 flex h-12 flex-1 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold"
                    >
                      <Check className="size-4" /> Sí, se lee
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="micro text-haleon">Foto lista</span>
                  <h3 className="text-[20px] leading-6 font-semibold text-white">Se enviará como archivo original</h3>
                  <p className="text-ink-300 text-[13px] leading-5">
                    {tomadas} {tomadas === 1 ? "foto" : "fotos"} de Droguería San Rafael · septiembre 2026. Si falta algún entrepaño, toma
                    otra foto sin solapar la anterior.
                  </p>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setFase("camara")} className="border-ink-700 h-12 flex-1 rounded-xl border text-[14px] text-white">
                      Otra foto
                    </button>
                    <Link href="/mediciones/nueva" className="flex h-12 flex-1 items-center justify-center rounded-xl bg-white text-[14px] font-semibold text-ink-950">
                      Ir a la medición
                    </Link>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
