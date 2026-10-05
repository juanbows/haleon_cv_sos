import type { FichaPDV } from "./tipos"

/**
 * Fichas de los 11 PDV del programa (datos de demostración: nombres y ubicaciones ficticios).
 * La ficha es mensual: categoría, región, cubo y mueble pueden cambiar entre meses (§4.2, E1).
 */
export const DROGUERIAS: FichaPDV[] = [
  { id: "san-rafael", nombre: "Droguería San Rafael", ciudad: "Bogotá", barrio: "Chapinero", region: "resto", categoria: "diamante", cubo: "cubo-advitabs", mueble: "gondola" },
  { id: "la-colina", nombre: "Droguería La Colina", ciudad: "Medellín", barrio: "Laureles", region: "resto", categoria: "oro", cubo: "sin-cubo", mueble: "gondola" },
  { id: "el-prado", nombre: "Droguería El Prado", ciudad: "Barranquilla", barrio: "El Prado", region: "costa", categoria: "diamante", cubo: "sin-cubo", mueble: "gondola" },
  { id: "central", nombre: "Droguería Central", ciudad: "Cali", barrio: "Granada", region: "resto", categoria: "plata", cubo: "cubo-gripa-max", mueble: "gondola" },
  { id: "bocagrande", nombre: "Droguería Bocagrande", ciudad: "Cartagena", barrio: "Bocagrande", region: "costa", categoria: "oro", cubo: "cubo-gripa-max", mueble: "gondola" },
  { id: "cabecera", nombre: "Droguería Cabecera", ciudad: "Bucaramanga", barrio: "Cabecera", region: "resto", categoria: "oro", cubo: "sin-cubo", mueble: "gondola" },
  { id: "los-alamos", nombre: "Droguería Los Álamos", ciudad: "Pereira", barrio: "Álamos", region: "resto", categoria: "bronce", cubo: "sin-cubo", mueble: "gondola" },
  { id: "santa-fe", nombre: "Droguería Santa Fe", ciudad: "Bogotá", barrio: "Suba", region: "resto", categoria: "diamante", cubo: "sin-cubo", mueble: "gondola" },
  { id: "rodadero", nombre: "Droguería El Rodadero", ciudad: "Santa Marta", barrio: "El Rodadero", region: "costa", categoria: "diamante", cubo: "cubo-gripa-max", mueble: "gondola" },
  { id: "la-floresta", nombre: "Droguería La Floresta", ciudad: "Medellín", barrio: "La Floresta", region: "resto", categoria: "plata", cubo: "sin-cubo", mueble: "gondola" },
  { id: "ciudad-jardin", nombre: "Droguería Ciudad Jardín", ciudad: "Cali", barrio: "Ciudad Jardín", region: "resto", categoria: "plata", cubo: "cubo-advitabs", mueble: "gondola" },
]

export function drogueria(id: string): FichaPDV | undefined {
  return DROGUERIAS.find((d) => d.id === id)
}
