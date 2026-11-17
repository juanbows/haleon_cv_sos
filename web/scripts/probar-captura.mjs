// Prueba de la captura guiada sin teléfono (docs/CAPTURA_GUIADA.md §8): Chromium usa como cámara un video
// hecho con una foto real de góndola, y se simulan los sensores del teléfono con eventos devicemotion.
// Requiere la app corriendo (npm run dev) y los videos de .pruebas/captura/ (ml/captura/videos_prueba.py).
//
// Uso: npm run probar:captura [-- http://localhost:3000]
// Cubre /captura (modo entrenamiento) y la foto en el punto dentro de Nueva medición (modo medición).
// Salida: capturas en .pruebas/captura/ y un resumen de lo que mostró la pantalla en cada paso.
import { resolve } from "node:path"
import { chromium } from "playwright"

const base = process.argv[2] ?? "http://localhost:3000"
const dir = resolve(".pruebas/captura")
const FOTO_TELEFONO = resolve("../mock de fotos/programa/20261005_113054.jpg.jpeg")
const PATRON = /^pv_[a-z0-9][a-z0-9-]*_(diamante|oro|plata|bronce)_(costa|resto)_(sin-cubo|cubo-advitabs|cubo-gripa-max)_(gondola|multimarca)_(otc|cuidado-oral|today|contexto)_\d{8}-\d{4}_[1-9]\d{0,2}\.(jpg|jpeg|png|heic|heif)$/

const G = 9.81
/** Gravedad del teléfono parado, girado `nivel` grados e inclinado `vertical` grados (convención de Android). */
function gravedad(nivel, vertical) {
  const n = (nivel * Math.PI) / 180
  const v = (vertical * Math.PI) / 180
  return { x: -G * Math.cos(v) * Math.sin(n), y: G * Math.cos(v) * Math.cos(n), z: G * Math.sin(v) }
}

async function sensores(pagina, nivel, vertical, giro = 0) {
  await pagina.evaluate(
    async ({ g, giro }) => {
      for (let i = 0; i < 40; i++) {
        window.dispatchEvent(
          new DeviceMotionEvent("devicemotion", { accelerationIncludingGravity: g, rotationRate: { alpha: giro, beta: 0, gamma: 0 }, interval: 16 })
        )
        await new Promise((ok) => setTimeout(ok, 16))
      }
    },
    { g: gravedad(nivel, vertical), giro }
  )
  await pagina.waitForTimeout(400)
}

const chips = (p) => p.locator('[aria-live="polite"] > span').allInnerTexts()
const indicacion = (p) => p.locator(".top-\\[124px\\] span").innerText()

