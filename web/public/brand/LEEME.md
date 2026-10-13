# Logos

La app los muestra automáticamente; si falta un archivo, deja un marcador con la proporción correcta.

| Archivo | Uso | Proporción |
|---|---|---|
| `haleon.png` | Fondos claros | 6,41 : 1 |
| `haleon-negativo.png` | Fondos oscuros | 6,35 : 1 |
| `eficacia.png` | Fondos claros | 4,05 : 1 |
| `eficacia-negativo.png` | Fondos oscuros | 4,05 : 1 |
| `haleon-neon.png` · `eficacia-neon.png` | Pantalla de carga: contorno tipo letrero de neón (el brillo lo pone el CSS) | 6,35 : 1 · 4,05 : 1 |

Se generaron el 2026-10-06 a partir de los originales en `logos/` (raíz del repositorio): se recortaron al contenido y el fondo se volvió transparente. `eficacia-negativo.png` sale de la versión clara con el texto en blanco, porque el original oscuro es un render con brillo y fondo degradado. Las versiones neón se generan desde las negativas con `npm run logos:neon` (`web/scripts/logos-neon.mjs`). Si llegan versiones vectoriales (SVG) oficiales, reemplazan a estas.

No recolorear, deformar ni animar los logos. **Excepción:** la pantalla de carga usa las versiones neón (contorno y encendido parpadeante) por pedido del usuario, siguiendo su mock. Las guías de marca de Haleon para socios no se han revisado: confirmarlo con Haleon antes de mostrar la app fuera del equipo.
