# ml/ — modelo de visión

Código de visión del proyecto. Hoy solo contiene la **prueba de factibilidad en CPU** (`prueba_cpu/`): modelos preentrenados sobre las fotos de ejemplo, **sin entrenar nada**. El plan del modelo está en [docs/MODELO.md](../docs/MODELO.md), y el resultado de esta prueba en su §12.

## Dos equipos

| Equipo | Para qué | Entorno |
|---|---|---|
| Este (CPU) | Analizar fotos e inferir | `ml/.venv` con `requirements-cpu.txt` |
| El de entrenamiento (GPU) | Entrenar y ajustar | Mismo repositorio; dependencias con PyTorch para CUDA |

El código viaja por git. **Las fotos, las etiquetas, los pesos y las salidas no**: viven en `datos/` (fotos, etiquetas y `datos/modelos/`) y en `ml/.salidas/`, que están en `.gitignore`. Se copian a mano entre equipos (ver docs/MODELO.md §6.1).

## Prueba en CPU

```bash
python3 -m venv ml/.venv
ml/.venv/bin/pip install -r ml/requirements-cpu.txt
ml/descargar_pesos.sh                                  # detector SKU-110K a datos/modelos/, con sha256
ml/.venv/bin/python ml/prueba_cpu/correr.py            # unos 13 min para 36 fotos
```

- Lee las fotos de `mock de fotos/` (`programa/` y `fuera-del-programa/`). Esa carpeta no se versiona.
- Escribe en `ml/.salidas/prueba_cpu/` lo siguiente: `resultados.json`, `resumen.md` y `anotadas/` (las cajas en verde y los rieles leídos en magenta).
- **Nada de `ml/.salidas/` se copia al repositorio**: contiene fotos reales.

| Archivo | Qué hace |
|---|---|
| `comun.py` | Rutas; abre JPEG y HEIC con la orientación del EXIF |
| `lector.py` | OCR con RapidOCR (modelos PP-OCR en ONNX, incluidos en el paquete) |
| `detector.py` | Detector de una clase YOLO11s entrenado con SKU-110K, en ONNX; imagen completa o por mosaicos |
| `catalogo.py` | Frases de riel, palabras de marca y variante, y la referencia de rieles por foto anotada a ojo |
| `correr.py` | Corre todo, mide tiempos y escribe el resumen |

## Análisis con la API de Claude (inactivo)

**No se usa por ahora: cobra por foto.** La lista de productos se analiza en el chat (docs/CATALOGO_PRODUCTOS.md §10). Queda listo por si se decide usarlo, por ejemplo para preanotar (docs/MODELO.md §13).

```bash
# 1. Crear ml/.env con una línea: ANTHROPIC_API_KEY=...   (está en .gitignore; nunca la pegues en el chat)
ml/.venv/bin/python ml/analisis_claude/analizar.py --limite 1   # piloto: 1 foto, ≈ US$ 0,2
ml/.venv/bin/python ml/analisis_claude/analizar.py              # el resto; salta las ya analizadas
ml/.venv/bin/python ml/analisis_claude/resumir.py               # ml/.salidas/analisis_claude/evidencia.md
```

## Licencias (revisar antes de producción)

- **Detector:** los pesos se publicaron con licencia "other" y se entrenaron con SKU-110K, un conjunto de uso académico. YOLO11 (Ultralytics) es AGPL-3.0. Sirven para probar; para producción hay que entrenar el detector propio o revisar las licencias.
- **OCR:** RapidOCR y los modelos PP-OCR son Apache-2.0.
