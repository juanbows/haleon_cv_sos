"""Hojas para que una PERSONA valide una muestra de los cambios de Claude Code sobre la cadena (E8,
PRUEBAS_MODELO §11.6).

Dos secciones, en hojas numeradas con la caja en rojo y su contexto:
  A. Muestra estratificada por tipo (semilla fija) de los cambios de Claude que mueven el conteo: rechazada
     que pasa a Haleon, aceptada que sale, otro producto, caja doble y caja nueva (las de fondo no cuentan y
     no entran). Estima cuántos cambios de Claude acierta.
  B. TODAS las discrepancias entre Claude y las etiquetas del lote que mueven el conteo, en cajas que Claude
     tocó: las dos son de Claude (consola y chat) y cualquiera puede estar mal; la persona decide.

La persona responde por número si Claude acertó ("todo bien salvo 4 y 17; el 9 es Dolex Forte"). Las
respuestas se guardan con fuente "persona" en datos/etiquetas/campana/<lote>/validacion/.

Sesgo conocido: la hoja muestra la respuesta de Claude, y eso empuja a darla por buena. Es una validación
rápida de los cambios, no una auditoría ciega.

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/validacion_claude.py datos/campana/lote-01 tanda-2
Escribe ml/.salidas/revision/<lote>/claude/validacion-<tanda>/hoja_NN.jpg e items.json.
"""
import argparse
import json
import random
import re
import sys
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "revision"))
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))
from banco import GRUPO, grupo_de  # noqa: E402
from comun import abrir  # noqa: E402
from ficha_lote import decisiones, es_haleon, mismo_objeto  # noqa: E402
from revision_claude import recorte  # noqa: E402

MUESTRA = 20  # cambios de Claude por tanda en la sección A
SEMILLA = 2026
LADO = 380
COLUMNAS, FILAS = 4, 3
TEXTO = 92
DEJAVU = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def nombres() -> dict:
    salida = {}
    for linea in (RAIZ / "docs" / "CATALOGO_PRODUCTOS.md").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\| `?([A-Z0-9_]+)`? \| ([^|]+?) \|", linea)
        if m and m.group(1) in GRUPO and m.group(1) not in salida:
            salida[m.group(1)] = m.group(2).strip()
    return salida


def describir(productos, nombre) -> str:
    if not productos:
        return "no cuenta"
    if len(productos) > 1:
        return f"{len(productos)} productos: " + " + ".join(nombre.get(p, p) for p in productos)
    return nombre.get(productos[0], productos[0])


def cambios_de_la_foto(codigo, foto, prop, claude, nombre):
    antes = {d["n"]: d for d in decisiones(prop, None)}
    razones = {int(n): v for n, v in claude["cajas"].items()}
    salida = []
    for d in decisiones(prop, claude):
        if d["n"] is None:
            if not d["contar"]:
                continue
            tipo, cadena = "caja nueva", "sin caja"
            razon = next((v["razon"] for v in claude["nuevas"] if v["caja"] == d["caja"]), "")
        else:
            a = antes[d["n"]]
            if d["productos"] == a["productos"]:
                continue
            if not a["productos"]:
                tipo = "rechazada que pasa a Haleon"
            elif not d["productos"]:
                tipo = "aceptada que sale"
            elif len(d["productos"]) > 1:
                tipo = "caja doble"
            else:
                tipo = "otro producto"
            cadena = describir(a["productos"], nombre) if a["productos"] else f"rechazada (parecía {a['propuesta']})"
            razon = razones.get(d["n"], {}).get("razon", "")
        dice = describir(d["productos"], nombre)
        if not d["productos"]:
            dice = {"NH": "no es Haleon", "X": "no es una caja de producto", "UNK": "no se reconoce"}.get(
                d.get("codigo", ""), "no cuenta")
        salida.append({"codigo": codigo, "foto": foto, "n": d["n"], "caja": d["caja"], "tipo": tipo,
                       "cadena": cadena, "claude": dice, "productos": d["productos"], "razon": razon})
    return salida


def disputas_de_la_foto(codigo, foto, prop, claude, etiq, nombre):
    """Cajas que Claude tocó y en las que su decisión mueve el conteo distinto que la etiqueta del lote."""
    por_n = {c["n"]: c for c in etiq["cajas"]}
    verdad = [c for c in etiq["cajas"] if es_haleon(c["etiqueta"])]
    salida = []
    for d in decisiones(prop, claude):
        if d["fuente"] != "claude" or (d["n"] is None and not d["contar"]):
            continue
        if d["n"] is None:
            if any(mismo_objeto(c["caja"], d["caja"]) for c in verdad):
                continue
            etiqueta = "nada (no hay un Haleon ahí)"
        else:
            e = por_n[d["n"]]["etiqueta"]
            g_claude = sorted(GRUPO[p] for p in d["productos"])
            g_verdad = [grupo_de(e)] if es_haleon(e) else []  # también etiquetas de solo grupo (G:ninos)
            if g_claude == g_verdad or (e == "X" and len(d["productos"]) >= 2):
                continue
            etiqueta = nombre.get(e, {"NH": "no es Haleon", "X": "caja mal cortada", "UNK": "no se reconoce"}.get(e, e))
        dice = describir(d["productos"], nombre) if d["productos"] else {
            "NH": "no es Haleon", "X": "no es una caja de producto", "UNK": "no se reconoce"}.get(d.get("codigo", ""), "no cuenta")
        salida.append({"seccion": "B", "codigo": codigo, "foto": foto, "n": d["n"], "caja": d["caja"],
                       "tipo": "discrepancia", "cadena": etiqueta, "claude": dice, "productos": d["productos"]})
    return salida


