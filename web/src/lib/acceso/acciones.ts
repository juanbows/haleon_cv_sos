"use server"

// Acciones del flujo de acceso. Next.js trata cada Server Action como un endpoint
// público: todas validan lo que reciben y ninguna confía en la interfaz.
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { crearClienteServidor } from "@/lib/supabase/servidor"
import { problemaDeContrasena } from "./contrasena"
import { estaFiltrada } from "./filtradas"
import { INICIO, rutaSegura } from "./rutas"
import { exigirCuenta } from "./sesion"

export interface Estado {
  error?: string
  ok?: string
  correo?: string
}

/** Versión del aviso de privacidad vigente. Cambiarla si cambia el texto. */
const VERSION_AVISO = "2026-10-06"

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function texto(form: FormData, campo: string) {
  const valor = form.get(campo)
  return typeof valor === "string" ? valor : ""
}

function correoDe(form: FormData) {
  return texto(form, "correo").trim().toLowerCase().slice(0, 254)
}

export async function ingresar(_: Estado, form: FormData): Promise<Estado> {
  const correo = correoDe(form)
  const contrasena = texto(form, "contrasena")
  if (!CORREO.test(correo) || !contrasena) return { error: "Escribe tu correo y tu contraseña", correo }

  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena })
  if (error) {
    // Mensaje neutro: no revela si el correo tiene cuenta.
    return {
      error: error.status === 429 ? "Demasiados intentos. Espera unos minutos y vuelve a probar." : "Correo o contraseña incorrectos",
      correo,
    }
  }
  redirect(rutaSegura(texto(form, "siguiente")))
}

export async function registrarse(_: Estado, form: FormData): Promise<Estado> {
  const correo = correoDe(form)
  const contrasena = texto(form, "contrasena")
  if (!CORREO.test(correo)) return { error: "Escribe un correo válido", correo }

  const problema = problemaDeContrasena(contrasena)
  if (problema) return { error: problema, correo }
  if (contrasena !== texto(form, "confirmacion")) return { error: "Las contraseñas no coinciden", correo }
  if (form.get("aviso") !== "on") return { error: "Para crear la cuenta debes aceptar el aviso de privacidad", correo }
  if (await estaFiltrada(contrasena)) {
    return { error: "Esa contraseña aparece en filtraciones conocidas de internet. Elige otra.", correo }
  }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.auth.signUp({
    email: correo,
    password: contrasena,
    options: { data: { aviso_privacidad: { version: VERSION_AVISO, aceptado_en: new Date().toISOString() } } },
  })
  if (error || !data.session) {
    if (error?.status === 429) return { error: "Demasiados intentos. Espera unos minutos y vuelve a probar.", correo }
    return { error: "No pudimos crear la cuenta. Si ya tienes una, ingresa o recupera tu contraseña.", correo }
  }
  redirect(INICIO)
}

export async function recuperar(_: Estado, form: FormData): Promise<Estado> {
  const correo = correoDe(form)
  if (!CORREO.test(correo)) return { error: "Escribe un correo válido", correo }

  const origen = (await headers()).get("origin") ?? "http://localhost:3000"
  const supabase = await crearClienteServidor()
  // Supabase solo acepta destinos de su lista de redirecciones permitidas.
  await supabase.auth.resetPasswordForEmail(correo, {
    redirectTo: `${origen}/auth/confirmar?siguiente=/restablecer`,
  })
  // Misma respuesta exista o no la cuenta.
  return { ok: "Si el correo tiene una cuenta, te llegará un enlace para crear una contraseña nueva.", correo }
}

export async function restablecer(_: Estado, form: FormData): Promise<Estado> {
  await exigirCuenta()
  const contrasena = texto(form, "contrasena")
  const problema = problemaDeContrasena(contrasena)
  if (problema) return { error: problema }
  if (contrasena !== texto(form, "confirmacion")) return { error: "Las contraseñas no coinciden" }
  if (await estaFiltrada(contrasena)) {
    return { error: "Esa contraseña aparece en filtraciones conocidas de internet. Elige otra." }
  }

  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.updateUser({ password: contrasena })
  if (error) return { error: "No se pudo cambiar la contraseña. Pide un enlace nuevo." }
  // Cualquier otra sesión abierta con la contraseña anterior se cierra.
  await supabase.auth.signOut({ scope: "others" })
  redirect(INICIO)
}

/** En la pantalla de cuenta sin acceso: pide un token nuevo por si ya la reactivaron. */
export async function revisarEstado(): Promise<void> {
  await exigirCuenta()
  const supabase = await crearClienteServidor()
  await supabase.auth.refreshSession()
  redirect(INICIO)
}

export async function salir(): Promise<void> {
  const supabase = await crearClienteServidor()
  await supabase.auth.signOut({ scope: "local" })
  redirect("/ingresar")
}
