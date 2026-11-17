import type { Categoria, Mueble, Region, VarianteCubo } from "./tipos"

/**
 * Nombre estándar de una foto del Plan Victoria (docs/FORMATO_FOTOS.md).
 *
 *   pv_<codigo>_<categoria>_<region>_<cubo>_<mueble>_<seccion>_<AAAAMMDD-HHMM>_<n>.<ext>
 *   pv_11908_diamante_resto_sin-cubo_gondola_otc_20261008-1440_1.jpg
 *
 * El nombre lleva la ficha de la droguería del mes (categoría, región, cubo y mueble), así que una foto
 * suelta en una carpeta o en el chat se puede evaluar sin consultar la base. Los campos van separados por
 * "_" y ningún valor lleva "_". La misma regla está en ml/nombre_foto.py y en la base
 * (captura.prefijo_estandar): las tres deben coincidir.
 */
export type Seccion = "otc" | "cuidado-oral" | "today" | "contexto"

export const SECCIONES: Record<Seccion, string> = {
  otc: "OTC",
  "cuidado-oral": "Cuidado Oral",
  today: "Today",
  contexto: "Contexto",
}

export interface CamposNombre {
  codigo: string
  categoria: Categoria
  region: Region
  cubo: VarianteCubo
  mueble: Mueble
  seccion: Seccion
  /** Fecha y hora de la toma: la del EXIF, tal como la registró el teléfono (hora local). */
  tomada: Date
  /** Consecutivo de la foto dentro de la sección de la medición, desde 1. */
  n: number
  extension: string
}

const CATEGORIAS = ["diamante", "oro", "plata", "bronce"] as const
const REGIONES = ["costa", "resto"] as const
const CUBOS = ["sin-cubo", "cubo-advitabs", "cubo-gripa-max"] as const
const MUEBLES = ["gondola", "multimarca"] as const
const SECCIONES_VALIDAS = ["otc", "cuidado-oral", "today", "contexto"] as const
const EXTENSIONES = ["jpg", "jpeg", "png", "heic", "heif"] as const

export const PATRON_NOMBRE = new RegExp(
  "^pv_([a-z0-9][a-z0-9-]{0,62})" +
    `_(${CATEGORIAS.join("|")})_(${REGIONES.join("|")})_(${CUBOS.join("|")})_(${MUEBLES.join("|")})` +
    `_(${SECCIONES_VALIDAS.join("|")})_(\\d{8})-(\\d{4})_([1-9]\\d{0,2})\\.(${EXTENSIONES.join("|")})$`
)

/**
 * Fecha y hora como AAAAMMDD-HHMM, en hora local. El EXIF no trae zona horaria y el navegador lo lee como
 * hora local, así que se escribe tal como la registró el teléfono (igual que ml/nombre_foto.py).
 */
export function fechaLocal(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, "0")
  return `${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(fecha.getDate())}-${dos(fecha.getHours())}${dos(fecha.getMinutes())}`
}

export function extensionDe(archivo: string): string {
  const ext = archivo.split(".").pop()?.toLowerCase() ?? ""
  return (EXTENSIONES as readonly string[]).includes(ext) ? ext : "jpg"
}

/** Codigo de droguería en el formato del nombre: minúsculas, sin espacios ni "_". */
export function codigoNormalizado(codigo: string): string {
  return codigo.trim().toLowerCase().replace(/[\s_]+/g, "-")
}

export function nombreEstandar(c: CamposNombre): string {
  return [
    "pv",
    codigoNormalizado(c.codigo),
    c.categoria,
    c.region,
    c.cubo,
    c.mueble,
    c.seccion,
    fechaLocal(c.tomada),
    String(c.n),
  ].join("_") + `.${c.extension.toLowerCase()}`
}

export interface NombreLeido {
  codigo: string
  categoria: Categoria
  region: Region
  cubo: VarianteCubo
  mueble: Mueble
  seccion: Seccion
  /** "AAAA-MM-DDTHH:MM", hora local del teléfono. */
  tomada: string
  n: number
  extension: string
}

/** Lee un nombre estándar; devuelve null si no lo es. */
export function leerNombre(nombre: string): NombreLeido | null {
  const m = PATRON_NOMBRE.exec(nombre)
  if (!m) return null
  const [, codigo, categoria, region, cubo, mueble, seccion, dia, hora, n, extension] = m
  return {
    codigo,
    categoria: categoria as Categoria,
    region: region as Region,
    cubo: cubo as VarianteCubo,
    mueble: mueble as Mueble,
    seccion: seccion as Seccion,
    tomada: `${dia.slice(0, 4)}-${dia.slice(4, 6)}-${dia.slice(6, 8)}T${hora.slice(0, 2)}:${hora.slice(2, 4)}`,
    n: Number(n),
    extension,
  }
}