def muestra(items):
    por_tipo = defaultdict(list)
    for it in items:
        por_tipo[it["tipo"]].append(it)
    if len(items) <= MUESTRA:
        return items
    azar = random.Random(SEMILLA)
    elegidos = []
    for tipo, lista in sorted(por_tipo.items()):
        k = max(min(3, len(lista)), round(MUESTRA * len(lista) / len(items)))
        elegidos += azar.sample(lista, min(k, len(lista)))
    return sorted(elegidos, key=lambda it: (it["codigo"], it["n"] or 0))


def partir(texto, fuente, ancho, d):
    palabras, lineas, actual = texto.split(), [], ""
    for p in palabras:
        prueba = (actual + " " + p).strip()
        if d.textlength(prueba, font=fuente) <= ancho:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    return lineas + [actual]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("tanda")
    parser.add_argument("--propuestas", default="propuestas-curada")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    nombre = nombres()
    todos, disputas = [], []
    for foto in tandas["tandas"][args.tanda]:
        codigo = tandas["codigos"][foto]
        ruta = base / "claude" / codigo / "correcciones.json"
        if ruta.exists():
            prop = json.loads((base / args.propuestas / f"{foto}.json").read_text())
            claude = json.loads(ruta.read_text())
            etiq = json.loads((RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas" / f"{foto}.json").read_text())
            todos += cambios_de_la_foto(codigo, foto, prop, claude, nombre)
            disputas += disputas_de_la_foto(codigo, foto, prop, claude, etiq, nombre)
    clave = lambda it: (it["codigo"], it["n"], tuple(it["caja"]))  # noqa: E731
    en_b = {clave(it) for it in disputas}
    elegidos = [dict(it, seccion="A") for it in muestra([it for it in todos if clave(it) not in en_b])] + disputas
    destino = base / "claude" / f"validacion-{args.tanda}"
    destino.mkdir(parents=True, exist_ok=True)
    for viejo in destino.glob("hoja_*.jpg"):
        viejo.unlink()

    f_num, f_txt = ImageFont.truetype(DEJAVU, 22), ImageFont.truetype(DEJAVU, 15)
    imagenes, por_hoja = {}, COLUMNAS * FILAS
    for h in range(0, len(elegidos), por_hoja):
        hoja = Image.new("RGB", (COLUMNAS * (LADO + 16) + 16, FILAS * (LADO + TEXTO + 16) + 16), "white")
        d = ImageDraw.Draw(hoja)
        for i, it in enumerate(elegidos[h:h + por_hoja]):
            numero = h + i + 1
            it["numero"] = numero
            if it["foto"] not in imagenes:
                prop = json.loads((base / args.propuestas / f"{it['foto']}.json").read_text())
                imagenes[it["foto"]] = abrir(carpeta / prop["archivo"])[0]
            im = recorte(imagenes[it["foto"]], it["caja"])
            k = LADO / max(im.size)  # se amplía también: en las fotos comprimidas el recorte es diminuto
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            x, y = 16 + (i % COLUMNAS) * (LADO + 16), 16 + (i // COLUMNAS) * (LADO + TEXTO + 16)
            hoja.paste(im, (x + (LADO - im.width) // 2, y))
            d.text((x + 4, y + 2), str(numero), fill="white", font=f_num, stroke_width=3, stroke_fill="black")
            ty = y + LADO + 4
            d.text((x, ty), f"{it['seccion']} · {it['codigo']} · {it['tipo']}", fill=(90, 90, 90), font=f_txt)
            d.text((x, ty + 20), ("Cadena: " if it["seccion"] == "A" else "Etiqueta: ") + it["cadena"],
                   fill=(90, 90, 90), font=f_txt)
            for j, linea in enumerate(partir("Claude: " + it["claude"], f_txt, LADO, d)[:2]):
                d.text((x, ty + 40 + 19 * j), linea, fill="black", font=f_txt)
        hoja.save(destino / f"hoja_{h // por_hoja + 1:02d}.jpg", quality=88)
    (destino / "items.json").write_text(json.dumps(
        {"tanda": args.tanda, "propuestas": args.propuestas, "cambios_totales": len(todos), "semilla": SEMILLA,
         "discrepancias": len(disputas), "muestra": [{k: v for k, v in it.items()} for it in elegidos]}, ensure_ascii=False, indent=1) + "\n")
    cuenta = defaultdict(lambda: [0, 0])
    for it in todos + disputas:
        cuenta[it["tipo"]][0] += 1
    for it in elegidos:
        cuenta[it["tipo"]][1] += 1
    print(f"{len(todos)} cambios en total; A: muestra de {len(elegidos) - len(disputas)}; B: {len(disputas)} discrepancias; "
          f"{len(elegidos)} casillas en "
          f"{(len(elegidos) + por_hoja - 1) // por_hoja} hojas ({destino})")
    for tipo, (n, m) in sorted(cuenta.items()):
        print(f"  {tipo}: {m} de {n}")


if __name__ == "__main__":
    main()
