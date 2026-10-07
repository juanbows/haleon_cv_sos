// Reglas de contraseña (NIST SP 800-63B-4): longitud, sin exigir mayúsculas ni símbolos.

export const LONGITUD_MINIMA = 12
/** bcrypt, que usa Supabase, solo considera los primeros 72 bytes. */
export const LONGITUD_MAXIMA = 72

/** 0 a 4: cuántos "entrepaños" del medidor se llenan. */
export function nivel(contrasena: string): number {
  const n = [...contrasena].length
  if (n === 0) return 0
  if (n < LONGITUD_MINIMA) return 1
  if (n < 16) return 2
  if (n < 20) return 3
  return 4
}

export function problemaDeContrasena(contrasena: string): string | null {
  const bytes = new TextEncoder().encode(contrasena).length
  if ([...contrasena].length < LONGITUD_MINIMA) return `La contraseña debe tener al menos ${LONGITUD_MINIMA} caracteres`
  if (bytes > LONGITUD_MAXIMA) return `La contraseña es demasiado larga (máximo ${LONGITUD_MAXIMA} caracteres)`
  return null
}
