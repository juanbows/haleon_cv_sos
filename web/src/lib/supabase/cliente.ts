// Cliente de Supabase para componentes de cliente ("use client").
import { createBrowserClient } from "@supabase/ssr"
import { credenciales } from "./config"

export function crearClienteNavegador() {
  const { url, clave } = credenciales()
  return createBrowserClient(url, clave)
}
