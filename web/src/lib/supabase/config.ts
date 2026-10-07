// Conexión al proyecto de Supabase. Los valores vienen de web/.env.local (plantilla en .env.example).
// Mientras no estén definidos, la app sigue funcionando solo con los datos de demostración.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

export function supabaseConfigurado(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY)
}

/**
 * Las variables NEXT_PUBLIC_ terminan en el navegador. Si por error se pone ahí la clave
 * secreta (o la service_role antigua), cualquiera podría saltarse la seguridad de la base.
 */
export function esClaveSecreta(clave: string): boolean {
  if (clave.startsWith("sb_secret_")) return true
  const partes = clave.split(".")
  if (partes.length !== 3) return false
  try {
    const carga = JSON.parse(atob(partes[1].replace(/-/g, "+").replace(/_/g, "/")))
    return carga?.role === "service_role"
  } catch {
    return false
  }
}

export function credenciales(): { url: string; clave: string } {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      "Supabase no está configurado: define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en web/.env.local",
    )
  }
  if (esClaveSecreta(SUPABASE_PUBLISHABLE_KEY)) {
    throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contiene una clave secreta: usa la clave publicable")
  }
  return { url: SUPABASE_URL, clave: SUPABASE_PUBLISHABLE_KEY }
}

/**
 * Opciones de las cookies de sesión. HttpOnly: un script inyectado en la página no puede
 * leer el token. La app no usa el cliente de Supabase en el navegador para autenticarse:
 * todo pasa por el servidor.
 */
export const OPCIONES_COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const

/**
 * Cookies de sesión del navegador: sin fecha de vencimiento, así que al cerrar el
 * navegador la sesión desaparece (la cuenta no queda abierta). Se respeta el borrado
 * (maxAge 0), que es como Supabase cierra la sesión.
 */
export function opcionesCookie<T extends { maxAge?: number; expires?: Date | number | string }>(opciones: T) {
  if (opciones.maxAge === 0) return { ...opciones, ...OPCIONES_COOKIE }
  const resto = { ...opciones }
  delete resto.maxAge
  delete resto.expires
  return { ...resto, ...OPCIONES_COOKIE }
}
