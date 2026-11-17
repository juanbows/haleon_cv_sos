"""Calibración de los chequeos de calidad de la captura guiada (docs/CAPTURA_GUIADA.md §4).

Mide en las fotos de `mock de fotos/` (originales del teléfono de campo) las mismas métricas que calcula el
navegador en vivo (web/src/lib/captura/calidad.ts), y las compara con versiones desenfocadas o movidas a
propósito, para fijar umbrales con datos y no a ojo:

- nitidez direccional: en cada bloque, la menor de las varianzas de la segunda derivada horizontal y vertical
  de la luminancia, con la imagen llevada a 1080 px de lado corto (lo que entrega el video del teléfono) y
  medida en 3 × 3 bloques de 256 px del centro; se usa la mediana de los bloques, para que una pared lisa o una
  franja vacía no la hundan. La varianza del laplaciano, la medida clásica, también se guarda: detecta el
  desenfoque pero no el movimiento, porque una sacudida en una dirección deja nítidos los bordes de la otra;
- luz: luminancia media y porcentaje de píxeles quemados (≥ 250) y oscuros (≤ 15) en la imagen a 270 px.

Uso (desde la raíz):  ml/.venv/bin/python ml/captura/calibrar_calidad.py
Salida: ml/.salidas/captura/calibracion.csv y resumen en pantalla.
"""
import csv
from pathlib import Path

import cv2
import numpy as np
import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()
RAIZ = Path(__file__).resolve().parents[2]
FOTOS = RAIZ / "mock de fotos"
SALIDA = RAIZ / "ml" / ".salidas" / "captura"
LADO_CORTO = 1080
BLOQUE = 256
DEGRADADAS = ("Screenshot_", "43f9d41a")  # captura de pantalla y app de sello (MODELO §2.1)
MOVIDA_CONOCIDA = "20261006_082435"  # PRUEBAS_MODELO §4


def luma(rgb: np.ndarray) -> np.ndarray:
    """Luminancia Rec. 601, igual que en el navegador."""
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def a_lado_corto(im: Image.Image, lado: int) -> Image.Image:
    w, h = im.size
    f = lado / min(w, h)
    return im.resize((round(w * f), round(h * f)), Image.Resampling.LANCZOS)


def bloques(y: np.ndarray):
    """Los 3 × 3 bloques centrales de 256 px."""
    h, w = y.shape
    paso_x, paso_y = (w - BLOQUE) / 4, (h - BLOQUE) / 4
    for i in (1, 2, 3):
        for j in (1, 2, 3):
            x0, y0 = int(paso_x * i), int(paso_y * j)
            yield y[y0:y0 + BLOQUE, x0:x0 + BLOQUE]


def laplaciano(y: np.ndarray) -> float:
    """Medida clásica: mediana de la varianza del laplaciano de 4 vecinos."""
    return float(np.median([
        (b[:-2, 1:-1] + b[2:, 1:-1] + b[1:-1, :-2] + b[1:-1, 2:] - 4 * b[1:-1, 1:-1]).var() for b in bloques(y)]))


def nitidez(y: np.ndarray) -> float:
    """Mediana, por bloque, de la menor varianza entre la segunda derivada horizontal y la vertical."""
    vals = []
    for b in bloques(y):
        dxx = b[1:-1, :-2] + b[1:-1, 2:] - 2 * b[1:-1, 1:-1]
        dyy = b[:-2, 1:-1] + b[2:, 1:-1] - 2 * b[1:-1, 1:-1]
        vals.append(min(float(dxx.var()), float(dyy.var())))
    return float(np.median(vals))


def luz(rgb_pequena: np.ndarray) -> tuple[float, float, float]:
    y = luma(rgb_pequena.astype(np.float32))
    return float(y.mean()), float((y >= 250).mean() * 100), float((y <= 15).mean() * 100)


