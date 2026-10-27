# ml/ — modelo de visión

Código de visión del proyecto. Todavía **no se entrena nada**. Contiene:
- la **prueba de factibilidad en CPU** (`prueba_cpu/`): modelos preentrenados sobre las fotos de ejemplo. Resultado en [docs/MODELO.md](../docs/MODELO.md) §12;
- la **herramienta de anotación** (`anotacion/`): preanotación y Label Studio, para producir las etiquetas con las que se entrenará. Detalle en MODELO §14.

El plan del modelo está en [docs/MODELO.md](../docs/MODELO.md).

**Python 3.12.** `rapidocr-onnxruntime` no instala en 3.13 o superior. Si el sistema trae otra versión, se crea el entorno con [uv](https://docs.astral.sh/uv/):

```bash
pip install uv          # o el instalador de uv
uv python install 3.12
uv venv --python 3.12 ml/.venv
uv pip install --python ml/.venv/bin/python -r ml/requirements-cpu.txt   # o requirements-gpu.txt
```

## Dos equipos

| Equipo | Para qué | Entorno |
|---|---|---|
| Este (CPU) | Analizar fotos e inferir | `ml/.venv` con `requirements-cpu.txt` |
| El de entrenamiento (GPU) | Entrenar y ajustar | `ml/.venv` con `requirements-gpu.txt` (RTX 4060, WSL2) |

Los dos archivos incluyen `requirements-base.txt` y solo difieren en la variante de PyTorch (CPU o CUDA).

Todo viaja por git (el repositorio es privado): código, fotos, etiquetas y pesos en `datos/`. Quedan fuera `ml/.venv/` y `ml/.salidas/`, porque se regeneran, y `ml/.label-studio/` (ver Anotación). Un archivo de más de 100 MB necesita Git LFS (ver docs/MODELO.md §6.1).

## Prueba en CPU

```bash
python3 -m venv ml/.venv
ml/.venv/bin/pip install -r ml/requirements-cpu.txt
ml/descargar_pesos.sh                                  # detector SKU-110K a datos/modelos/, con sha256
ml/.venv/bin/python ml/prueba_cpu/correr.py            # unos 13 min para 36 fotos
```

- Lee las fotos de `mock de fotos/` (`programa/` y `fuera-del-programa/`).
- Escribe en `ml/.salidas/prueba_cpu/` lo siguiente: `resultados.json`, `resumen.md` y `anotadas/` (las cajas en verde y los rieles leídos en magenta).
- `ml/.salidas/` no se versiona porque se regenera con este mismo comando.

| Archivo | Qué hace |
|---|---|
| `comun.py` | Rutas; abre JPEG y HEIC con la orientación del EXIF |
| `lector.py` | OCR con RapidOCR (modelos PP-OCR en ONNX, incluidos en el paquete) |
| `detector.py` | Detector de una clase YOLO11s entrenado con SKU-110K, en ONNX; imagen completa o por mosaicos |
| `catalogo.py` | Frases de riel, palabras de marca y variante, y la referencia de rieles por foto anotada a ojo |
| `correr.py` | Corre todo, mide tiempos y escribe el resumen |

## Anotación

Se corrige una propuesta de la máquina en lugar de dibujar desde cero. Necesita Docker para Label Studio.

```bash
ml/.venv/bin/python ml/anotacion/preanotar.py         # ~3,6 s por foto; imágenes orientadas y tareas en ml/.salidas/anotacion/
ml/.venv/bin/python ml/anotacion/propagar.py          # etiqueta por apariencia las cajas sin texto (~1 min en GPU)
ml/anotacion/label_studio.sh                          # Label Studio en http://localhost:8080 (clave en ml/.label-studio/credenciales)
ml/.venv/bin/python ml/anotacion/proyecto.py montar   # crea el proyecto e importa las fotos nuevas con su preanotación
#  … anotar en el navegador, siguiendo ml/anotacion/GUIA.md …
ml/.venv/bin/python ml/anotacion/proyecto.py exportar # guarda lo anotado en datos/etiquetas/ (versionado)
ml/anotacion/label_studio.sh detener
```

| Archivo | Qué hace |
|---|---|
| `etiquetas.py` | Esquema de etiquetas: 33 productos, cubos, conjunto abierto, grupos, estructura y atributos. Genera `config_label_studio.xml` (correrlo tras cambiar una etiqueta y subir `VERSION`) |
| `preanotar.py` | Detector con mosaicos adaptativos, OCR, producto propuesto cuando se leen marca y variante, rieles por su frase |
| `propagar.py` | DINOv2 congelado más color: las cajas con producto por OCR son la galería y las demás toman la etiqueta de sus vecinas si coinciden. Calibra el umbral dejando fuera una foto a la vez. Se repite con otro umbral (`--umbral`, `--peso-color`) sin volver a preanotar |
| `label_studio.sh` | Inicia o detiene Label Studio 1.23.0 en Docker, solo en localhost, con las imágenes de solo lectura |
| `proyecto.py` | `montar` (proyecto, carpeta de imágenes, tareas nuevas) y `exportar` (a `datos/etiquetas/`) |
| `GUIA.md` | Cómo se anota: qué es una cara, atributos, rieles, zonas, reglas de lectura |

- Lo que vale son los archivos de `datos/etiquetas/`: `anotaciones.json` (formato propio, en píxeles de la foto orientada, con el sha256 del original) y `label-studio.json` (la exportación completa, para reimportarla).
- `ml/.label-studio/` (base de Label Studio, clave y token) no se versiona. **Exporte antes de cambiar de equipo**: lo que no se exportó no viaja por git.
- Para fotos nuevas: copiarlas a su carpeta, correr `preanotar.py --carpeta …`, `propagar.py` y `proyecto.py montar`. Se importan las que faltan y se actualiza la propuesta de las que nadie ha empezado a anotar; una foto con anotación o borrador no se toca.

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
