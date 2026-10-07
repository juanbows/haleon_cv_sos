// Comprueba que web/.env.local apunta a un proyecto de Supabase alcanzable y con una clave válida.
// Uso: npm run supabase:probar
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
const falla = (mensaje) => {
  console.error(`✗ ${mensaje}`)
  process.exit(1)
}

if (!url || !clave) falla("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en web/.env.local (ver .env.example)")

let host
try {
  host = new URL(url).host
} catch {
  falla(`La URL no es válida: ${url}`)
}
if (!url.startsWith("https://")) falla("La URL debe empezar por https://")

const secreta =
  clave.startsWith("sb_secret_") ||
  (() => {
    try {
      return JSON.parse(Buffer.from(clave.split(".")[1], "base64url").toString()).role === "service_role"
    } catch {
      return false
    }
  })()
if (secreta) falla("La clave es SECRETA. En NEXT_PUBLIC_ solo va la clave publicable (sb_publishable_…)")
if (!clave.startsWith("sb_publishable_")) console.warn("! La clave no empieza por sb_publishable_: parece una clave anon antigua. Funciona, pero conviene migrar")

const referencia = host.endsWith(".supabase.co") ? host.split(".")[0] : "(dominio propio)"
console.log(`Proyecto: ${referencia} · ${url}`)

let respuesta
try {
  respuesta = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: clave } })
} catch (e) {
  falla(`No se pudo contactar el proyecto (${e.cause?.code ?? e.message}): revisa la URL o la conexión a internet`)
}
if (respuesta.status === 401 || respuesta.status === 403) falla(`La clave no es válida para este proyecto (HTTP ${respuesta.status})`)
if (!respuesta.ok) falla(`Respuesta inesperada de Auth: HTTP ${respuesta.status}`)

const ajustes = await respuesta.json()
const proveedores = Object.entries(ajustes.external ?? {})
  .filter(([, activo]) => activo)
  .map(([nombre]) => nombre)
console.log("✓ Conexión correcta con Supabase Auth")
console.log(`  Registro abierto:        ${ajustes.disable_signup ? "no" : "sí"}`)
console.log(`  Confirmación de correo:  ${ajustes.mailer_autoconfirm ? "desactivada" : "activa"}`)
console.log(`  Proveedores activos:     ${proveedores.join(", ") || "ninguno"}`)
