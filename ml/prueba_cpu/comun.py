"""Rutas y lectura de fotos compartidas por la prueba en CPU."""
from pathlib import Path

import numpy as np
import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()

RAIZ = Path(__file__).resolve().parents[2]
FOTOS = RAIZ / "mock de fotos"
SALIDAS = RAIZ / "ml" / ".salidas" / "prueba_cpu"
MODELOS = RAIZ / "datos" / "modelos"
EXTENSIONES = {".jpg", ".jpeg", ".heic", ".png"}


def listar_fotos(carpeta: Path = FOTOS) -> list[Path]:
    return sorted(p for p in carpeta.rglob("*") if p.suffix.lower() in EXTENSIONES)


def nombre(foto: Path) -> str:
    """Identificador corto: el nombre del archivo sin extensiones (la hora de la toma)."""
    return foto.name.split(".")[0]


def grupo(foto: Path) -> str:
    """'programa' o 'fuera-del-programa', según la carpeta."""
    return foto.parent.name


def abrir(foto: Path) -> tuple[np.ndarray, dict]:
    """Abre JPEG o HEIC, aplica la orientación del EXIF y devuelve la imagen RGB y sus metadatos."""
    imagen = Image.open(foto)
    exif = imagen.getexif()
    orientacion = exif.get(274)
    imagen = ImageOps.exif_transpose(imagen).convert("RGB")
    return np.asarray(imagen), {
        "orientacion_exif": orientacion,
        "ancho": imagen.width,
        "alto": imagen.height,
        "con_exif": bool(exif),
    }


def reducir(rgb: np.ndarray, lado_mayor: int) -> np.ndarray:
    """Reduce la imagen como lo hacía el formulario de agosto (~765 px de lado mayor)."""
    alto, ancho = rgb.shape[:2]
    escala = lado_mayor / max(alto, ancho)
    if escala >= 1:
        return rgb
    nuevo = Image.fromarray(rgb).resize((round(ancho * escala), round(alto * escala)), Image.LANCZOS)
    return np.asarray(nuevo)
