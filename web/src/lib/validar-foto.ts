import type { Seccion } from "@/domain/nombre-foto"
import { extensionDe } from "@/domain/nombre-foto"
import { medir } from "@/lib/captura/analizar"
import { indicadorLuz, indicadorNitidezFoto } from "@/lib/captura/calidad"

export type EstadoChequeo = "ok" | "aviso" | "falla" | "pendiente"

export interface Chequeo {
  id: "resolucion" | "original" | "fecha" | "riel" | "nitidez" | "luz" | "nivel" | "vertical"
  etiqueta: string
  estado: EstadoChequeo
  detalle: string
}

export interface FotoValidada {
  id: string
  /** Nombre con el que llegó el archivo (cámara, WhatsApp) o el de la captura. */
  nombre: string
  url?: string
  ancho: number
  alto: number
  megapixeles: number
  bytes: number
  dispositivo?: string
  /** Fecha de la toma según el EXIF (ISO). */
  fecha?: string
  /** Fecha que lleva el nombre estándar: la del EXIF, la del disparo en la captura o, sin ellas, la del archivo (ISO). */
  tomada: string
  extension: string
  /** Cargada desde el equipo o tomada en el punto con la captura guiada. */
  origen: "carga" | "captura"
  /** Sección del plan que muestra la foto. Obligatoria para analizar. */
  seccion?: Seccion
  /** El archivo original, para subirlo cuando la app guarde las fotos. */
  archivo?: Blob
  chequeos: Chequeo[]
  valida: boolean
  demo?: boolean
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

/** Protocolo de captura (PLANTEAMIENTO §7.1). Todo se evalúa en el navegador; la foto no sale del equipo. */
export function chequear(
  d: { ancho: number; alto: number; tieneExif: boolean; fecha?: Date; dispositivo?: string },
  mes: string
): Chequeo[] {
  const mp = (d.ancho * d.alto) / 1e6
  const ladoLargo = Math.max(d.ancho, d.alto)
  const mpTxt = mp.toLocaleString("es-CO", { maximumFractionDigits: 1 })

  const resolucion: Chequeo =
    mp >= 8
      ? { id: "resolucion", etiqueta: `${mpTxt} MP`, estado: "ok", detalle: "Resolución suficiente para leer la palabra de variante" }
      : mp >= 3
        ? { id: "resolucion", etiqueta: `${mpTxt} MP`, estado: "aviso", detalle: "Por debajo de 8 MP: la identidad de cajas pequeñas puede fallar" }
        : { id: "resolucion", etiqueta: `${mpTxt} MP`, estado: "falla", detalle: "Muy baja resolución: se pierde la identidad de las cajas" }

  const original: Chequeo =
    ladoLargo === 1600 && !d.tieneExif
      ? { id: "original", etiqueta: "Reenviada", estado: "falla", detalle: "Parece reenviada por WhatsApp (1600 px, sin metadatos). Súbela como archivo original." }
      : !d.tieneExif
        ? { id: "original", etiqueta: "Sin metadatos", estado: "aviso", detalle: "No se puede verificar la fecha ni el dispositivo" }
        : { id: "original", etiqueta: "Archivo original", estado: "ok", detalle: d.dispositivo ? `Tomada con ${d.dispositivo}` : "Conserva los metadatos de la cámara" }

  const fecha: Chequeo = d.fecha
    ? chequeoFecha(d.fecha, mes)
    : { id: "fecha", etiqueta: "Fecha", estado: "pendiente", detalle: "Sin fecha de toma en los metadatos" }

  return [resolucion, original, fecha, CHEQUEO_RIEL]
}

/** La foto debe ser del mes que se mide: una de otro mes puede ser reutilizada. */
export function chequeoFecha(fecha: Date, mes: string): Chequeo {
  const iso = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`
  const texto = `${fecha.getDate()} ${MESES[fecha.getMonth()]}`
  return iso === mes
    ? { id: "fecha", etiqueta: texto, estado: "ok", detalle: "Tomada dentro del mes de medición" }
    : { id: "fecha", etiqueta: texto, estado: "aviso", detalle: "Tomada fuera del mes de medición: ¿foto reutilizada?" }
}

export const CHEQUEO_RIEL: Chequeo = {
  id: "riel",
  etiqueta: "Riel y ángulo",
  estado: "pendiente",
  detalle: "Se verifican en el análisis: requieren el modelo de visión",
}

export async function validarFoto(archivo: File, mes: string): Promise<FotoValidada> {
  const id = `${archivo.name}-${archivo.size}-${archivo.lastModified}`
  const base = {
    id,
    nombre: archivo.name,
    bytes: archivo.size,
    extension: extensionDe(archivo.name),
    origen: "carga" as const,
    archivo,
    tomada: new Date(archivo.lastModified || Date.now()).toISOString(),
  }
  let ancho = 0
  let alto = 0
  let calidad: Chequeo[] = []
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: "from-image" })
    ancho = bmp.width
    alto = bmp.height
    // Nitidez y luz con la misma medida y los mismos umbrales que la captura guiada (docs/CAPTURA_GUIADA.md §4).
    const m = medir(bmp)
    if (m) calidad = [indicadorNitidezFoto(m.nitidez) as Chequeo, indicadorLuz(m.luzMedia, m.quemados) as Chequeo]
    bmp.close()
  } catch {
    return {
      ...base, ancho: 0, alto: 0, megapixeles: 0, valida: false,
      chequeos: [{ id: "resolucion", etiqueta: "Ilegible", estado: "falla", detalle: "El navegador no pudo leer la imagen (¿HEIC?). Expórtala como JPG." }],
    }
  }

  let exif: { DateTimeOriginal?: Date; Make?: string; Model?: string } | undefined
  try {
    // Import dinámico: exifr solo se usa en el navegador y así no se evalúa al prerenderizar.
    const { default: exifr } = await import("exifr")
    exif = await exifr.parse(archivo, ["DateTimeOriginal", "Make", "Model"])
  } catch {
    exif = undefined
  }
  const dispositivo = [exif?.Make, exif?.Model].filter(Boolean).join(" ") || undefined
  const fecha = exif?.DateTimeOriginal instanceof Date ? exif.DateTimeOriginal : undefined
  const [resolucion, ...resto] = chequear({ ancho, alto, tieneExif: !!exif && Object.keys(exif).length > 0, fecha, dispositivo }, mes)
  const chequeos = [resolucion, ...calidad, ...resto]

  return {
    ...base,
    url: URL.createObjectURL(archivo),
    ancho,
    alto,
    megapixeles: (ancho * alto) / 1e6,
    dispositivo,
    fecha: fecha?.toISOString(),
    tomada: fecha?.toISOString() ?? base.tomada,
    chequeos,
    valida: chequeos.every((c) => c.estado !== "falla"),
  }
}

/** Ejemplos para probar el flujo sin fotos reales. El tercero reproduce las fotos de muestra de septiembre. */
export function ejemplos(mes: string): FotoValidada[] {
  const casos = [
    { nombre: "gondola-frontal.jpg", ancho: 4000, alto: 3000, tieneExif: true, fecha: new Date(2026, 8, 24, 10, 12), dispositivo: "Samsung SM-A546E", bytes: 3_412_000 },
    { nombre: "entrepanos-inferiores.jpg", ancho: 3000, alto: 4000, tieneExif: true, fecha: new Date(2026, 8, 24, 10, 13), dispositivo: "Samsung SM-A546E", bytes: 3_180_000 },
    { nombre: "IMG-20260924-WA0012.jpg", ancho: 1600, alto: 1200, tieneExif: false, bytes: 273_060 },
  ]
  return casos.map((c, i) => {
    const chequeos = chequear(c, mes)
    return {
      id: `ejemplo-${i}`,
      nombre: c.nombre,
      ancho: c.ancho,
      alto: c.alto,
      megapixeles: (c.ancho * c.alto) / 1e6,
      bytes: c.bytes,
      dispositivo: c.dispositivo,
      fecha: c.fecha?.toISOString(),
      tomada: (c.fecha ?? new Date(2026, 8, 24, 10, 15)).toISOString(),
      extension: "jpg",
      origen: "carga" as const,
      chequeos,
      valida: chequeos.every((x) => x.estado !== "falla"),
      demo: true,
    }
  })
}
