# ml/.salidas/ — salidas de las pruebas

Se versionan desde el 2026-10-26 por pedido del usuario (el repositorio es privado). Todo se puede regenerar con los comandos indicados; versionarlo evita recalcular en otra máquina y deja el registro exacto de cada corrida.

| Carpeta o archivo | Qué es | Lo genera |
|---|---|---|
| `prueba_cpu/resultados.json` | Por foto: tiempos, rieles leídos, palabras de marca y variante, cajas del detector, líneas del OCR con sus cajas | `ml/prueba_cpu/correr.py` |
| `prueba_cpu/resumen.md` | Resumen de la prueba en CPU (MODELO §12) | ídem |
| `prueba_cpu/anotadas/` | Fotos con las cajas del detector (verde) y los rieles leídos (magenta); `_mosaico` = detección por mosaicos | ídem |
| `prueba_cpu/corrida.log` | Registro de la corrida | ídem |
| `experimentos/candidatos/<foto>.json` | Cajas candidatas (detector en modo combinado), textos leídos dentro de cada caja y etiqueta propuesta | `ml/experimentos/candidatos.py` |
| `experimentos/candidatos/<foto>_mapa.jpg` | Mapa numerado de cajas sobre la foto (lado mayor 2000 px; sus coordenadas usan `etiquetar.py` y `zonas.py`) | ídem |
| `experimentos/candidatos/<foto>_hNN.jpg` | Hojas de recortes a resolución original para etiquetar | ídem |
| `experimentos/e1/embeddings_*.npz` | Embeddings SigLIP2 y DINOv2 de cada caja etiquetada (clave `foto:n`) | `ml/experimentos/e1_identidad.py` |
| `experimentos/e1/resultados.json` | Métricas de E1 y E2 (PRUEBAS_MODELO §2) | ídem |
| `experimentos/e1/errores_siglip2.jpg` | Los 16 errores de producto de SigLIP2 | análisis de E1 |
| `experimentos/e6/` | E6a: `resultados.json`, `decisiones.json` (decisión por caja), embeddings extra, `nh_aceptadas.jpg` | `ml/experimentos/e6_conteo.py` |
| `experimentos/e6b/` | E6b: `resultados.json` y `zonas_auto_<foto>.jpg` (magenta = zona de verdad, celeste = automática) | `ml/experimentos/e6b_zona.py` |
| `experimentos/e7/resultados.json` | E7: caras válidas, estructura por caja, línea base de cajas visibles y la variante exploratoria con base inclinada (PRUEBAS_MODELO §9) | `ml/experimentos/e7_caras.py` |
| `experimentos/fichas/<foto>.jpg`, `fichas/resumen.md` | Ficha por foto: la cadena sin entrenar con la zona confirmada, en colores, y la tabla por grupo con la verdad del banco y los mínimos (PRUEBAS_MODELO §8.10) | `ml/experimentos/ficha.py` |
| `experimentos/zonas_<foto>.jpg` | Control visual de las zonas marcadas a mano | `zonas.py --control FOTO` |
| `experimentos/*.log` | Registros de las corridas | — |
| `experimentos/e8_humo/<foto>/` | Prueba de humo de la revisión con Claude Code: recortes enviados, instrucciones, esquema, índice, respuesta completa (`respuesta.json`) y comparación con el banco | `ml/experimentos/revision_claude.py` |
| `captura/calibracion.csv` | Nitidez direccional y luz de cada original de octubre y de sus versiones desenfocadas y movidas (CAPTURA_GUIADA §4) | `ml/captura/calibrar_calidad.py` |
| `revision/<lote>/ocr.json` | Rieles leídos por OCR en cada foto del lote | `ml/revision/rieles_lote.py` |
| `revision/<lote>/propuestas/` | Cadena sin entrenar por foto: cajas, estado, producto propuesto, embeddings (`<foto>_emb.npy`) y galería usada | `ml/revision/cadena_lote.py` |
| `revision/<lote>/propuestas-banco/`, `propuestas-curada/` | Corridas de comparación de la tanda 2 con las mismas cajas: solo galería del banco y galería ampliada y curada (PRUEBAS_MODELO §11.5) | `cadena_lote.py --reusar-cajas --destino …` |
| `revision/<lote>/fichas/` | Ficha de una foto de la campaña (`<código>_ficha.jpg`) y sus errores frente a las etiquetas (`<código>_errores.jpg`); con `_claude`, tras la revisión de Claude Code | `ml/revision/ficha_lote.py` |
| `revision/<lote>/claude/<código>/` | Revisión con Claude Code en consola: recortes y región enviados, instrucciones, esquema, índice, respuesta completa y `correcciones.json` | `ml/revision/revision_claude_lote.py` |
| `revision/<lote>/claude/resumen-<tanda>.md`, `.json`, `corrida-<tanda>.log` | Medida de la revisión de Claude en la tanda y registro de la corrida | `ml/revision/medir_claude.py` |
| `revision/<lote>/claude-v2/` | Copia de las revisiones de Claude Code antes de la versión 3 (tanda 2: F20 y F31 en la versión 1, las comprimidas en la 2), con su resumen y sus hojas de validación | copia a mano (2026-11-19) |
| `revision/<lote>/claude/validacion-<tanda>/` | Hojas numeradas con la muestra de cambios de Claude para la validación humana, e `items.json` | `ml/revision/validacion_claude.py` |
| `revision/<lote>/presentacion/` | Láminas de 16:9 (3840 × 2160) de un caso para presentar; F11, el mejor caso del lote 01 (2026-11-23) | `ml/revision/presentacion.py` |
| `revision/<lote>/tanda-N/` | Hojas de revisión para el chat (identidad, cercanas, muestra de rechazos, mapas numerados) y las notas de la revisión | `ml/revision/paquetes.py` |
| `revision/<lote>/lupa/` | Vistas a resolución completa de las dudas | `ml/revision/lupa.py` |
