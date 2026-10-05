// Captura de pantalla de una ruta de la app, con pasos opcionales, y reporte de errores de consola.
// Requiere la app corriendo (npm run dev) y Chromium de Playwright (npx playwright install chromium).
//
// Uso: npm run captura -- URL [salida.png] [ancho] [alto] [espera_ms] [pasos] [pagina_completa]
//   pasos, separados por "|":
//     click:Texto       clic en el primer elemento con ese texto exacto
//     role:Nombre       clic en el botón con ese nombre accesible
//     key:a             tecla
//     wait:500          espera en ms
//     hover:selector    pasar el cursor sobre un selector CSS
//     file:sel,a.jpg    adjuntar archivos a un input
//   pagina_completa: 1 para capturar toda la página
//
// Ejemplo: npm run captura -- http://localhost:3000/alertas .pruebas/alertas.png 1440 1024 1500 "key:a|wait:400"
import { mkdir } from "node:fs/promises"
import { dirname } from "node:path"
import { chromium } from "playwright"

const [, , url, salida = ".pruebas/captura.png", w = "1440", h = "1024", espera = "1500", pasos = "", completa = "0"] =
  process.argv
if (!url) {
  console.error("Falta la URL. Ver el encabezado de scripts/captura.mjs")
  process.exit(1)
}
await mkdir(dirname(salida), { recursive: true })

const navegador = await chromium.launch()
const pagina = await navegador.newPage({ viewport: { width: +w, height: +h } })
const errores = []
pagina.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("404")) errores.push(m.text().slice(0, 300))
})
pagina.on("pageerror", (e) => errores.push("PAGEERROR " + e.message.slice(0, 300)))

await pagina.goto(url, { waitUntil: "networkidle" })
await pagina.waitForTimeout(+espera)
for (const paso of pasos.split("|").filter(Boolean)) {
  const [tipo, ...resto] = paso.split(":")
  const valor = resto.join(":")
  if (tipo === "click") await pagina.getByText(valor, { exact: true }).first().click()
  if (tipo === "role") await pagina.getByRole("button", { name: valor }).first().click()
  if (tipo === "key") await pagina.keyboard.press(valor)
  if (tipo === "wait") await pagina.waitForTimeout(+valor)
  if (tipo === "hover") await pagina.locator(valor).first().hover()
  if (tipo === "file") {
    const [selector, ...archivos] = valor.split(",")
    await pagina.setInputFiles(selector, archivos)
  }
}
await pagina.waitForTimeout(700)
await pagina.screenshot({ path: salida, fullPage: completa === "1" })
console.log(errores.length ? "ERRORES:\n" + errores.join("\n") : `sin errores · ${salida}`)
await navegador.close()
