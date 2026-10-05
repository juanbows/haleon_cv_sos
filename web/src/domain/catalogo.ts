import type {
  Categoria,
  ClaseVisual,
  Grupo,
  Region,
  SkuId,
  TipoRiel,
  VarianteCubo,
} from "./tipos"

/**
 * ~24 clases visuales fijadas por las reglas del Plan Victoria (PLANTEAMIENTO §4.1.1),
 * más 3 estructurales y 3 de conjunto abierto. Los colores aproximan el empaque para la
 * vista esquemática; no son colores de marca oficiales.
 */
const CLASES: ClaseVisual[] = [
  { id: "RA", nombre: "Dolex Rápida Acción", corto: "Rápida Acción", marca: "dolex", grupo: "dolex-verdes", color: "#0E7A3B", tinta: "#FFFFFF", ancho: 1.3, alto: 1, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "AV", nombre: "Dolex Avanzado x10", corto: "Avanzado", marca: "dolex", grupo: "dolex-verdes", color: "#13924A", tinta: "#FFFFFF", ancho: 0.9, alto: 0.48, apilado: "si", puedeParado: false, tipo: "producto" },
  { id: "AG", nombre: "Dolex ActivGel", corto: "ActivGel", marca: "dolex", grupo: "dolex-verdes", color: "#1B9E4B", tinta: "#FFFFFF", ancho: 1, alto: 0.55, apilado: "si", puedeParado: false, tipo: "producto" },
  { id: "FO", nombre: "Dolex Forte", corto: "Forte", marca: "dolex", grupo: "dolex-rojos", color: "#C8202F", tinta: "#FFFFFF", ancho: 0.85, alto: 0.6, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "GM", nombre: "Dolex Gripa Multi Síntomas", corto: "Gripa MS", marca: "dolex", grupo: "antigripales", color: "#1D3E8F", tinta: "#FFFFFF", ancho: 0.95, alto: 1, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "DG", nombre: "Dolex Gripa", corto: "Gripa", marca: "dolex", grupo: "antigripales", color: "#2D55B0", tinta: "#FFFFFF", ancho: 0.85, alto: 0.45, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "BB", nombre: "Dolex Bebés 1-24", corto: "Bebés", marca: "dolex", grupo: "ninos", color: "#2E9F5A", tinta: "#FFFFFF", ancho: 0.55, alto: 0.7, apilado: "criterio", puedeParado: false, tipo: "producto" },
  { id: "N2", nombre: "Dolex Niños 2+ frasco", corto: "Niños 2+", marca: "dolex", grupo: "ninos", color: "#3AAE64", tinta: "#FFFFFF", ancho: 0.55, alto: 0.72, apilado: "criterio", puedeParado: false, tipo: "producto" },
  { id: "N2C", nombre: "Dolex Niños 2+ caja", corto: "Niños 2+ caja", marca: "dolex", grupo: "ninos", color: "#28934F", tinta: "#FFFFFF", ancho: 0.7, alto: 0.92, apilado: "criterio", puedeParado: false, tipo: "producto" },
  { id: "N7", nombre: "Dolex Niños 7+", corto: "Niños 7+", marca: "dolex", grupo: "ninos", color: "#45B36D", tinta: "#FFFFFF", ancho: 0.65, alto: 0.86, apilado: "criterio", puedeParado: false, tipo: "producto" },
  { id: "UL", nombre: "Advil Ultra", corto: "Ultra", marca: "advil", grupo: "advil-adultos", color: "#E8761E", tinta: "#1A1A1A", ancho: 1, alto: 0.6, apilado: "con-cubo", puedeParado: false, tipo: "producto" },
  { id: "EC", nombre: "Advil Espalda y Cuello", corto: "Espalda y Cuello", marca: "advil", grupo: "advil-eyc", color: "#6A2C8E", tinta: "#FFFFFF", ancho: 0.85, alto: 0.55, apilado: "con-cubo", puedeParado: false, tipo: "producto" },
  { id: "MX", nombre: "Advil Max", corto: "Max", marca: "advil", grupo: "advil-adultos", color: "#C4122F", tinta: "#FFFFFF", ancho: 1, alto: 0.6, apilado: "con-cubo", puedeParado: false, tipo: "producto" },
  { id: "FE", nombre: "Advil Fem", corto: "Fem", marca: "advil", grupo: "advil-adultos", color: "#D4487E", tinta: "#FFFFFF", ancho: 0.85, alto: 0.5, apilado: "si", puedeParado: false, tipo: "producto" },
  { id: "GR", nombre: "Advil Gripa", corto: "Advil Gripa", marca: "advil", grupo: "antigripales", color: "#DCEAF6", tinta: "#12285A", ancho: 1, alto: 0.6, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "GX", nombre: "Advil Gripa Max", corto: "Gripa Max", marca: "advil", grupo: "gripa-max", color: "#14295C", tinta: "#FFFFFF", ancho: 1, alto: 0.55, apilado: "si", puedeParado: false, tipo: "producto" },
  { id: "CH", nombre: "Advil Children", corto: "Children", marca: "advil", grupo: "ninos", color: "#3EA6EE", tinta: "#0B2540", ancho: 0.6, alto: 0.86, apilado: "criterio", puedeParado: false, tipo: "producto" },
  {
    id: "AT", nombre: "AdviTabs", corto: "AdviTabs", marca: "advil", grupo: "advitabs", color: "#8ED0C6", tinta: "#0B2540", ancho: 0.8, alto: 0.45, apilado: "discrepancia", puedeParado: false, tipo: "producto",
    pendiente: "D6 · El texto no permite apilar AdviTabs sin cubo, pero los planogramas sin cubo lo muestran apilado",
  },
  { id: "VO", nombre: "Voltaren", corto: "Voltaren", marca: "voltaren", grupo: "voltaren", color: "#F1F1EC", tinta: "#D9541E", ancho: 0.35, alto: 1, apilado: "criterio", puedeParado: true, tipo: "producto" },
  { id: "SC", nombre: "Scott emulsión", corto: "Scott", marca: "scott", grupo: "scott", color: "#A85B1C", tinta: "#FFF4E0", ancho: 0.5, alto: 1.1, apilado: "no", puedeParado: false, tipo: "producto" },
  { id: "CE", nombre: "Centrum", corto: "Centrum", marca: "centrum", grupo: "centrum", color: "#EFEFEA", tinta: "#4A4A4A", ancho: 0.85, alto: 0.55, apilado: "si", puedeParado: false, tipo: "producto" },
  { id: "CUBO_AT", nombre: "Cubo AdviTabs", corto: "Cubo AdviTabs", marca: "advil", grupo: "advitabs", color: "#6FBFB3", tinta: "#0B2540", ancho: 1.5, alto: 1, apilado: "no", puedeParado: false, tipo: "cubo" },
  { id: "CUBO_GX", nombre: "Cubo Advil Gripa Max", corto: "Cubo Gripa Max", marca: "advil", grupo: "gripa-max", color: "#0F2250", tinta: "#FFFFFF", ancho: 1.5, alto: 1, apilado: "no", puedeParado: false, tipo: "cubo" },
  {
    id: "EXH_EC", nombre: "Exhibidor Advil Espalda y Cuello", corto: "Exhibidor EyC", marca: "advil", grupo: "advil-eyc", color: "#55217A", tinta: "#FFFFFF", ancho: 1.5, alto: 1, apilado: "no", puedeParado: false, tipo: "exhibidor",
    pendiente: "D4 · El documento no dice si este exhibidor cuenta como cara; se cuenta porque los planogramas con cubo solo cumplen el mínimo así",
  },
  { id: "TE", nombre: "Advil Teens", corto: "Advil Teens", marca: "advil", grupo: null, color: "#7BC043", tinta: "#0B2540", ancho: 0.8, alto: 0.6, apilado: "no", puedeParado: false, tipo: "otro-haleon" },
  { id: "NH", nombre: "No pertenece a Haleon", corto: "No Haleon", marca: "otra", grupo: null, color: "#5C625C", tinta: "#FFFFFF", ancho: 0.85, alto: 0.6, apilado: "no", puedeParado: false, tipo: "no-haleon" },
  { id: "UNK", nombre: "No identificable", corto: "?", marca: "otra", grupo: null, color: "#3A3F3A", tinta: "#FFFFFF", ancho: 0.8, alto: 0.55, apilado: "no", puedeParado: false, tipo: "desconocido" },
]

