import { NextResponse, type NextRequest } from "next/server"
import { CON_CUENTAS } from "@/lib/acceso/modo"
import { esPantallaDeAcceso, INICIO } from "@/lib/acceso/rutas"
import { actualizarSesion } from "@/lib/supabase/sesion"

export async function proxy(request: NextRequest) {
  if (CON_CUENTAS) return actualizarSesion(request)

  // Sin cuentas: la web abre en el panel y las pantallas de acceso quedan ocultas.
  const ruta = request.nextUrl.pathname
  if (ruta === "/" || esPantallaDeAcceso(ruta)) return NextResponse.redirect(new URL(INICIO, request.url))
  return NextResponse.next()
}

export const config = {
  // Todo menos archivos estáticos e imágenes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
}
