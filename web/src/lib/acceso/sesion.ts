// Capa de datos de la sesión: toda página y acción protegida pasa por aquí.
// getClaims() verifica la firma del token en cada llamada; nunca getSession() en el servidor.
import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { supabaseConfigurado } from "@/lib/supabase/config"
import { crearClienteServidor } from "@/lib/supabase/servidor"
import type { Database } from "@/lib/supabase/tipos-bd"
import { CON_CUENTAS } from "./modo"

export type Rol = Database["core"]["Enums"]["rol"]

export const ROLES: Record<Rol, string> = {
  "auditor-campo": "Auditor de campo",
  supervisor: "Supervisor",
  "analista-haleon": "Analista Haleon",
  "ciencia-datos": "Ciencia de datos",
  admin: "Administrador",
}

export interface Sesion {
  id: string
  correo: string
  nombre: string | null
  /** Nulo mientras un administrador no habilite la cuenta. */
  rol: Rol | null
  demostracion?: boolean
}

/**
 * El rol y el nombre llegan en el token (hook de Supabase) solo para decidir qué
 * pantalla mostrar. Los datos los protege RLS, que lee el rol de la base en cada consulta.
 */
export const leerSesion = cache(async (): Promise<Sesion | null> => {
  // Sin cuentas (lib/acceso/modo.ts) o sin Supabase, todo el panel usa la sesión de demostración.
  if (!CON_CUENTAS || !supabaseConfigurado()) {
    return { id: "demostracion", correo: "sin-supabase@local", nombre: "Modo demostración", rol: "admin", demostracion: true }
  }
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims) return null

  const claims = data.claims
  const meta = (claims.app_metadata ?? {}) as { rol?: string; nombre?: string }
  const rol = meta.rol && meta.rol in ROLES ? (meta.rol as Rol) : null
  return { id: claims.sub, correo: claims.email ?? "", nombre: meta.nombre ?? null, rol }
})

/** Para el panel: exige sesión y cuenta habilitada. */
export async function exigirAcceso(): Promise<Sesion & { rol: Rol }> {
  const sesion = await leerSesion()
  if (!sesion) redirect("/ingresar")
  if (!sesion.rol) redirect("/pendiente")
  return sesion as Sesion & { rol: Rol }
}

/** Para pantallas de cuenta (pendiente, restablecer): basta con tener sesión. */
export async function exigirCuenta(): Promise<Sesion> {
  const sesion = await leerSesion()
  if (!sesion) redirect("/ingresar")
  return sesion
}
