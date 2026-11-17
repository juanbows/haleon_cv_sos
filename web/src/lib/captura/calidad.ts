/**
 * Chequeos de calidad de la captura guiada (docs/CAPTURA_GUIADA.md §4). Funciones puras: las usan el visor en
 * vivo y la revisión de cada foto. Las mismas medidas, con los mismos números, están en
 * ml/captura/calibrar_calidad.py, que calibró los umbrales de la foto con las 34 originales de mock de fotos/.
 * Los umbrales en vivo y los de los sensores son provisionales hasta medirlos con el teléfono de campo.
 */

export type EstadoIndicador = "ok" | "aviso" | "falla" | "pendiente"

export type IdIndicador = "nivel" | "vertical" | "quieto" | "nitidez" | "luz" | "resolucion" | "rieles"

export interface Indicador {
  id: IdIndicador
  etiqueta: string
  estado: EstadoIndicador
  /** Qué hacer, en una frase corta. */
  detalle: string
}

/** La nitidez se mide con la imagen llevada a este lado corto: es lo que entrega el video del teléfono. */
export const LADO_CORTO_NITIDEZ = 1080
/** Lado de cada uno de los 3 × 3 bloques centrales donde se mide la nitidez. */
export const BLOQUE = 256
/** La luz se mide con la imagen llevada a este lado corto. */
export const LADO_CORTO_LUZ = 270

export const UMBRALES = {
  /** Foto: nitidez direccional. Con 100, pasa el 97 % de las originales y no pasa ninguna desenfocada ni movida. */
  nitidez: { falla: 100, aviso: 200 },
  /** En vivo el video es más suave que la foto: se compara con lo mejor de los últimos segundos. */
  nitidezVivo: { ok: 0.6, aviso: 0.35, piso: 10 },
  /** Luminancia media (0–255). Las originales van de 108 a 165. */
  luz: { oscura: 60, tenue: 90, quemada: 210 },
  /** Porcentaje de píxeles quemados (≥ 250): reflejos del flash, del vidrio o de las luces. Máximo en las originales: 2,7 %. */
  reflejos: { aviso: 3, falla: 8 },
  /** Grados de giro respecto al horizonte. */
  nivel: { ok: 2, aviso: 5 },
  /** Grados que el teléfono se aparta de la vertical: la cámara debe mirar la góndola de frente. */
  vertical: { ok: 5, aviso: 12 },
  /** Velocidad de giro del teléfono, en grados por segundo. */
  quieto: { ok: 8, aviso: 20 },
  /** Megapíxeles de la foto, igual que la validación al cargar (lib/validar-foto.ts). */
  megapixeles: { ok: 8, aviso: 3 },
} as const

const fmt1 = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 })
const fmt0 = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 })

/** Luminancia Rec. 601 de una imagen RGBA. */
export function gris(rgba: Uint8ClampedArray): Float32Array {
  const g = new Float32Array(rgba.length / 4)
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114
  return g
}

/**
 * Esquina superior izquierda de los 3 × 3 bloques centrales, en una imagen de ancho × alto
 * (la misma regla que calibrar_calidad.py: paso = (lado − bloque) / 4, bloques en los pasos 1, 2 y 3).
 */
export function posicionesBloques(ancho: number, alto: number, bloque = BLOQUE): { x: number; y: number }[] {
  const pasoX = (ancho - bloque) / 4
  const pasoY = (alto - bloque) / 4
  const pos: { x: number; y: number }[] = []
  for (const i of [1, 2, 3]) for (const j of [1, 2, 3]) pos.push({ x: Math.trunc(pasoX * i), y: Math.trunc(pasoY * j) })
  return pos
}

function varianza(suma: number, sumaCuadrados: number, n: number): number {
  const media = suma / n
  return sumaCuadrados / n - media * media
}

/**
 * Nitidez direccional de un bloque cuadrado en escala de grises: la menor de las varianzas de la segunda
 * derivada horizontal y vertical. A diferencia del laplaciano, también cae cuando la foto está movida en una
 * sola dirección (docs/CAPTURA_GUIADA.md §4.1).
 */
