"""Zonas Haleon marcadas a mano (verdad para E6b) → datos/etiquetas/zonas.json.

Cada zona es el tramo de un riel Haleon por el alto del entrepaño que tiene encima (o la exhibición
de Today, que no tiene riel). Se marcan en coordenadas del mapa de candidatos (lado mayor de 2000 px)
y se guardan también en píxeles de la foto original. Los criterios de marcado:
  - hacia los lados, hasta donde llega el riel (o el mueble, si el riel lo recorre entero);
  - hacia arriba, hasta el borde inferior de la zona de encima o la parte superior de los productos
    del frente; lo que se ve al fondo, detrás del entrepaño, queda fuera;
  - las fotos sin riel Haleon no tienen zona.

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/zonas.py [--control FOTO ...]

Con --control dibuja además las zonas sobre el mapa de cada foto indicada, en
ml/.salidas/experimentos/zonas_<foto>.jpg, para revisarlas a ojo.
"""
import argparse

from PIL import Image, ImageDraw

from banco import ETIQUETAS, SALIDAS, escribir_json, leer_json

# foto: [(tipo, x1, y1, x2, y2) en el mapa]; marcado el 2026-10-22 sobre <foto>_mapa.jpg
# Corregido el 2026-10-26 en 20261008_144049 (PRUEBAS_MODELO §8): la zona de fiebre y dolor empezaba en
# el borde de la foto (y 0 → 40, deja fuera los pañales de la repisa de arriba); la de Dolex bajaba más
# allá del riel (y2 745 → 722, deja fuera el fondo de la repisa de Advil); y la de multivitamínico bajaba
# hasta los Genfar de la repisa de abajo, porque ese riel está inclinado (y2 1780 → 1700).
ZONAS_MAPA = {
    "20261008_144049": [("fiebre-dolor", 50, 40, 1515, 420), ("dolex-5x", 55, 420, 1520, 722),
                        ("espalda-cuello", 60, 785, 1505, 1015), ("garganta", 70, 1015, 1490, 1340),
                        ("multivitaminico", 85, 1340, 1490, 1700)],
    "20261010_083519": [("gripa-max", 65, 60, 2000, 560), ("dolex-5x", 0, 600, 2000, 1100)],
    "20261005_130337": [("dolex-5x", 155, 550, 1960, 915)],
    "20261006_144514": [("dolex-5x", 488, 300, 1210, 850), ("espalda-cuello", 465, 870, 1115, 1140),
                        ("gripa-max", 245, 1140, 1080, 1445), ("fiebre-dolor", 240, 1445, 1045, 1665)],
    "20261005_121353": [("garganta", 165, 520, 905, 765), ("dolex-5x", 165, 770, 905, 965),
                        ("espalda-cuello", 190, 965, 940, 1150)],
    "20261008_092038": [("garganta", 310, 180, 1615, 570), ("dolex-5x", 305, 590, 1595, 905),
                        ("espalda-cuello", 310, 905, 1580, 1230)],
    "20261005_113054": [("dolex-5x", 230, 255, 1105, 525), ("garganta", 235, 810, 1080, 1050)],
    "20261006_091239": [("dolex-5x", 165, 670, 910, 835), ("espalda-cuello", 150, 840, 915, 1065)],
    "20261002_123940": [("sensodyne", 240, 670, 1080, 935)],
    "20261006_082335": [("sensodyne", 35, 1150, 600, 1290)],
    "20261006_145815": [("sensodyne", 85, 1600, 1300, 1950)],
    "20261006_144844": [("today", 770, 700, 1420, 1100)],
    "20261010_092351": [("today", 140, 1170, 640, 1375)],
    "20261006_082435": [],   # Centrum y Scott en estantería sin riel Haleon
    "20261006_091249": [],   # Sensodyne y Corega en vitrina sin riel
    "20261010_092330": [],   # Scott en estantería sin riel Haleon
}


def control(foto: str) -> None:
    """Zonas en magenta sobre el mapa numerado de candidatos, reducido a 1000 px de alto."""
    im = Image.open(SALIDAS / "candidatos" / f"{foto}_mapa.jpg").convert("RGB")
    d = ImageDraw.Draw(im)
    for tipo, x1, y1, x2, y2 in ZONAS_MAPA[foto]:
        d.rectangle([x1, y1, x2, y2], outline=(255, 0, 255), width=6)
        d.text((x1 + 8, y1 + 6), tipo, fill=(255, 0, 255))
    im.thumbnail((1000, 1000))
    im.save(SALIDAS / f"zonas_{foto}.jpg", quality=85)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--control", nargs="+", default=[], help="fotos cuyas zonas se dibujan para revisarlas")
    args = parser.parse_args()
    salida = {}
    for foto, zonas in ZONAS_MAPA.items():
        cajas = leer_json(ETIQUETAS / "cajas" / f"{foto}.json")
        escala = max(cajas["ancho"], cajas["alto"]) / 2000
        salida[foto] = [{"tipo": t, "mapa": [x1, y1, x2, y2],
                         "caja": [round(v * escala, 1) for v in (x1, y1, x2, y2)]} for t, x1, y1, x2, y2 in zonas]
    escribir_json(ETIQUETAS / "zonas.json", {
        "criterio": "tramo del riel Haleon por el alto del entrepaño de encima; Today por su exhibición; "
                    "fotos sin riel Haleon sin zona",
        "fotos": salida})
    print(f"{sum(len(z) for z in salida.values())} zonas en {len(salida)} fotos")
    for foto in args.control:
        control(foto)


if __name__ == "__main__":
    main()
