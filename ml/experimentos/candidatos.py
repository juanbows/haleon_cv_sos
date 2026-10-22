"""Genera las cajas candidatas de cada foto, con una etiqueta propuesta, y las hojas para revisarlas.

Por foto:
  1. Detecta cajas con el detector de SKU-110K (prueba en CPU) en modo combinado: la pasada completa
     más las cajas pequeñas que solo aparecen por mosaicos y no se cruzan con las de la pasada
     completa. Así no se pierden los productos lejanos ni se parten los grandes (MODELO §12.2).
  2. Lee el texto de la foto (OCR) y propone una etiqueta por caja con reglas_texto.py.
  3. Ordena las cajas por filas, de izquierda a derecha, como se lee una góndola.
  4. Escribe ml/.salidas/experimentos/candidatos/<foto>.json, un mapa numerado de la foto y hojas de
     recortes a resolución original para etiquetar a mano.

Uso (desde la raíz):
    ml/.venv/bin/python ml/experimentos/candidatos.py [--grupo programa] [--foto NOMBRE]
"""
import argparse

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from banco import ETIQUETAS, SALIDAS, escribir_json, leer_json
from comun import abrir, listar_fotos, nombre
from detector import Detector
from lector import Lector
from reglas_texto import proponer

MOSAICO = 1600
CELDA, COLUMNAS, FILAS = 300, 6, 5
FUENTE = ImageFont.load_default(size=22)
FUENTE_MAPA = ImageFont.load_default(size=26)


