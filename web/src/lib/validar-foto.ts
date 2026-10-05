export type EstadoChequeo = "ok" | "aviso" | "falla" | "pendiente"

export interface Chequeo {
  id: "resolucion" | "original" | "fecha" | "riel"
  etiqueta: string
  estado: EstadoChequeo
  detalle: string
}

export interface FotoValidada {
  id: string
  nombre: string
  url?: string
  ancho: number
  alto: number
  megapixeles: number
  bytes: number
  dispositivo?: string
  fecha?: string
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

  let fecha: Chequeo = { id: "fecha", etiqueta: "Fecha", estado: "pendiente", detalle: "Sin fecha de toma en los metadatos" }
  if (d.fecha) {
    const iso = `${d.fecha.getFullYear()}-${String(d.fecha.getMonth() + 1).padStart(2, "0")}`
    const texto = `${d.fecha.getDate()} ${MESES[d.fecha.getMonth()]}`
    fecha =
      iso === mes
        ? { id: "fecha", etiqueta: texto, estado: "ok", detalle: "Tomada dentro del mes de medición" }
        : { id: "fecha", etiqueta: texto, estado: "aviso", detalle: "Tomada fuera del mes de medición: ¿foto reutilizada?" }
  }

  const riel: Chequeo = {
    id: "riel",
    etiqueta: "Riel y ángulo",
    estado: "pendiente",
    detalle: "Se verifican en el análisis: requieren el modelo de visión",
  }

  return [resolucion, original, fecha, riel]
}

export async function validarFoto(archivo: File, mes: string): Promise<FotoValidada> {
  const id = `${archivo.name}-${archivo.size}-${archivo.lastModified}`
  let ancho = 0
  let alto = 0
  try {
    const bmp = await createImageBitmap(archivo)
    ancho = bmp.width
    alto = bmp.height
    bmp.close()
  } catch {
    return {
      id, nombre: archivo.name, ancho: 0, alto: 0, megapixeles: 0, bytes: archivo.size, valida: false,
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
  const chequeos = chequear({ ancho, alto, tieneExif: !!exif && Object.keys(exif).length > 0, fecha, dispositivo }, mes)

  return {
    id,
    nombre: archivo.name,
    url: URL.createObjectURL(archivo),
    ancho,
    alto,
    megapixeles: (ancho * alto) / 1e6,
    bytes: archivo.size,
    dispositivo,
    fecha: fecha?.toISOString(),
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
      chequeos,
      valida: chequeos.every((x) => x.estado !== "falla"),
      demo: true,
    }
  })
}
