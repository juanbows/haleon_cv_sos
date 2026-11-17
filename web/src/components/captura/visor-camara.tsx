"use client"

import { useEffect, useState, type RefObject } from "react"
import { Camera, Check, CircleDashed, Images, TriangleAlert, XCircle } from "lucide-react"

import { LienzoPlanograma } from "@/components/riel/lienzo-gondola"
import type { Seccion } from "@/domain/nombre-foto"
import { SECCIONES } from "@/domain/nombre-foto"
import type { Planograma } from "@/domain/tipos"
import { medir, type Lienzos } from "@/lib/captura/analizar"
import type { EstadoCamara } from "@/lib/captura/camara"
import {
  indicadorLuz,
  indicadorNitidezVivo,
  indicadorNivel,
  indicadorQuieto,
  indicadorVertical,
  INDICADOR_RIELES,
  principal,
  UMBRALES,
  type Indicador,
} from "@/lib/captura/calidad"
import type { LecturaSensores } from "@/lib/captura/sensores"
import { cn } from "@/lib/utils"

const MS_MEDIDA = 250
/** Cuánto se olvida, en cada medida, el mejor valor de nitidez reciente (~6 s para caer a la mitad). */
const OLVIDO = 0.97

interface MedidaVivo {
  nitidez: number
  mejor: number
  luzMedia: number
  quemados: number
}

/** Nitidez y luz del video, 4 veces por segundo. */
function useMedidaVivo(video: RefObject<HTMLVideoElement | null>, activo: boolean): MedidaVivo | null {
  const [medida, setMedida] = useState<MedidaVivo | null>(null)
  useEffect(() => {
    if (!activo) return
    const lienzos: Lienzos = {}
    let mejor = 0
    const t = setInterval(() => {
      const v = video.current
      if (!v || v.readyState < 2) return
      const m = medir(v, lienzos)
      if (!m) return
      mejor = Math.max(m.nitidez, mejor * OLVIDO)
      setMedida({ ...m, mejor })
    }, MS_MEDIDA)
    return () => clearInterval(t)
  }, [activo, video])
  return medida
}

export function IconoIndicador({ i, className }: { i: Indicador; className?: string }) {
  const c = cn("size-3 shrink-0", className)
  if (i.estado === "ok") return <Check className={c} />
  if (i.estado === "aviso") return <TriangleAlert className={c} />
  if (i.estado === "falla") return <XCircle className={c} />
  return <CircleDashed className={c} />
}

const TONO_CHIP: Record<Indicador["estado"], string> = {
  ok: "bg-ink-950/80 text-haleon",
  aviso: "bg-aviso text-ink-950",
  falla: "bg-alerta text-ink-950",
  pendiente: "bg-ink-950/70 text-ink-300",
}

/** Guías horizontales donde deberían caer los rieles: una por entrepaño de la sección. */
function guias(seccion: Seccion, entrepanos: number): number {
  if (seccion === "otc") return entrepanos
  if (seccion === "cuidado-oral") return 1
  return 0
}

const MENSAJE_SIN_VIDEO: Partial<Record<EstadoCamara, string>> = {
  "sin-https": "La cámara en vivo necesita una conexión segura (HTTPS). Mientras tanto, usa la cámara del teléfono: la foto se revisa igual.",
  "sin-camara": "No hay una cámara disponible en este equipo. Puedes elegir una foto: se revisa igual.",
  denegada: "No hay permiso para usar la cámara. Actívalo en los ajustes del navegador o usa la cámara del teléfono.",
}

