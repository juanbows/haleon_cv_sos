"""Lupa para la revisión en el chat: vistas a resolución completa de cajas y regiones de una foto del lote.

Las hojas de paquetes.py y los mapas de 2000 px no alcanzan para leer variantes ("100 tabletas masticables"
contra "jarabe 90 mL", "& GUM"), cajas unidas por el detector o productos detrás de un vidrio. Esta
herramienta arma, en un archivo aparte (ml/.salidas/revision/<lote>/lupa/ por defecto), cuatro vistas:

  contexto  recorte con contexto alrededor de cada caja pedida, con la caja marcada
  caja      la caja sola a resolución completa (para leer el texto)
  abajo     la mitad inferior de cada caja, ancha (para leer el texto pequeño del pie)
  region    una región del mapa (coordenadas del mapa de 2000 px) con todas las cajas numeradas y una
            regla cada 50 px del mapa: sirve para buscar cajas omitidas y medir las que se agregan
  nuevas    dibuja cajas por agregar ("Fxx:x1,y1,x2,y2:ETIQ", coordenadas del mapa) antes de guardarlas

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 contexto F06#120 F17#17
    ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 abajo F06#28 F14#70
    ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 region F06 50 640 1070 1010
    ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 nuevas "F02:25,503,335,810:TD_LU"
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "prueba_cpu"))
from comun import abrir  # noqa: E402

NEGRITA = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FUENTE, CHICA = ImageFont.truetype(NEGRITA, 17), ImageFont.truetype(NEGRITA.replace("-Bold", ""), 12)
COLOR = {"haleon": (40, 210, 60), "duda": (255, 170, 0), "cerca": (255, 120, 255), "no-haleon": (160, 160, 160)}


class Lote:
    def __init__(self, carpeta: Path):
        self.carpeta = carpeta
        tandas = json.loads((carpeta / "tandas.json").read_text())
        self.foto = {c: f for f, c in tandas["codigos"].items()}
        self.base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas"
        self._cache = (None, None)

    def propuesta(self, codigo: str) -> dict:
        return json.loads((self.base / f"{self.foto[codigo]}.json").read_text())

    def imagen(self, codigo: str):
        if self._cache[0] != codigo:
            self._cache = (codigo, abrir(self.carpeta / self.propuesta(codigo)["archivo"])[0])
        return self._cache[1]

    def caja(self, pedido: str) -> tuple[dict, dict]:
        codigo, n = pedido.split("#")
        d = self.propuesta(codigo)
        return d, next(c for c in d["cajas"] if c["n"] == int(n))


def hoja(celdas, ancho_celda: int, columnas: int, destino: Path) -> None:
    filas = [celdas[i:i + columnas] for i in range(0, len(celdas), columnas)]
    alto = sum(max(im.height for im, _ in f) + 26 for f in filas)
    salida = Image.new("RGB", (ancho_celda * min(columnas, len(celdas)), alto), (25, 25, 25))
    d, y = ImageDraw.Draw(salida), 0
    for f in filas:
        for k, (im, texto) in enumerate(f):
            salida.paste(im, (k * ancho_celda + (ancho_celda - im.width) // 2, y + 24))
            d.text((k * ancho_celda + 3, y + 3), texto, fill=(255, 255, 0), font=FUENTE)
        y += max(im.height for im, _ in f) + 26
    salida.save(destino, quality=90)


def contexto(lote: Lote, pedidos, destino: Path) -> None:
    celdas = []
    for p in pedidos:
        d, c = lote.caja(p)
        rgb = lote.imagen(p.split("#")[0])
        x1, y1, x2, y2 = c["caja"]
        m = max(x2 - x1, y2 - y1)
        a, b = int(max(0, x1 - m)), int(max(0, y1 - m))
        im = Image.fromarray(rgb[b:int(min(rgb.shape[0], y2 + m)), a:int(min(rgb.shape[1], x2 + m))])
        ImageDraw.Draw(im).rectangle((x1 - a, y1 - b, x2 - a, y2 - b), outline=(255, 0, 255),
                                     width=max(3, int((x2 - x1) / 40)))
        im.thumbnail((376, 352), Image.LANCZOS)
        celdas.append((im, f"{p} {c['estado']} {c.get('propuesta_imagen', '')} {c.get('similitud', '')}"))
    hoja(celdas, 380, 5, destino)


def recortes(lote: Lote, pedidos, destino: Path, solo_abajo: bool) -> None:
    celdas = []
    for p in pedidos:
        _, c = lote.caja(p)
        rgb = lote.imagen(p.split("#")[0])
        x1, y1, x2, y2 = map(int, c["caja"])
        if solo_abajo:
            y1 += (y2 - y1) // 2
        im = Image.fromarray(rgb[y1:y2, x1:x2])
        k = (220 / im.width) if solo_abajo else (340 / max(im.size))
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        celdas.append((im, f"{p} {c.get('propuesta_imagen', '')}"))
    hoja(celdas, 230 if solo_abajo else 350, 12 if solo_abajo else 6, destino)


def region(lote: Lote, codigo: str, x1m, y1m, x2m, y2m, destino: Path) -> None:
    d = lote.propuesta(codigo)
    k = max(d["ancho"], d["alto"]) / 2000
    im = Image.fromarray(lote.imagen(codigo)).crop((int(x1m * k), int(y1m * k), int(x2m * k), int(y2m * k)))
    s = min(1900 / im.width, 1200 / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    dr = ImageDraw.Draw(im)
    a_vista = lambda xm, ym: ((xm - x1m) * k * s, (ym - y1m) * k * s)  # noqa: E731
    for c in d["cajas"]:
        (bx1, by1), (bx2, by2) = a_vista(*(v / k for v in c["caja"][:2])), a_vista(*(v / k for v in c["caja"][2:]))
        if bx2 < 0 or by2 < 0 or bx1 > im.width or by1 > im.height:
            continue
        dr.rectangle((bx1, by1, bx2, by2), outline=COLOR[c["estado"]], width=2)
        dr.rectangle((bx1, by1, bx1 + 11 * len(str(c["n"])) + 4, by1 + 20), fill=(0, 0, 0))
        dr.text((bx1 + 2, by1), str(c["n"]), fill=(255, 255, 0), font=FUENTE)
    for xm in range(int(x1m // 50 + 1) * 50, int(x2m), 50):  # regla en coordenadas del mapa
        x, _ = a_vista(xm, y1m)
        dr.line((x, 0, x, 10), fill=(0, 255, 255), width=2)
        dr.text((x + 2, 0), str(xm), fill=(0, 255, 255), font=CHICA)
    for ym in range(int(y1m // 50 + 1) * 50, int(y2m), 50):
        _, y = a_vista(x1m, ym)
        dr.line((0, y, 10, y), fill=(0, 255, 255), width=2)
        dr.text((12, y - 6), str(ym), fill=(0, 255, 255), font=CHICA)
    im.save(destino, quality=88)


def nuevas(lote: Lote, items, destino: Path) -> None:
    celdas = []
    for item in items:
        codigo, coords, etiqueta = item.split(":")
        d = lote.propuesta(codigo)
        rgb = lote.imagen(codigo)
        k = max(d["ancho"], d["alto"]) / 2000
        x1, y1, x2, y2 = (float(v) * k for v in coords.split(","))
        m = 0.6 * max(x2 - x1, y2 - y1)
        a, b = int(max(0, x1 - m)), int(max(0, y1 - m))
        im = Image.fromarray(rgb[b:int(min(rgb.shape[0], y2 + m)), a:int(min(rgb.shape[1], x2 + m))])
        ImageDraw.Draw(im).rectangle((x1 - a, y1 - b, x2 - a, y2 - b), outline=(0, 255, 255),
                                     width=max(3, int((x2 - x1) / 50)))
        im.thumbnail((360, 340), Image.LANCZOS)
        celdas.append((im, f"{codigo} {etiqueta}"))
    hoja(celdas, 370, 5, destino)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("vista", choices=["contexto", "caja", "abajo", "region", "nuevas"])
    parser.add_argument("argumentos", nargs="+")
    parser.add_argument("--salida", type=Path, help="archivo de salida (.jpg)")
    args = parser.parse_args()
    lote = Lote(args.lote.resolve())
    destino = args.salida or (RAIZ / "ml" / ".salidas" / "revision" / lote.carpeta.name / "lupa" / f"{args.vista}.jpg")
    destino.parent.mkdir(parents=True, exist_ok=True)
    if args.vista == "contexto":
        contexto(lote, args.argumentos, destino)
    elif args.vista in ("caja", "abajo"):
        recortes(lote, args.argumentos, destino, solo_abajo=args.vista == "abajo")
    elif args.vista == "region":
        codigo, *coords = args.argumentos
        region(lote, codigo, *map(float, coords), destino)
    else:
        nuevas(lote, args.argumentos, destino)
    print(destino)


if __name__ == "__main__":
    main()