async function abrir(video) {
  const navegador = await chromium.launch({
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${resolve(dir, video)}`],
  })
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ["camera"] })
  const pagina = await contexto.newPage()
  const errores = []
  pagina.on("pageerror", (e) => errores.push(e.message))
  pagina.on("console", (m) => m.type() === "error" && errores.push(m.text().slice(0, 200)))
  await pagina.goto(`${base}/captura`, { waitUntil: "networkidle" })
  await pagina.waitForTimeout(4500)
  for (const t of ["Siguiente", "Siguiente", "Abrir cámara"]) {
    await pagina.getByRole("button", { name: t }).click()
    await pagina.waitForTimeout(500)
  }
  await pagina.waitForTimeout(2500)
  return { navegador, pagina, errores }
}

const linea = (titulo, valor) => console.log(`${titulo.padEnd(26)} ${Array.isArray(valor) ? valor.join(" · ") : valor}`)

// 1. Cámara nítida: derecho, torcido, inclinado y moviéndose.
{
  const { navegador, pagina, errores } = await abrir("camara-nitida.mjpeg")
  linea("video", await pagina.evaluate(() => { const v = document.querySelector("video"); return `${v.videoWidth} × ${v.videoHeight}` }))
  await sensores(pagina, 0.5, 2)
  linea("derecho · chips", await chips(pagina))
  linea("derecho · indicación", await indicacion(pagina))
  await pagina.screenshot({ path: `${dir}/1-derecho.png` })
  await sensores(pagina, 8, 2)
  linea("torcido 8° · indicación", await indicacion(pagina))
  await pagina.screenshot({ path: `${dir}/2-torcido.png` })
  await sensores(pagina, 0.5, 20)
  linea("inclinado 20° · indicación", await indicacion(pagina))
  await sensores(pagina, 0.5, 2, 45)
  linea("moviéndose · indicación", await indicacion(pagina))
  await sensores(pagina, 0.5, 2, 0)

  await pagina.getByRole("button", { name: "Tomar foto", exact: true }).click()
  await pagina.getByText("Revisión de la foto", { exact: false }).waitFor({ timeout: 15000 })
  await pagina.waitForTimeout(700)
  linea("foto en vivo · revisión", await pagina.locator("ul li").allInnerTexts())
  await pagina.screenshot({ path: `${dir}/3-revision.png` })
  await pagina.getByRole("button", { name: /Usar/ }).click()
  await pagina.waitForTimeout(800)
  const nombre = (await pagina.getByText(/^pv_/).first().innerText()).trim()
  linea("nombre estándar", `${nombre} · ${PATRON.test(nombre) ? "válido" : "NO VÁLIDO"}`)
  await pagina.screenshot({ path: `${dir}/4-lista.png` })

  // 2. Foto con la cámara del teléfono: la original de 9,4 MP, con su EXIF.
  await pagina.getByRole("button", { name: "Otra foto" }).click()
  await pagina.waitForTimeout(500)
  await pagina.locator('input[type="file"]').setInputFiles(FOTO_TELEFONO)
  await pagina.getByText("Revisión de la foto", { exact: false }).waitFor({ timeout: 20000 })
  await pagina.waitForTimeout(700)
  linea("cámara del teléfono", await pagina.locator("ul li").allInnerTexts())
  await pagina.screenshot({ path: `${dir}/5-revision-telefono.png` })
  linea("errores de consola", errores.length ? errores : "ninguno")
  await navegador.close()
}

// 3. Cámara desenfocada.
{
  const { navegador, pagina, errores } = await abrir("camara-borrosa.mjpeg")
  await sensores(pagina, 0.5, 2)
  linea("borrosa · chips", await chips(pagina))
  linea("borrosa · indicación", await indicacion(pagina))
  await pagina.screenshot({ path: `${dir}/6-borrosa.png` })
  await pagina.getByRole("button", { name: "Tomar foto", exact: true }).click()
  await pagina.getByText("Revisión de la foto", { exact: false }).waitFor({ timeout: 15000 })
  await pagina.waitForTimeout(700)
  linea("borrosa · revisión", await pagina.locator("ul li").allInnerTexts())
  await pagina.screenshot({ path: `${dir}/7-revision-borrosa.png` })
  linea("errores de consola", errores.length ? errores : "ninguno")
  await navegador.close()
}

// 4. Nueva medición: ficha obligatoria, foto cargada con su sección y foto tomada en el punto.
{
  const navegador = await chromium.launch({
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${resolve(dir, "camara-nitida.mjpeg")}`],
  })
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ["camera"] })
  const pagina = await contexto.newPage()
  const errores = []
  pagina.on("pageerror", (e) => errores.push(e.message))
  pagina.on("console", (m) => m.type() === "error" && errores.push(m.text().slice(0, 200)))
  await pagina.goto(`${base}/mediciones/nueva`, { waitUntil: "networkidle" })
  await pagina.waitForTimeout(4500)
  const boton = () => pagina.locator("button.bg-ink-950.h-11").innerText()
  linea("medición · sin ficha", await boton())
  linea("medición · cámara bloqueada", (await pagina.getByRole("button", { name: "Tomar foto en el punto" }).isDisabled()) ? "sí" : "no")
  await pagina.screenshot({ path: `${dir}/10-medicion-inicio.png`, fullPage: true })

  await pagina.getByRole("button", { name: "Confirmar ficha" }).click()
  await pagina.locator('input[type="file"][multiple]').setInputFiles(FOTO_TELEFONO)
  await pagina.locator("li select").first().waitFor({ timeout: 20000 })
  linea("medición · foto sin sección", await boton())
  await pagina.locator("li select").first().selectOption("otc")
  await pagina.waitForTimeout(300)

  await pagina.getByRole("button", { name: "Tomar foto en el punto" }).click()
  await pagina.waitForTimeout(2500)
  await sensores(pagina, 0.5, 2)
  linea("medición · sección propuesta", await pagina.locator('[aria-label="Sección que vas a fotografiar"] [aria-pressed="true"]').innerText())
  await pagina.screenshot({ path: `${dir}/11-medicion-camara.png` })
  await pagina.getByRole("button", { name: "Tomar foto", exact: true }).click()
  await pagina.getByText("Revisión de la foto", { exact: false }).waitFor({ timeout: 15000 })
  await pagina.getByRole("button", { name: /Usar/ }).click()
  await pagina.waitForTimeout(700)
  await pagina.screenshot({ path: `${dir}/12-medicion-agregada.png` })
  await pagina.getByRole("button", { name: "Volver a la medición" }).click()
  await pagina.waitForTimeout(800)

  linea("medición · secciones", await pagina.locator("section > div").first().locator("span.rounded-full").allInnerTexts())
  const nombres = await pagina.locator('span[title="Nombre estándar"]').allInnerTexts()
  linea("medición · nombres", nombres.map((n) => `${n} ${PATRON.test(n) ? "✓" : "✗"}`))
  linea("medición · botón", await boton())
  await pagina.screenshot({ path: `${dir}/13-medicion-fotos.png`, fullPage: true })
  linea("errores de consola", errores.length ? errores : "ninguno")
  await navegador.close()
}
