// Rutas del flujo de acceso. Lo usan el proxy, las páginas y las acciones.

/** Se pueden visitar sin sesión. */
export const RUTAS_PUBLICAS = ["/ingresar", "/registro", "/recuperar", "/auth/confirmar"]

/** Con sesión, estas pantallas no tienen sentido: se va al panel. */
export const RUTAS_SOLO_SIN_SESION = ["/ingresar", "/registro"]

/**
 * Abrir la web (raíz) o la pantalla de ingreso cierra la sesión que hubiera: la app
 * siempre empieza en el inicio de sesión y la cuenta no queda abierta.
 */
export const RUTAS_QUE_CIERRAN_SESION = ["/", "/ingresar"]

/** Todas las pantallas del flujo de cuentas. Sin cuentas (lib/acceso/modo.ts) quedan ocultas. */
export const PANTALLAS_DE_ACCESO = ["/ingresar", "/registro", "/recuperar", "/restablecer", "/pendiente", "/auth/confirmar"]

export const INICIO = "/panorama"

export function esPublica(ruta: string): boolean {
  return RUTAS_PUBLICAS.some((r) => ruta === r || ruta.startsWith(`${r}/`))
}

export function esPantallaDeAcceso(ruta: string): boolean {
  return PANTALLAS_DE_ACCESO.some((r) => ruta === r || ruta.startsWith(`${r}/`))
}

/**
 * Destino tras ingresar. Solo rutas internas: evita que un enlace manipulado
 * (?siguiente=https://otro-sitio) mande a la persona fuera de la app.
 */
export function rutaSegura(valor: unknown, porDefecto = INICIO): string {
  if (typeof valor !== "string" || !valor.startsWith("/") || valor.startsWith("//") || valor.includes("\\")) {
    return porDefecto
  }
  if (RUTAS_SOLO_SIN_SESION.some((r) => valor === r || valor.startsWith(`${r}?`))) return porDefecto
  return valor
}