def movida(rgb: np.ndarray, largo: int, direccion: str = "horizontal") -> np.ndarray:
    k = np.zeros((largo, largo), np.float32)
    if direccion == "horizontal":
        k[largo // 2, :] = 1
    elif direccion == "vertical":
        k[:, largo // 2] = 1
    else:
        np.fill_diagonal(k, 1)
    return cv2.filter2D(rgb, -1, k / k.sum())


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    filas = []
    for ruta in sorted(FOTOS.rglob("*")):
        if ruta.suffix.lower() not in (".jpeg", ".jpg", ".heic") or "Zone.Identifier" in ruta.name:
            continue
        im = ImageOps.exif_transpose(Image.open(ruta)).convert("RGB")
        base = np.asarray(a_lado_corto(im, LADO_CORTO), np.float32)
        variantes = {
            "original": base,
            "gauss_1": cv2.GaussianBlur(base, (0, 0), 1.0),
            "gauss_2": cv2.GaussianBlur(base, (0, 0), 2.0),
            "gauss_3": cv2.GaussianBlur(base, (0, 0), 3.0),
            "movida_5": movida(base, 5),
            "movida_9": movida(base, 9),
            "movida_15": movida(base, 15),
            "movida_v9": movida(base, 9, "vertical"),
            "movida_d9": movida(base, 9, "diagonal"),
        }
        m, quemados, oscuros = luz(np.asarray(a_lado_corto(im, 270)))
        degradada = ruta.name.startswith(DEGRADADAS)
        for nombre, rgb in variantes.items():
            filas.append({
                "foto": ruta.name, "carpeta": ruta.parent.name, "variante": nombre, "degradada": degradada,
                "movida_conocida": MOVIDA_CONOCIDA in ruta.name, "nitidez": round(nitidez(luma(rgb)), 1),
                "laplaciano": round(laplaciano(luma(rgb)), 1),
                "luz_media": round(m, 1), "quemados_pct": round(quemados, 2), "oscuros_pct": round(oscuros, 2),
            })
    with open(SALIDA / "calibracion.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(filas[0]))
        w.writeheader()
        w.writerows(filas)

    validas = [r for r in filas if not r["degradada"]]
    print(f"{len({r['foto'] for r in validas})} originales (sin las 2 degradadas)\n")
    variantes = ("original", "gauss_1", "gauss_2", "gauss_3", "movida_5", "movida_9", "movida_15", "movida_v9", "movida_d9")
    for medida in ("laplaciano", "nitidez"):
        print(f"{medida:<10} {'mín':>7} {'p10':>7} {'mediana':>8} {'p90':>8} {'máx':>8}")
        for v in variantes:
            x = np.array([r[medida] for r in validas if r["variante"] == v])
            print(f"  {v:<10} {x.min():7.1f} {np.percentile(x, 10):7.1f} {np.median(x):8.1f} {np.percentile(x, 90):8.1f} {x.max():8.1f}")
        print()
    orig = sorted((r for r in validas if r["variante"] == "original"), key=lambda r: r["nitidez"])
    print("\nOriginales con menor nitidez:")
    for r in orig[:6]:
        print(f"  {r['foto']:<34} {r['nitidez']:8.1f}{'  ← movida conocida' if r['movida_conocida'] else ''}")
    for umbral in (10, 20, 40, 60, 100, 150, 200):
        def pasa(v): return np.mean([r["nitidez"] >= umbral for r in validas if r["variante"] == v]) * 100
        print(f"nitidez ≥ {umbral:>3}: originales {pasa('original'):5.1f} % · gauss_1 {pasa('gauss_1'):5.1f} % · "
              f"gauss_2 {pasa('gauss_2'):5.1f} % · movida_5 {pasa('movida_5'):5.1f} % · movida_9 {pasa('movida_9'):5.1f} % · "
              f"v9 {pasa('movida_v9'):5.1f} % · d9 {pasa('movida_d9'):5.1f} %")
    lm = np.array([r["luz_media"] for r in orig]); q = np.array([r["quemados_pct"] for r in orig])
    o = np.array([r["oscuros_pct"] for r in orig])
    print(f"\nLuz media: mín {lm.min():.0f} · p10 {np.percentile(lm, 10):.0f} · mediana {np.median(lm):.0f} · p90 {np.percentile(lm, 90):.0f} · máx {lm.max():.0f}")
    print(f"Quemados %: mediana {np.median(q):.2f} · p90 {np.percentile(q, 90):.2f} · máx {q.max():.2f}")
    print(f"Oscuros %: mediana {np.median(o):.2f} · p90 {np.percentile(o, 90):.2f} · máx {o.max():.2f}")


if __name__ == "__main__":
    main()
