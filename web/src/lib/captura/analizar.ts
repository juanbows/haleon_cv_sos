// Mediciones de calidad sobre una imagen o un cuadro del video, en el navegador. Las fórmulas están en
// calidad.ts; aquí solo se dibuja la fuente a la escala de la calibración y se leen sus píxeles.
import {
  BLOQUE,
  gris,
  LADO_CORTO_LUZ,
  LADO_CORTO_NITIDEZ,
  mediana,
  medirLuz,
  nitidezBloque,
  posicionesBloques,
} from "./calidad"

export interface Medida {
  nitidez: number
  luzMedia: number
  quemados: number
}

type Fuente = HTMLVideoElement | ImageBitmap

function tamano(f: Fuente): { ancho: number; alto: number } {
  return f instanceof HTMLVideoElement ? { ancho: f.videoWidth, alto: f.videoHeight } : { ancho: f.width, alto: f.height }
}

function lienzo(ancho: number, alto: number, reutilizar?: HTMLCanvasElement) {
  const c = reutilizar ?? document.createElement("canvas")
  if (c.width !== ancho) c.width = ancho
  if (c.height !== alto) c.height = alto
  const ctx = c.getContext("2d", { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  return { c, ctx }
}

export interface Lienzos {
  bloques?: HTMLCanvasElement
  luz?: HTMLCanvasElement
}

/**
 * Nitidez y luz de una fuente. Los 9 bloques se copian a un lienzo de 3 × 3 bloques ya a la escala de
 * 1080 px de lado corto, así que no hace falta redimensionar la imagen entera (importa en vivo, 4 veces por
 * segundo en un teléfono de gama media).
 */
export function medir(fuente: Fuente, lienzos: Lienzos = {}): Medida | null {
  const { ancho, alto } = tamano(fuente)
  if (!ancho || !alto) return null

  const escala = LADO_CORTO_NITIDEZ / Math.min(ancho, alto)
  const posiciones = posicionesBloques(Math.round(ancho * escala), Math.round(alto * escala))
  const { c: cb, ctx: xb } = lienzo(BLOQUE * 3, BLOQUE * 3, lienzos.bloques)
  lienzos.bloques = cb
  posiciones.forEach((p, k) => {
    xb.drawImage(fuente, p.x / escala, p.y / escala, BLOQUE / escala, BLOQUE / escala, (k % 3) * BLOQUE, Math.trunc(k / 3) * BLOQUE, BLOQUE, BLOQUE)
  })
  const g = gris(xb.getImageData(0, 0, BLOQUE * 3, BLOQUE * 3).data)
  const valores: number[] = []
  const bloque = new Float32Array(BLOQUE * BLOQUE)
  for (let k = 0; k < 9; k++) {
    const ox = (k % 3) * BLOQUE
    const oy = Math.trunc(k / 3) * BLOQUE
    for (let y = 0; y < BLOQUE; y++) bloque.set(g.subarray((oy + y) * BLOQUE * 3 + ox, (oy + y) * BLOQUE * 3 + ox + BLOQUE), y * BLOQUE)
    valores.push(nitidezBloque(bloque, BLOQUE))
  }

  const el = LADO_CORTO_LUZ / Math.min(ancho, alto)
  const { c: cl, ctx: xl } = lienzo(Math.round(ancho * el), Math.round(alto * el), lienzos.luz)
  lienzos.luz = cl
  xl.drawImage(fuente, 0, 0, cl.width, cl.height)
  const luz = medirLuz(gris(xl.getImageData(0, 0, cl.width, cl.height).data))

  return { nitidez: mediana(valores), luzMedia: luz.media, quemados: luz.quemados }
}

/** Mide una foto ya tomada, con la orientación del EXIF aplicada. */
export async function medirFoto(archivo: Blob): Promise<(Medida & { ancho: number; alto: number }) | null> {
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: "from-image" })
    const m = medir(bmp)
    const r = m && { ...m, ancho: bmp.width, alto: bmp.height }
    bmp.close()
    return r
  } catch {
    return null
  }
}
