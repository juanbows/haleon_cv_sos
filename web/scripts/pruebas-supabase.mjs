// Corre supabase/pruebas/estructura.sql contra el proyecto vinculado. Las pruebas viven
// dentro de una transacción que se deshace: no dejan datos.
// Uso: npm run supabase:pruebas
import { execFileSync } from "node:child_process"
import { join } from "node:path"

const raiz = join(process.cwd(), "..")
const salida = execFileSync(
  join(process.cwd(), "node_modules", ".bin", "supabase"),
  ["db", "query", "--linked", "--agent", "no", "--output-format", "json", "-f", join(raiz, "supabase", "pruebas", "estructura.sql")],
  { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
)

// La CLI devuelve la lista de filas; en modo agente la envuelve en { rows }.
const inicio = [salida.indexOf("["), salida.indexOf("{")].filter((i) => i >= 0).sort((a, b) => a - b)[0]
const datos = JSON.parse(salida.slice(inicio))
const rows = Array.isArray(datos) ? datos : datos.rows
for (const fila of rows) console.log(`${fila.ok ? "✓" : "✗"} ${fila.prueba}${fila.ok || !fila.detalle ? "" : ` (${fila.detalle})`}`)
const fallidas = rows.filter((f) => !f.ok).length
console.log(`\n${rows.length - fallidas} de ${rows.length} pruebas pasan`)
process.exit(fallidas ? 1 : 0)
