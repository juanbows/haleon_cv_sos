// Coordinación entre la pantalla de carga y la página que queda debajo.
// Mientras la pantalla de carga se ve, la página está "inerte" (sin foco ni clics), para
// que el navegador no abra su lista de contraseñas guardadas encima de la animación.

export const CLAVE_CARGA = "plan-victoria-carga"
/** Evento que se emite en window cuando la pantalla de carga termina. */
export const EVENTO_CARGA_LISTA = "plan-victoria:carga-lista"
/** Contenedor de la página (app/layout.tsx) que se vuelve inerte durante la carga. */
export const ID_CONTENIDO = "contenido"

/** ¿Ya no hay pantalla de carga encima? */
export function cargaLista(): boolean {
  const html = document.documentElement
  return html.dataset.carga === "vista" || html.dataset.cargaLista === "1" || !document.getElementById("pantalla-carga")
}

/** Ejecuta `accion` en cuanto la pantalla de carga termine (o ya, si no hay). Devuelve cómo cancelar. */
export function alTerminarCarga(accion: () => void): () => void {
  if (cargaLista()) {
    const marco = requestAnimationFrame(accion)
    return () => cancelAnimationFrame(marco)
  }
  window.addEventListener(EVENTO_CARGA_LISTA, accion, { once: true })
  return () => window.removeEventListener(EVENTO_CARGA_LISTA, accion)
}
