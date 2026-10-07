// Comprueba si una contraseña aparece en filtraciones conocidas (Have I Been Pwned).
// Solo se envían los 5 primeros caracteres del hash SHA-1: la contraseña nunca sale del servidor.
import "server-only"
import { createHash } from "node:crypto"

export async function estaFiltrada(contrasena: string): Promise<boolean> {
  const hash = createHash("sha1").update(contrasena, "utf8").digest("hex").toUpperCase()
  const prefijo = hash.slice(0, 5)
  const resto = hash.slice(5)
  try {
    const respuesta = await fetch(`https://api.pwnedpasswords.com/range/${prefijo}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    })
    if (!respuesta.ok) return false
    const texto = await respuesta.text()
    return texto.split("\n").some((linea) => {
      const [sufijo, veces] = linea.trim().split(":")
      return sufijo === resto && Number(veces) > 0
    })
  } catch {
    // Si el servicio no responde, no se bloquea el registro.
    return false
  }
}
