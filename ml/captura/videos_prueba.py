"""Videos para probar la captura guiada sin teléfono (docs/CAPTURA_GUIADA.md §8).

Chromium puede usar un archivo MJPEG como cámara (--use-file-for-fake-video-capture). Este script toma una
foto real de góndola, la recorta a 9:16, la lleva a 1080 × 1920 (el video de un teléfono) y escribe dos
videos: uno nítido y uno desenfocado (gaussiano de σ = 3 px, que la calibración marca como falla).

Uso (desde la raíz):  ml/.venv/bin/python ml/captura/videos_prueba.py
Salida: web/.pruebas/captura/camara-nitida.mjpeg y camara-borrosa.mjpeg (los usa web/scripts/probar-captura.mjs).
"""
import io
from pathlib import Path

import cv2
import numpy as np
import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()
RAIZ = Path(__file__).resolve().parents[2]
FOTO = RAIZ / "mock de fotos" / "programa" / "20261005_113054.jpg.jpeg"
SALIDA = RAIZ / "web" / ".pruebas" / "captura"


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    im = ImageOps.exif_transpose(Image.open(FOTO)).convert("RGB")
    w, h = im.size
    if w / h > 9 / 16:
        nw = int(h * 9 / 16)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w * 16 / 9)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize((1080, 1920), Image.Resampling.LANCZOS)
    borrosa = Image.fromarray(cv2.GaussianBlur(np.asarray(im), (0, 0), 3.0))
    for nombre, cuadro in (("camara-nitida.mjpeg", im), ("camara-borrosa.mjpeg", borrosa)):
        b = io.BytesIO()
        cuadro.save(b, "JPEG", quality=92)
        # Dos cuadros iguales: el lector de Chromium repite el archivo en bucle.
        (SALIDA / nombre).write_bytes(b.getvalue() * 2)
        print(SALIDA / nombre)


if __name__ == "__main__":
    main()
