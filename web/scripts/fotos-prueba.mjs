// Genera dos fotos sintéticas para probar el validador de /mediciones/nueva:
//   gondola-12mp.jpg         4000×3000 con EXIF de cámara → pasa el protocolo
//   IMG-20260924-WA0012.jpg  1600×1200 sin EXIF → se detecta como reenviada por WhatsApp
// Uso: npm run fotos-prueba [carpeta]   (por defecto .pruebas/, ignorada por Git)
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"

const salida = process.argv[2] ?? ".pruebas"
await mkdir(salida, { recursive: true })

const colores = ["#0E7A3B", "#C8202F", "#E8761E", "#6A2C8E"]
function gondola(w, h) {
  let r = ""
  for (let fila = 0; fila < 4; fila++) {
    const y = h * 0.08 + fila * h * 0.22
    for (let i = 0; i < 18; i++) {
      const x = w * 0.03 + i * w * 0.0525
      r += `<rect x="${x}" y="${y}" width="${w * 0.048}" height="${h * 0.16}" fill="${colores[(i + fila) % 4]}"/>`
    }
    r += `<rect x="${w * 0.025}" y="${y + h * 0.165}" width="${w * 0.95}" height="${h * 0.012}" fill="#30EA03"/>`
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#F5F5F0"/>${r}</svg>`,
  )
}

await sharp(gondola(4000, 3000))
  .jpeg({ quality: 85 })
  .withExif({ IFD0: { Make: "Samsung", Model: "SM-A546E" }, IFD2: { DateTimeOriginal: "2026:09:24 10:12:00" } })
  .toFile(join(salida, "gondola-12mp.jpg"))
await sharp(gondola(1600, 1200)).jpeg({ quality: 60 }).toFile(join(salida, "IMG-20260924-WA0012.jpg"))
console.log(`Fotos de prueba en ${salida}/`)