export const CATALOGO: Record<SkuId, ClaseVisual> = Object.fromEntries(
  CLASES.map((c) => [c.id, c])
) as Record<SkuId, ClaseVisual>

export const GRUPOS: Record<Grupo, { nombre: string; color: string }> = {
  "dolex-verdes": { nombre: "Dolex Verdes", color: "#1B9E4B" },
  "dolex-rojos": { nombre: "Dolex Rojos", color: "#C8202F" },
  voltaren: { nombre: "Total Voltaren", color: "#D9541E" },
  "advil-adultos": { nombre: "Total Advil Adultos", color: "#E8761E" },
  "advil-eyc": { nombre: "Advil Espalda y Cuello", color: "#6A2C8E" },
  ninos: { nombre: "Total Niños", color: "#3EA6EE" },
  antigripales: { nombre: "Total Antigripales", color: "#1D3E8F" },
  "gripa-max": { nombre: "Advil Gripa Max", color: "#14295C" },
  advitabs: { nombre: "Total AdviTabs", color: "#8ED0C6" },
  scott: { nombre: "Total Scott", color: "#A85B1C" },
  centrum: { nombre: "Total Centrum", color: "#9A9A94" },
}

export const RIELES: Record<TipoRiel, { nombre: string; tipo: string }> = {
  "dolex-5x": { nombre: "5X Más Rápido", tipo: "Dolex adultos" },
  "espalda-cuello": { nombre: "Espalda y cuello", tipo: "Advil adultos" },
  "fiebre-dolor": { nombre: "Fiebre y dolor", tipo: "Niños" },
  garganta: { nombre: "Dolor de garganta", tipo: "Antigripales" },
  multivitaminico: { nombre: "Multivitamínico", tipo: "Vitaminas" },
}

