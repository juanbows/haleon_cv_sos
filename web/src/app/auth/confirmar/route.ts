// Canjea en el servidor los enlaces que envía Supabase por correo (recuperar contraseña).
// El token nunca queda en la URL de la app ni al alcance de scripts del navegador.
import type { EmailOtpType } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"
import { rutaSegura } from "@/lib/acceso/rutas"
import { crearClienteServidor } from "@/lib/supabase/servidor"

const TIPOS: EmailOtpType[] = ["recovery", "invite", "magiclink", "email", "email_change", "signup"]

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const siguiente = rutaSegura(searchParams.get("siguiente"))
  const supabase = await crearClienteServidor()

  const codigo = searchParams.get("code")
  const tokenHash = searchParams.get("token_hash")
  const tipo = searchParams.get("type") as EmailOtpType | null

  let valido = false
  if (codigo) {
    valido = !(await supabase.auth.exchangeCodeForSession(codigo)).error
  } else if (tokenHash && tipo && TIPOS.includes(tipo)) {
    valido = !(await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash })).error
  }

  const destino = new URL(valido ? siguiente : "/ingresar?enlace=vencido", request.url)
  return NextResponse.redirect(destino)
}
