// Cliente de Supabase para Server Components, Server Actions y Route Handlers.
// Crear uno por petición: nunca compartirlo entre peticiones.
import "server-only"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { credenciales, opcionesCookie } from "./config"

export async function crearClienteServidor() {
  const almacen = await cookies()
  const { url, clave } = credenciales()
  return createServerClient(url, clave, {
    cookies: {
      getAll() {
        return almacen.getAll()
      },
      setAll(porEscribir) {
        try {
          porEscribir.forEach(({ name, value, options }) => almacen.set(name, value, opcionesCookie(options)))
        } catch {
          // Un Server Component no puede escribir cookies. El proxy ya refrescó la sesión
          // al inicio de la navegación, así que aquí se puede ignorar.
        }
      },
    },
  })
}