export function nitidezBloque(g: Float32Array, lado: number): number {
  let sx = 0, sxx = 0, sy = 0, syy = 0, n = 0
  for (let y = 1; y < lado - 1; y++) {
    const fila = y * lado
    for (let x = 1; x < lado - 1; x++) {
      const c = g[fila + x]
      const dxx = g[fila + x - 1] + g[fila + x + 1] - 2 * c
      const dyy = g[fila - lado + x] + g[fila + lado + x] - 2 * c
      sx += dxx
      sxx += dxx * dxx
      sy += dyy
      syy += dyy * dyy
      n++
    }
  }
  return Math.min(varianza(sx, sxx, n), varianza(sy, syy, n))
}

export function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b)
  const m = v.length >> 1
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

/** Luminancia media y porcentaje de píxeles quemados (≥ 250) y oscuros (≤ 15). */
export function medirLuz(g: Float32Array): { media: number; quemados: number; oscuros: number } {
  let suma = 0, quemados = 0, oscuros = 0
  for (const v of g) {
    suma += v
    if (v >= 250) quemados++
    else if (v <= 15) oscuros++
  }
  return { media: suma / g.length, quemados: (quemados / g.length) * 100, oscuros: (oscuros / g.length) * 100 }
}

/**
 * Giro e inclinación a partir de la gravedad que mide el acelerómetro (ejes del dispositivo: x a la derecha,
 * y hacia arriba de la pantalla, z hacia quien la mira). Sirve en vertical y en horizontal, y no depende del
 * signo que use cada sistema (iOS lo invierte respecto a Android).
 *
 * - `nivel`: grados con signo que la pantalla se aparta del horizonte; rotar una línea `nivel` grados en CSS
 *   dibuja el horizonte verdadero.
 * - `vertical`: grados que el teléfono se aparta de estar parado, de frente a la góndola.
 */
export function inclinacion(g: { x: number; y: number; z: number }): { nivel: number; vertical: number } | null {
  const plano = Math.hypot(g.x, g.y)
  if (plano + Math.abs(g.z) < 1) return null
  const angulo = (Math.atan2(g.x, g.y) * 180) / Math.PI
  const nivel = angulo - Math.round(angulo / 90) * 90
  const vertical = (Math.atan2(Math.abs(g.z), plano) * 180) / Math.PI
  return { nivel, vertical }
}

export function indicadorNivel(grados: number | null): Indicador {
  if (grados === null) return { id: "nivel", etiqueta: "Nivel", estado: "pendiente", detalle: "Sin sensor de movimiento" }
  const a = Math.abs(grados)
  const etiqueta = `Nivel · ${fmt1.format(a)}°`
  if (a <= UMBRALES.nivel.ok) return { id: "nivel", etiqueta, estado: "ok", detalle: "Derecho" }
  return {
    id: "nivel",
    etiqueta,
    estado: a <= UMBRALES.nivel.aviso ? "aviso" : "falla",
    detalle: "Endereza el teléfono: alinea la línea blanca con la verde",
  }
}

export function indicadorVertical(grados: number | null): Indicador {
  if (grados === null) return { id: "vertical", etiqueta: "De frente", estado: "pendiente", detalle: "Sin sensor de movimiento" }
  const etiqueta = `De frente · ${fmt0.format(grados)}°`
  if (grados <= UMBRALES.vertical.ok) return { id: "vertical", etiqueta, estado: "ok", detalle: "Perpendicular a la góndola" }
  return {
    id: "vertical",
    etiqueta,
    estado: grados <= UMBRALES.vertical.aviso ? "aviso" : "falla",
    detalle: "Pon el teléfono parado, paralelo a la góndola, a media altura",
  }
}

export function indicadorQuieto(gradosPorSegundo: number | null): Indicador {
  if (gradosPorSegundo === null) return { id: "quieto", etiqueta: "Quieto", estado: "pendiente", detalle: "Sin giroscopio" }
  if (gradosPorSegundo <= UMBRALES.quieto.ok) return { id: "quieto", etiqueta: "Quieto", estado: "ok", detalle: "Estable" }
  return {
    id: "quieto",
    etiqueta: "Quieto",
    estado: gradosPorSegundo <= UMBRALES.quieto.aviso ? "aviso" : "falla",
    detalle: "Quédate quieto un momento",
  }
}