export function VisorCamara({
  video,
  estado,
  sensores,
  activo,
  plan,
  seccion,
  onSeccion,
  tomadas,
  ultima,
  onDisparar,
  onCamaraTelefono,
  onVerFotos,
  pie,
}: {
  video: RefObject<HTMLVideoElement | null>
  estado: EstadoCamara
  sensores: LecturaSensores
  activo: boolean
  plan: Planograma
  seccion: Seccion
  onSeccion: (s: Seccion) => void
  tomadas: number
  ultima?: string
  onDisparar: () => void
  onCamaraTelefono: () => void
  onVerFotos: () => void
  pie: string
}) {
  const enVivo = estado === "activa"
  const medida = useMedidaVivo(video, activo && enVivo)

  const indicadores: Indicador[] = [
    indicadorVertical(sensores.vertical),
    indicadorNivel(sensores.nivel),
    indicadorQuieto(sensores.giro),
    enVivo ? indicadorNitidezVivo(medida?.nitidez ?? null, medida?.mejor ?? 0) : { ...indicadorNitidezVivo(null, 0), detalle: "Sin video" },
    medida && enVivo ? indicadorLuz(medida.luzMedia, medida.quemados) : { id: "luz", etiqueta: "Luz", estado: "pendiente", detalle: "Sin video" },
    INDICADOR_RIELES,
  ]
  const problema = principal(indicadores)
  const medibles = indicadores.filter((i) => i.estado !== "pendiente")
  const todoBien = medibles.length > 0 && !problema
  const nivelOk = sensores.nivel !== null && Math.abs(sensores.nivel) <= UMBRALES.nivel.ok
  const lineas = guias(seccion, plan.entrepanos.length)
  const mensaje = MENSAJE_SIN_VIDEO[estado]

  return (
    <>
      {/* Fondo: el video en vivo o, sin cámara, la góndola esquemática. */}
      <video
        ref={video}
        muted
        playsInline
        autoPlay
        aria-label="Vista de la cámara"
        className={cn("absolute inset-0 size-full object-cover", !enVivo && "hidden")}
      />
      {!enVivo && (
        <div className="absolute inset-0 flex flex-col justify-center gap-5 px-4 blur-[0.4px]" aria-hidden>
          {plan.entrepanos.slice(0, 3).map((e) => (
            <div key={e.prioridad} className="flex flex-col gap-1">
              <LienzoPlanograma columnas={e.columnas} />
              <div className="bg-haleon h-[3px] rounded-[2px]" />
            </div>
          ))}
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70" aria-hidden />

      {activo && (
        <>
          {/* Recuadro y guías de riel */}
          <div className="pointer-events-none absolute inset-x-5 top-[22%] bottom-[27%]" aria-hidden>
            {["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "right-0 bottom-0 border-r-2 border-b-2"].map((c) => (
              <span key={c} className={cn("absolute size-6", todoBien ? "border-haleon" : "border-white", c)} />
            ))}
            {Array.from({ length: lineas }, (_, k) => (
              <span
                key={k}
                className="border-efi-cyan/70 absolute inset-x-1 border-t border-dashed"
                style={{ top: `${((k + 1) / (lineas + 1)) * 100}%` }}
              />
            ))}
          </div>

          {/* Nivel: la línea blanca es el horizonte verdadero; la verde, el de la pantalla. */}
          {sensores.nivel !== null && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" aria-hidden>
              <span className={cn("absolute top-0 left-[-72px] h-[2px] w-5 -translate-y-1/2 rounded", nivelOk ? "bg-haleon" : "bg-haleon/60")} />
              <span className={cn("absolute top-0 left-[52px] h-[2px] w-5 -translate-y-1/2 rounded", nivelOk ? "bg-haleon" : "bg-haleon/60")} />
              <span
                className={cn("absolute top-0 left-[-48px] block h-[2px] w-24 -translate-y-1/2 rounded transition-colors", nivelOk ? "bg-haleon" : "bg-white")}
                style={{ rotate: `${sensores.nivel}deg` }}
              />
            </div>
          )}

          <div className="absolute inset-x-3 top-14 z-30 flex flex-wrap justify-center gap-1.5" aria-live="polite">
            {indicadores.map((i) => (
              <span key={i.id} title={i.detalle} className={cn("micro flex items-center gap-1 rounded-full px-2 py-1 text-[10px]", TONO_CHIP[i.estado])}>
                <IconoIndicador i={i} /> {i.etiqueta}
              </span>
            ))}
          </div>
          <div className="absolute inset-x-6 top-[124px] z-30 flex justify-center">
            <span
              className={cn(
                "rounded-full px-3 py-1.5 text-center text-[13px] leading-4 font-semibold backdrop-blur",
                problema ? (problema.estado === "falla" ? "bg-alerta/90 text-ink-950" : "bg-aviso/90 text-ink-950") : todoBien ? "bg-haleon/90 text-ink-950" : "bg-ink-950/70 text-ink-300"
              )}
            >
              {problema ? problema.detalle : todoBien ? "Todo en orden: toma la foto" : enVivo ? "Midiendo…" : "Sin video en vivo"}
            </span>
          </div>

          {mensaje && (
            <div className="bg-ink-950/90 border-ink-800 absolute inset-x-6 top-[38%] z-30 flex flex-col gap-3 rounded-2xl border p-4">
              <p className="text-ink-100 text-[13px] leading-5">{mensaje}</p>
              <button type="button" onClick={onCamaraTelefono} className="h-10 rounded-xl bg-white text-[13px] font-semibold text-ink-950">
                {estado === "sin-camara" ? "Elegir una foto" : "Usar la cámara del teléfono"}
              </button>
            </div>
          )}
          {estado === "pidiendo" && (
            <span className="micro text-ink-300 absolute inset-x-0 top-[45%] z-30 text-center text-[11px]">Abriendo la cámara…</span>
          )}

          <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col gap-4 bg-gradient-to-t from-black/85 via-black/60 to-transparent px-6 pt-10 pb-9">
            <div className="flex justify-center gap-1" role="group" aria-label="Sección que vas a fotografiar">
              {(Object.keys(SECCIONES) as Seccion[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSeccion(s)}
                  aria-pressed={seccion === s}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    seccion === s ? "bg-white text-ink-950" : "bg-ink-950/60 text-ink-300"
                  )}
                >
                  {SECCIONES[s]}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between px-2">
              <button type="button" onClick={onCamaraTelefono} className="text-ink-300 flex w-16 flex-col items-center gap-1 text-center text-[10px] leading-3">
                <Camera className="size-6" /> Cámara del teléfono
              </button>
              <button
                type="button"
                onClick={onDisparar}
                disabled={!enVivo}
                aria-label="Tomar foto"
                className={cn(
                  "flex size-[74px] items-center justify-center rounded-full bg-gradient-to-br p-[3px] transition-transform active:scale-95 disabled:opacity-40",
                  todoBien ? "from-haleon to-haleon shadow-[0_0_24px_rgba(48,234,3,0.45)]" : "from-efi-blue to-efi-cyan shadow-[0_0_24px_rgba(19,184,236,0.45)]"
                )}
              >
                <span className="flex size-full items-center justify-center rounded-full bg-black">
                  <span className="size-[58px] rounded-full bg-white" />
                </span>
              </button>
              <button type="button" onClick={onVerFotos} disabled={tomadas === 0} className="text-ink-300 flex w-16 flex-col items-center gap-1 text-[10px] disabled:opacity-40">
                {ultima ? (
                  // eslint-disable-next-line @next/next/no-img-element -- vista previa local (object URL)
                  <img src={ultima} alt="" className="border-ink-300 size-7 rounded-md border object-cover" />
                ) : (
                  <Images className="size-6" />
                )}
                Fotos · {tomadas}
              </button>
            </div>
            <span className="micro text-ink-300 text-center text-[10px]">{pie}</span>
          </div>
        </>
      )}
    </>
  )
}
