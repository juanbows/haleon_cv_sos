// Refresco de la sesión de Supabase en cada navegación y redirecciones optimistas.
// Lo usa src/proxy.ts. No es la barrera de seguridad: esa está en la capa de datos
// (lib/acceso/sesion.ts) y en RLS. El proxy solo evita mostrar pantallas vacías.
import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { esPublica, INICIO, RUTAS_QUE_CIERRAN_SESION, RUTAS_SOLO_SIN_SESION } from "@/lib/acceso/rutas"
import { esClaveSecreta, opcionesCookie, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config"

export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request })
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || esClaveSecreta(SUPABASE_PUBLISHABLE_KEY)) return respuesta

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(porEscribir, encabezados) {
        porEscribir.forEach(({ name, value }) => request.cookies.set(name, value))
        respuesta = NextResponse.next({ request })
        porEscribir.forEach(({ name, value, options }) =>
          respuesta.cookies.set(name, value, opcionesCookie(options)),
        )
        // Evita que un CDN guarde en caché una respuesta con la sesión de otro usuario.
        Object.entries(encabezados).forEach(([clave, valor]) => respuesta.headers.set(clave, valor))
      },
    },
  })

  // No poner código entre la creación del cliente y getClaims(): es la llamada que
  // verifica la firma del token y lo refresca si venció.
  const { data } = await supabase.auth.getClaims()
  let conSesion = Boolean(data?.claims)
  const ruta = request.nextUrl.pathname

  // Abrir la web o la pantalla de ingreso empieza siempre sin sesión. No aplica a las
  // precargas que hace Next.js de los enlaces, que no son una visita real.
  if (conSesion && request.method === "GET" && RUTAS_QUE_CIERRAN_SESION.includes(ruta) && !esPrecarga(request)) {
    await supabase.auth.signOut({ scope: "local" })
    conSesion = false
  }
  if (ruta === "/") return redirigir(new URL("/ingresar", request.url), respuesta)

  if (!conSesion && !esPublica(ruta)) {
    const destino = new URL("/ingresar", request.url)
    if (ruta !== "/") destino.searchParams.set("siguiente", ruta + request.nextUrl.search)
    return redirigir(destino, respuesta)
  }
  if (conSesion && RUTAS_SOLO_SIN_SESION.includes(ruta) && !RUTAS_QUE_CIERRAN_SESION.includes(ruta)) {
    return redirigir(new URL(INICIO, request.url), respuesta)
  }
  return respuesta
}

function esPrecarga(request: NextRequest) {
  const h = request.headers
  return h.get("next-router-prefetch") === "1" || h.get("purpose") === "prefetch" || (h.get("sec-purpose") ?? "").includes("prefetch")
}

/** Redirección que conserva las cookies de sesión recién refrescadas. */
function redirigir(destino: URL, respuesta: NextResponse) {
  const redireccion = NextResponse.redirect(destino)
  respuesta.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie))
  const cache = respuesta.headers.get("cache-control")
  if (cache) redireccion.headers.set("cache-control", cache)
  return redireccion
}