/** Nitidez de la foto ya tomada: umbrales calibrados (calibrar_calidad.py). */
export function indicadorNitidezFoto(valor: number): Indicador {
  const etiqueta = `Nitidez · ${fmt0.format(valor)}`
  if (valor >= UMBRALES.nitidez.aviso) return { id: "nitidez", etiqueta, estado: "ok", detalle: "Nítida" }
  if (valor >= UMBRALES.nitidez.falla) return { id: "nitidez", etiqueta, estado: "aviso", detalle: "Algo suave: amplíala y revisa que se lea la variante" }
  return { id: "nitidez", etiqueta, estado: "falla", detalle: "Movida o desenfocada: repítela" }
}

/** Nitidez en vivo: relativa a lo mejor de los últimos segundos, con un piso para el desenfoque evidente. */
export function indicadorNitidezVivo(valor: number | null, mejorReciente: number): Indicador {
  if (valor === null) return { id: "nitidez", etiqueta: "Nítida", estado: "pendiente", detalle: "Midiendo…" }
  const r = mejorReciente > 0 ? valor / mejorReciente : 1
  if (valor >= UMBRALES.nitidezVivo.piso && r >= UMBRALES.nitidezVivo.ok) return { id: "nitidez", etiqueta: "Nítida", estado: "ok", detalle: "Enfocada" }
  return {
    id: "nitidez",
    etiqueta: "Nítida",
    estado: valor >= UMBRALES.nitidezVivo.piso && r >= UMBRALES.nitidezVivo.aviso ? "aviso" : "falla",
    detalle: "Espera a que enfoque o toca la pantalla",
  }
}

export function indicadorLuz(media: number, quemados: number): Indicador {
  if (media < UMBRALES.luz.oscura) return { id: "luz", etiqueta: "Luz", estado: "falla", detalle: "Muy oscura: busca más luz, sin flash" }
  if (quemados >= UMBRALES.reflejos.falla) return { id: "luz", etiqueta: "Reflejos", estado: "falla", detalle: "Hay reflejos: muévete un poco o abre la vitrina" }
  if (quemados >= UMBRALES.reflejos.aviso) return { id: "luz", etiqueta: "Reflejos", estado: "aviso", detalle: "Algunos reflejos: revisa que no tapen texto" }
  if (media < UMBRALES.luz.tenue) return { id: "luz", etiqueta: "Luz", estado: "aviso", detalle: "Poca luz" }
  if (media > UMBRALES.luz.quemada) return { id: "luz", etiqueta: "Luz", estado: "aviso", detalle: "Demasiado clara" }
  return { id: "luz", etiqueta: "Luz", estado: "ok", detalle: "Bien iluminada" }
}

export function indicadorResolucion(ancho: number, alto: number): Indicador {
  const mp = (ancho * alto) / 1e6
  const etiqueta = `${fmt1.format(mp)} MP`
  if (mp >= UMBRALES.megapixeles.ok) return { id: "resolucion", etiqueta, estado: "ok", detalle: "Resolución suficiente para leer la variante" }
  if (mp >= UMBRALES.megapixeles.aviso) {
    return { id: "resolucion", etiqueta, estado: "aviso", detalle: "Menos de 8 MP: si no se lee la variante, usa la cámara del teléfono" }
  }
  return { id: "resolucion", etiqueta, estado: "falla", detalle: "Muy baja resolución: usa la cámara del teléfono" }
}

/** Fase 2 (docs/CAPTURA_GUIADA.md §6): encontrar los rieles necesita el detector de rieles (E4). */
export const INDICADOR_RIELES: Indicador = {
  id: "rieles",
  etiqueta: "Rieles",
  estado: "pendiente",
  detalle: "Requiere el modelo de rieles (fase 2)",
}

/** El problema más importante primero: es la indicación que se muestra en grande. */
const PRIORIDAD: IdIndicador[] = ["vertical", "nivel", "quieto", "nitidez", "luz", "resolucion"]

export function principal(indicadores: Indicador[]): Indicador | undefined {
  for (const estado of ["falla", "aviso"] as const) {
    for (const id of PRIORIDAD) {
      const i = indicadores.find((x) => x.id === id && x.estado === estado)
      if (i) return i
    }
  }
  return undefined
}