export const CATEGORIAS: Record<
  Categoria,
  { nombre: string; entrepanos: number; pagoMensual: number; transferenciaMinima: number }
> = {
  diamante: { nombre: "Diamante", entrepanos: 5, pagoMensual: 212_000, transferenciaMinima: 2_400_000 },
  oro: { nombre: "Oro", entrepanos: 4, pagoMensual: 169_000, transferenciaMinima: 2_020_000 },
  plata: { nombre: "Plata", entrepanos: 3, pagoMensual: 127_000, transferenciaMinima: 1_460_000 },
  bronce: { nombre: "Bronce", entrepanos: 2, pagoMensual: 84_000, transferenciaMinima: 900_000 },
}

export const REGIONES: Record<Region, string> = {
  costa: "Costa",
  resto: "Resto del país",
}

export const CUBOS: Record<VarianteCubo, string> = {
  "sin-cubo": "Sin cubo",
  "cubo-advitabs": "Cubo AdviTabs",
  "cubo-gripa-max": "Cubo Gripa Max",
}

export const REGLAS_APILADO_TEXTO: { regla: string; detalle: string }[] = [
  { regla: "Apilado válido siempre", detalle: "Centrum, Dolex ActivGel, Dolex Avanzado x10, Advil Fem, Advil Gripa Max" },
  { regla: "Apilado válido solo con cubo", detalle: "Advil adultos (Ultra, Max, Espalda y Cuello), Advil Gripa Max y AdviTabs" },
  { regla: "Pediátricos apilados", detalle: "Solo si los 16 frascos no caben, y solo en Diamante o mueble multimarca — regla de criterio" },
  { regla: "Voltaren apilado", detalle: "Si es frontal y no le quita espacio a analgésicos adultos — regla de criterio" },
  { regla: "Productos parados", detalle: "Solo Sensodyne y Voltaren, sin afectar la visibilidad de la marca" },
  { regla: "Cubos", detalle: "Valen como caras, no como inventario" },
  { regla: "Referencias adicionales", detalle: "Se permiten si se cumple el mínimo de caras de cada grupo" },
]

export const DISCREPANCIAS: { id: string; texto: string; supuesto: string }[] = [
  { id: "D1", texto: "Bronce aparece con 3 entrepaños en una página y con 2 en otra", supuesto: "2" },
  { id: "D2", texto: "En Oro Costa la tabla agrupa Voltaren con Dolex, pero el planograma lo ubica con Advil", supuesto: "Vale la posición del planograma" },
  { id: "D3", texto: "El planograma a veces muestra más caras que el mínimo", supuesto: "El mínimo decide el cumplimiento; el planograma, el orden" },
  { id: "D4", texto: "No se dice si el exhibidor grande de Espalda y Cuello cuenta como cara", supuesto: "Se cuenta: los planogramas con cubo solo cumplen el mínimo así" },
  { id: "D5", texto: "Plata en góndola pone Centrum antes que Scott; con cubo, al revés", supuesto: "Cada variante tiene su propio orden" },
  { id: "D6", texto: "El texto no permite apilar AdviTabs sin cubo, pero los planogramas sin cubo lo muestran apilado", supuesto: "Se cuenta y se marca para el auditor" },
]

export function clase(sku: SkuId): ClaseVisual {
  return CATALOGO[sku]
}