def iou(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """IoU de cada caja de `a` contra cada caja de `b` (filas x1, y1, x2, y2)."""
    x1 = np.maximum(a[:, None, 0], b[None, :, 0])
    y1 = np.maximum(a[:, None, 1], b[None, :, 1])
    x2 = np.minimum(a[:, None, 2], b[None, :, 2])
    y2 = np.minimum(a[:, None, 3], b[None, :, 3])
    inter = np.clip(x2 - x1, 0, None) * np.clip(y2 - y1, 0, None)
    area = lambda c: (c[:, 2] - c[:, 0]) * (c[:, 3] - c[:, 1])  # noqa: E731
    return inter / (area(a)[:, None] + area(b)[None, :] - inter + 1e-9)


def detectar_combinado(detector: Detector, rgb: np.ndarray) -> np.ndarray:
    entero = detector.detectar(rgb)
    mosaico = detector.detectar(rgb, mosaico=MOSAICO)
    if len(entero) == 0 or len(mosaico) == 0:
        return entero if len(entero) else mosaico
    area = lambda c: (c[:, 2] - c[:, 0]) * (c[:, 3] - c[:, 1])  # noqa: E731
    pequenas = area(mosaico) < np.median(area(entero))
    sin_cruce = iou(mosaico[:, :4], entero[:, :4]).max(axis=1) < 0.3
    return np.concatenate([entero, mosaico[pequenas & sin_cruce]])


def orden_de_lectura(cajas: np.ndarray) -> np.ndarray:
    """Índices en orden de góndola: filas de arriba abajo, cada fila de izquierda a derecha."""
    alto = np.median(cajas[:, 3] - cajas[:, 1])
    centro_y, centro_x = (cajas[:, 1] + cajas[:, 3]) / 2, (cajas[:, 0] + cajas[:, 2]) / 2
    orden_y = np.argsort(centro_y)
    filas, actual = [], [orden_y[0]]
    for i in orden_y[1:]:
        if centro_y[i] - centro_y[actual[-1]] < 0.5 * alto:
            actual.append(i)
        else:
            filas.append(actual)
            actual = [i]
    filas.append(actual)
    return np.array([i for fila in filas for i in sorted(fila, key=lambda j: centro_x[j])])


def textos_en(caja, lineas: list[dict]) -> list[str]:
    x1, y1, x2, y2 = caja
    return [l["texto"] for l in lineas
            if x1 <= (l["caja"][0] + l["caja"][2]) / 2 <= x2 and y1 <= (l["caja"][1] + l["caja"][3]) / 2 <= y2]


def mapa(rgb: np.ndarray, cajas: list[dict], destino) -> None:
    imagen = Image.fromarray(rgb)
    escala = 2000 / max(imagen.size)
    imagen = imagen.resize((round(imagen.width * escala), round(imagen.height * escala)), Image.LANCZOS)
    dibujo = ImageDraw.Draw(imagen)
    for c in cajas:
        x1, y1, x2, y2 = (v * escala for v in c["caja"])
        dibujo.rectangle((x1, y1, x2, y2), outline=(40, 230, 40), width=2)
        texto = str(c["n"])
        ancho = dibujo.textlength(texto, font=FUENTE_MAPA)
        dibujo.rectangle((x1, y1, x1 + ancho + 6, y1 + 28), fill=(0, 0, 0))
        dibujo.text((x1 + 3, y1), texto, fill=(255, 255, 0), font=FUENTE_MAPA)
    imagen.save(destino, quality=88)


def hojas(rgb: np.ndarray, cajas: list[dict], prefijo) -> int:
    alto, ancho = rgb.shape[:2]
    por_hoja = COLUMNAS * FILAS
    for h in range(0, len(cajas), por_hoja):
        hoja = Image.new("RGB", (COLUMNAS * CELDA, FILAS * CELDA), (30, 30, 30))
        dibujo = ImageDraw.Draw(hoja)
        for k, c in enumerate(cajas[h:h + por_hoja]):
            x1, y1, x2, y2 = c["caja"]
            margen = 0.04 * max(x2 - x1, y2 - y1)
            recorte = Image.fromarray(rgb[int(max(0, y1 - margen)):int(min(alto, y2 + margen)),
                                          int(max(0, x1 - margen)):int(min(ancho, x2 + margen))])
            recorte.thumbnail((CELDA - 8, CELDA - 36), Image.LANCZOS)
            ox, oy = (k % COLUMNAS) * CELDA, (k // COLUMNAS) * CELDA
            hoja.paste(recorte, (ox + (CELDA - recorte.width) // 2, oy + 32))
            dibujo.text((ox + 6, oy + 4), f"#{c['n']}  {c['propuesta'] or '?'}", fill=(255, 255, 0), font=FUENTE)
        hoja.save(f"{prefijo}_h{h // por_hoja + 1:02d}.jpg", quality=90)
    return -(-len(cajas) // por_hoja)


def procesar(foto, detector: Detector, lector: Lector, visitas: dict) -> dict:
    rgb, meta = abrir(foto)
    cajas = detectar_combinado(detector, rgb)
    cajas = cajas[orden_de_lectura(cajas)]
    lineas = lector.leer(rgb)
    lista = []
    for n, (x1, y1, x2, y2, puntaje) in enumerate(cajas, 1):
        caja = [round(float(v), 1) for v in (max(0, x1), max(0, y1), min(meta["ancho"], x2), min(meta["alto"], y2))]
        textos = textos_en(caja, lineas)
        propuesta, razon = proponer(textos)
        lista.append({"n": n, "caja": caja, "puntaje": round(float(puntaje), 3),
                      "textos": textos, "propuesta": propuesta, "razon": razon})
    datos = {"foto": nombre(foto), "visita": visitas[nombre(foto)]["visita"],
             "ancho": meta["ancho"], "alto": meta["alto"], "cajas": lista}
    carpeta = SALIDAS / "candidatos"
    escribir_json(carpeta / f"{nombre(foto)}.json", datos)
    mapa(rgb, lista, carpeta / f"{nombre(foto)}_mapa.jpg")
    n_hojas = hojas(rgb, lista, carpeta / nombre(foto))
    propuestas = sum(c["propuesta"] is not None for c in lista)
    print(f"{nombre(foto)}: {len(lista)} cajas, {propuestas} con propuesta, {n_hojas} hojas", flush=True)
    return datos


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--grupo", default="programa", help="programa, fuera-del-programa o todas")
    parser.add_argument("--foto", default=None)
    args = parser.parse_args()
    visitas = leer_json(ETIQUETAS / "visitas.json")["fotos"]
    fotos = [f for f in listar_fotos() if (args.foto is None or nombre(f) == args.foto)
             and (args.grupo == "todas" or f.parent.name == args.grupo or args.foto)]
    detector, lector = Detector(), Lector()
    for foto in fotos:
        procesar(foto, detector, lector, visitas)


if __name__ == "__main__":
    main()
