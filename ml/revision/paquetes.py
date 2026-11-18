"""Paquetes de revisión de una tanda de fotos para Claude en el chat (MODELO §16.2).

Lee las propuestas de cadena_lote.py y arma, para una tanda:
  - identidad_NN.jpg: todos los recortes que la cadena acepta como Haleon (aceptados y en duda),
    AGRUPADOS por producto propuesto y, dentro de cada producto, del menor margen al mayor: el que no
    encaja salta a la vista;
  - cerca_NN.jpg: los rechazos cercanos al umbral, de mayor a menor similitud (ahí se esconden los
    Haleon rechazados);
  - muestra_nh.jpg: una muestra al azar de los rechazos lejanos, para estimar cuántos Haleon se pierden;
  - los mapas numerados de cada foto ya están en propuestas/<foto>_mapa.jpg (cajas faltantes y zonas).

Cada recorte lleva "Fxx#n": código de la foto en el lote y número de la caja en su mapa.

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/paquetes.py datos/campana/lote-01 --tandas 2   # define las tandas
    ml/.venv/bin/python ml/revision/paquetes.py datos/campana/lote-01 --tanda 1    # arma la tanda 1
Escribe <lote>/tandas.json y ml/.salidas/revision/<lote>/tanda-N/.
"""
import argparse
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "prueba_cpu"))
from comun import abrir  # noqa: E402

CELDA, COLUMNAS, POR_HOJA = 160, 12, 96
FUENTE = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
TITULO = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
MUESTRA_NH = 48


def definir_tandas(carpeta: Path, n: int) -> dict:
    propuestas = sorted((RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas").glob("*.json"))
    fotos = [json.loads(p.read_text()) for p in propuestas]
    inventario = {f["archivo"]: f for f in json.loads((carpeta / "inventario.json").read_text())["fotos"]}
    fotos.sort(key=lambda d: inventario[d["archivo"]]["tomada"] or inventario[d["archivo"]]["enviado"])
    codigos = {d["foto"]: f"F{i:02d}" for i, d in enumerate(fotos, 1)}
    tamano = -(-len(fotos) // n)
    tandas = {f"tanda-{t + 1}": [d["foto"] for d in fotos[t * tamano:(t + 1) * tamano]] for t in range(n)}
    datos = {"lote": carpeta.name, "codigos": codigos, "tandas": tandas}
    (carpeta / "tandas.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return datos


def recortar(rgb, caja):
    alto, ancho = rgb.shape[:2]
    x1, y1, x2, y2 = caja
    m = 0.04 * max(x2 - x1, y2 - y1)
    im = Image.fromarray(rgb[int(max(0, y1 - m)):int(min(alto, y2 + m)), int(max(0, x1 - m)):int(min(ancho, x2 + m))])
    im.thumbnail((CELDA - 6, CELDA - 30), Image.LANCZOS)
    return im


def hojas(items, prefijo: Path, titulo_por=None) -> int:
    """items: (recorte, texto, grupo de encabezado). Cada encabezado nuevo empieza fila."""
    filas, fila, actual = [], [], object()
    for im, texto, grupo in items:
        if titulo_por and grupo != actual:
            if fila:
                filas.append(fila)
            filas.append(grupo)  # fila de título
            fila, actual = [], grupo
        fila.append((im, texto))
        if len(fila) == COLUMNAS:
            filas.append(fila)
            fila = []
    if fila:
        filas.append(fila)
    n_hoja, pagina, alto_pag = 0, [], 0
    limite = (POR_HOJA // COLUMNAS) * CELDA

    def guardar(pagina):
        nonlocal n_hoja
        alto = sum(24 if isinstance(f, str) else CELDA for f in pagina)
        hoja = Image.new("RGB", (COLUMNAS * CELDA, alto), (25, 25, 25))
        d = ImageDraw.Draw(hoja)
        y = 0
        for f in pagina:
            if isinstance(f, str):
                d.rectangle((0, y, COLUMNAS * CELDA, y + 24), fill=(70, 0, 90))
                d.text((8, y + 3), f, fill="white", font=TITULO)
                y += 24
                continue
            for k, (im, texto) in enumerate(f):
                ox = k * CELDA
                hoja.paste(im, (ox + (CELDA - im.width) // 2, y + 24))
                d.text((ox + 4, y + 4), texto, fill=(255, 255, 0), font=FUENTE)
            y += CELDA
        n_hoja += 1
        hoja.save(f"{prefijo}_{n_hoja:02d}.jpg", quality=85)

    for f in filas:
        h = 24 if isinstance(f, str) else CELDA
        if alto_pag + h > limite and pagina:
            guardar(pagina)
            pagina, alto_pag = [], 0
        pagina.append(f)
        alto_pag += h
    if pagina:
        guardar(pagina)
    return n_hoja


def armar(carpeta: Path, tanda: str) -> None:
    datos = json.loads((carpeta / "tandas.json").read_text())
    codigos = datos["codigos"]
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    destino = base / tanda
    destino.mkdir(parents=True, exist_ok=True)
    identidad, cerca, lejanos = [], [], []
    for foto in datos["tandas"][tanda]:
        p = json.loads((base / "propuestas" / f"{foto}.json").read_text())
        rgb, _ = abrir(carpeta / p["archivo"])
        for c in p["cajas"]:
            etiqueta = f"{codigos[foto]}#{c['n']}"
            if c["estado"] in ("haleon", "duda"):
                marca = ("?" if c["estado"] == "duda" else "") + ("T" if c["conflicto"] else "")
                identidad.append((c["propuesta_imagen"], c["margen_grupo"],
                                  (recortar(rgb, c["caja"]), f"{etiqueta}{marca}", c["propuesta_imagen"])))
            elif c["estado"] == "cerca":
                cerca.append((-c["similitud"], (recortar(rgb, c["caja"]),
                                                f"{etiqueta} {c['propuesta_imagen']}", "")))
            else:
                lejanos.append((foto, c))
    identidad.sort(key=lambda x: (x[0], x[1]))
    n_id = hojas([x[2] for x in identidad], destino / "identidad", titulo_por=True)
    cerca.sort(key=lambda x: x[0])
    n_ce = hojas([x[1] for x in cerca], destino / "cerca")
    random.seed(tanda)
    muestra = random.sample(lejanos, min(MUESTRA_NH, len(lejanos)))
    items = []
    for foto, c in muestra:
        p = json.loads((base / "propuestas" / f"{foto}.json").read_text())
        rgb, _ = abrir(carpeta / p["archivo"])
        items.append((recortar(rgb, c["caja"]), f"{codigos[foto]}#{c['n']}", ""))
    hojas(items, destino / "muestra_nh")
    (destino / "muestra_nh.json").write_text(json.dumps([f"{codigos[f]}#{c['n']}" for f, c in muestra]))
    print(f"{tanda}: {len(datos['tandas'][tanda])} fotos · identidad {len(identidad)} recortes en {n_id} hojas · "
          f"cerca {len(cerca)} en {n_ce} hojas · muestra de {len(muestra)} rechazos lejanos de {len(lejanos)}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("--tandas", type=int, help="define N tandas en orden de fecha")
    parser.add_argument("--tanda", type=int, help="arma los paquetes de la tanda N")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    if args.tandas:
        d = definir_tandas(carpeta, args.tandas)
        print({t: len(f) for t, f in d["tandas"].items()})
    if args.tanda:
        armar(carpeta, f"tanda-{args.tanda}")


if __name__ == "__main__":
    main()
