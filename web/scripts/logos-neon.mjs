// Genera las versiones "neón" de los logos para la pantalla de carga, a partir de las
// versiones para fondo oscuro de public/brand/: las formas pasan a contorno, como un
// letrero de neón. El brillo se agrega en la interfaz con CSS (drop-shadow).
//   haleon-neon.png    letras en contorno blanco, barra de la E en contorno verde
//   eficacia-neon.png  óvalo en contorno azul, texto "eficacia" sólido blanco
// Uso: npm run logos:neon
import sharp from "sharp"

const ESCALA = 3 // se trabaja ampliado para que el contorno salga suave
const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b)

async function neon(entrada, salida, { grosor, esContorno, colorContorno }) {
  const base = await sharp(entrada).metadata()
  const { data, info } = await sharp(entrada)
    .resize({ width: base.width * ESCALA, kernel: "lanczos3" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const dentro = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 110
  const fuera = Buffer.alloc(data.length)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
      if (a <= 110) continue
      if (!esContorno(r, g, b)) {
        // Se conserva tal cual (texto sólido)
        fuera[i] = r; fuera[i + 1] = g; fuera[i + 2] = b; fuera[i + 3] = a
        continue
      }
      // Borde: algún píxel a menos de `grosor` está fuera de la forma
      let borde = false
      for (let dy = -grosor; dy <= grosor && !borde; dy++) {
        for (let dx = -grosor; dx <= grosor && !borde; dx++) {
          if (dx * dx + dy * dy > grosor * grosor) continue
          const xx = x + dx, yy = y + dy
          if (!dentro(xx, yy)) borde = true
          else {
            const j = (yy * w + xx) * 4
            if (!esContorno(data[j], data[j + 1], data[j + 2])) borde = true
          }
        }
      }
      if (!borde) continue
      const [cr, cg, cb] = colorContorno(r, g, b)
      fuera[i] = cr; fuera[i + 1] = cg; fuera[i + 2] = cb; fuera[i + 3] = 255
    }
  }

  await sharp(fuera, { raw: { width: w, height: h, channels: 4 } }).png().toFile(salida)
  const m = await sharp(salida).metadata()
  console.log(salida, m.width, "×", m.height, (m.width / m.height).toFixed(2))
}

const B = "public/brand/"

// Haleon: todo pasa a contorno; el verde de la E sigue verde y lo demás, blanco.
// Grosor en píxeles de la imagen ampliada: ≈2 px en pantalla con el logo a 26 px de alto.
await neon(B + "haleon-negativo.png", B + "haleon-neon.png", {
  grosor: 11,
  esContorno: () => true,
  colorContorno: (r, g, b) => (sat(r, g, b) > 60 ? [48, 234, 3] : [255, 255, 255]),
})

// Eficacia: solo el óvalo (azul, saturado) pasa a contorno; el texto blanco se queda sólido.
await neon(B + "eficacia-negativo.png", B + "eficacia-neon.png", {
  grosor: 13,
  esContorno: (r, g, b) => sat(r, g, b) > 40,
  colorContorno: () => [79, 156, 245],
})
