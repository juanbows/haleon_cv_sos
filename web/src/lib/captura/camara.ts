"use client"

// Cámara en vivo para la captura guiada (docs/CAPTURA_GUIADA.md §5). Pide la cámara trasera, muestra el video
// y toma la foto a resolución completa donde el navegador lo permite (ImageCapture, en Chrome para Android).
// Donde no, guarda el cuadro del video, que trae menos resolución: la revisión lo avisa y ofrece la cámara
// del teléfono.
import { useCallback, useEffect, useRef, useState } from "react"

export type EstadoCamara = "apagada" | "pidiendo" | "activa" | "sin-https" | "sin-camara" | "denegada"

export type OrigenFoto = "foto-completa" | "cuadro-de-video" | "camara-del-telefono"

// ImageCapture no está en los tipos de TypeScript: lo mínimo que se usa.
interface CapacidadesFoto {
  imageWidth?: { max?: number }
  imageHeight?: { max?: number }
  fillLightMode?: string[]
}
interface CapturaDeImagen {
  getPhotoCapabilities(): Promise<CapacidadesFoto>
  takePhoto(ajustes?: { imageWidth?: number; imageHeight?: number; fillLightMode?: string }): Promise<Blob>
}
type ConstructorCaptura = new (pista: MediaStreamTrack) => CapturaDeImagen

function constructorCaptura(): ConstructorCaptura | undefined {
  return typeof window === "undefined" ? undefined : (window as unknown as { ImageCapture?: ConstructorCaptura }).ImageCapture
}

export function useCamara() {
  const video = useRef<HTMLVideoElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const [estado, setEstado] = useState<EstadoCamara>("apagada")

  const apagar = useCallback(() => {
    flujo.current?.getTracks().forEach((t) => t.stop())
    flujo.current = null
    setEstado("apagada")
  }, [])

  const encender = useCallback(async () => {
    if (flujo.current) return
    if (!window.isSecureContext) return setEstado("sin-https")
    if (!navigator.mediaDevices?.getUserMedia) return setEstado("sin-camara")
    setEstado("pidiendo")
    // Con foto completa, el video solo sirve de visor: 1080p basta y alivia el análisis en vivo. Sin ella,
    // la foto sale del video, así que se pide la mayor resolución posible.
    const ideal = constructorCaptura() ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 4096 }, height: { ideal: 2160 } }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, ...ideal } })
      flujo.current = s
      if (video.current) {
        video.current.srcObject = s
        await video.current.play().catch(() => {})
      }
      setEstado("activa")
    } catch (e) {
      setEstado(e instanceof DOMException && e.name === "NotAllowedError" ? "denegada" : "sin-camara")
    }
  }, [])

  // El elemento <video> puede montarse después de obtener la cámara.
  useEffect(() => {
    const v = video.current
    if (estado !== "activa" || !v || !flujo.current) return
    if (v.srcObject !== flujo.current) {
      v.srcObject = flujo.current
      v.play().catch(() => {})
    }
  }, [estado])

  useEffect(() => () => flujo.current?.getTracks().forEach((t) => t.stop()), [])

  const tomarFoto = useCallback(async (): Promise<{ archivo: Blob; origen: OrigenFoto } | null> => {
    const pista = flujo.current?.getVideoTracks()[0]
    const Captura = constructorCaptura()
    if (pista && Captura) {
      try {
        const captura = new Captura(pista)
        const cap = await captura.getPhotoCapabilities()
        const archivo = await captura.takePhoto({
          imageWidth: cap.imageWidth?.max,
          imageHeight: cap.imageHeight?.max,
          // Sin flash: los empaques brillan y tapan el texto.
          fillLightMode: cap.fillLightMode?.includes("off") ? "off" : undefined,
        })
        return { archivo, origen: "foto-completa" }
      } catch {
        // Algunos teléfonos rechazan los ajustes: se usa el cuadro del video.
      }
    }
    const v = video.current
    if (!v || !v.videoWidth) return null
    const c = document.createElement("canvas")
    c.width = v.videoWidth
    c.height = v.videoHeight
    c.getContext("2d")!.drawImage(v, 0, 0)
    const archivo = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.95))
    return archivo ? { archivo, origen: "cuadro-de-video" } : null
  }, [])

  return { video, estado, encender, apagar, tomarFoto }
}
