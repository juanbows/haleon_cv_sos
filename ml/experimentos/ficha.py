"""Ficha por foto: la cadena sin entrenar como la vería el auditor, y la verdad del banco al lado.

Para cada foto del programa con zona:
  - la zona es la marcada a mano (datos/etiquetas/zonas.json): equivale a la zona propuesta por el
    sistema y confirmada por el auditor (PRUEBAS_MODELO §8.8, propuesta 2);
  - la identidad es la de E6a: SigLIP2 congelado, galería de las OTRAS visitas y umbrales calibrados sin
    mirar la visita de la foto (validación anidada), así que la ficha es honesta. La duda se mide por
    GRUPO y queda en el 10 % de menor margen (exploratorio, PRUEBAS_MODELO §8.10);
  - cada caja del detector dentro de la zona queda como Haleon (con su grupo), por revisar (duda o
    rechazo cercano al umbral), intruso (rechazada y al frente, regla exploratoria de e6b_zona) o fondo;
  - la tabla compara el conteo de la cadena con la verdad del banco y con los mínimos de las 4 categorías.

Cuenta CAJAS VISIBLES, no caras válidas: todavía no aplica apilados, parados ni cubos (E7).

La ficha sirve también para la validación humana: quien la revise mira la foto y comprueba la columna
"verdad" (las etiquetas del banco son de un solo etiquetador).

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/ficha.py [FOTO ...]
Escribe ml/.salidas/experimentos/fichas/<foto>.jpg y resumen.md.
"""
import argparse
from collections import Counter, defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import e6_conteo as e6
import e6b_zona as e6b
from banco import ETIQUETAS, SALIDAS, leer_json
from comun import abrir, listar_fotos, nombre

SALIDA = SALIDAS / "fichas"
LADO = 1500  # lado mayor de la foto en la ficha
PANEL = 760
NOMBRES = {
    "dolex-verdes": "Dolex Verdes", "dolex-rojos": "Dolex Rojos", "voltaren": "Voltaren",
    "advil-adultos": "Advil Adultos", "advil-eyc": "Advil Espalda y Cuello", "ninos": "Niños",
    "antigripales": "Antigripales", "gripa-max": "Advil Gripa Max", "advitabs": "AdviTabs", "scott": "Scott",
    "centrum": "Centrum", "sensodyne": "Sensodyne", "corega": "Corega", "today": "Today",
    "otro-haleon": "Otro Haleon",
}
# DejaVu trae la ñ y las marcas ✓ ✗; si no está instalada, se usa la fuente de Pillow y marcas ASCII.
DEJAVU = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
SI, NO = ("✓", "✗") if DEJAVU.exists() else ("+", "-")
COLOR = {"haleon": (40, 200, 70), "revisar": (255, 170, 0), "intruso": (230, 30, 50), "fondo": (150, 150, 150)}


def clasificar(cajas, decisiones, zonas):
    """Estado de cada caja del detector dentro de la zona: haleon, revisar, intruso o fondo."""
    por_id = {d["id"]: d for d in decisiones}
    referencia = defaultdict(list)
    for c in cajas:
        if not c["manual"] and por_id[c["id"]]["aceptada"]:
            i = e6b.zona_de(c["caja"], zonas.get(c["foto"], []))
            if i is not None:
                referencia[(c["foto"], i)].append(c["caja"])
    estados = {}
    for c in cajas:
        i = e6b.zona_de(c["caja"], zonas.get(c["foto"], []))
        if c["manual"] or i is None:
            continue
        d = por_id[c["id"]]
        cerca = not d["aceptada"] and d["similitud"] >= d["umbral_sim"] - e6b.CERCA_DEL_UMBRAL
        if d["duda"] or cerca:
            estado = "revisar"
        elif d["aceptada"]:
            estado = "haleon"
        elif e6b.al_frente(c["caja"], referencia[(c["foto"], i)]):
            estado = "intruso"
        else:
            estado = "fondo"
        estados[c["id"]] = (estado, d["grupo_pred"], i)
    return estados


def fuente(tamano):
    if DEJAVU.exists():
        return ImageFont.truetype(str(DEJAVU), tamano)
    return ImageFont.load_default(size=tamano)


def dibujar(foto, ruta, cajas, estados, zonas_foto, tabla, resumen):
    rgb, _ = abrir(ruta)
    im = Image.fromarray(rgb)
    k = LADO / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    grosor = 3
    for z in zonas_foto:
        x1, y1, x2, y2 = (v * k for v in z["caja"])
        d.rectangle([x1, y1, x2, y2], outline=(255, 0, 255), width=4)
        d.text((x1 + 6, y1 + 4), z["tipo"], fill=(255, 0, 255), font=fuente(22), stroke_width=2, stroke_fill="white")
    for c in cajas:
        if c["id"] not in estados:
            continue
        estado, grupo, _ = estados[c["id"]]
        x1, y1, x2, y2 = (v * k for v in c["caja"])
        d.rectangle([x1, y1, x2, y2], outline=COLOR[estado], width=grosor if estado != "fondo" else 1)
        if estado in ("haleon", "revisar") and grupo:
            texto = grupo.split("-")[0][:6] + ("?" if estado == "revisar" else "")
            d.text((x1 + 3, y1 + 2), texto, fill=COLOR[estado], font=fuente(15), stroke_width=2, stroke_fill="black")
        elif estado == "intruso":
            d.text((x1 + 3, y1 + 2), "intruso", fill=COLOR[estado], font=fuente(15), stroke_width=2,
                   stroke_fill="white")

    lienzo = Image.new("RGB", (im.width + PANEL, max(im.height, 140 + 34 * (len(tabla) + 8))), "white")
    lienzo.paste(im, (0, 0))
    p = ImageDraw.Draw(lienzo)
    x0, y = im.width + 24, 20
    p.text((x0, y), f"Ficha {foto}", fill="black", font=fuente(30))
    y += 44
    p.text((x0, y), "Cajas visibles en la zona (sin apilados ni parados: E7)", fill=(90, 90, 90), font=fuente(17))
    y += 36
    columnas = [(0, "Grupo"), (230, "Cadena"), (320, "Revisar"), (410, "Verdad"), (500, "Cumple D O P B")]
    for dx, t in columnas:
        p.text((x0 + dx, y), t, fill="black", font=fuente(19))
    y += 30
    p.line([(x0, y), (x0 + PANEL - 50, y)], fill=(180, 180, 180), width=1)
    y += 8
    for fila in tabla:
        coincide = fila["cadena"] == fila["verdad"]
        p.text((x0, y), NOMBRES.get(fila["grupo"], fila["grupo"]), fill="black", font=fuente(19))
        p.text((x0 + 245, y), str(fila["cadena"]), fill=(0, 120, 0) if coincide else (200, 0, 0), font=fuente(19))
        p.text((x0 + 345, y), str(fila["revisar"] or ""), fill=COLOR["revisar"], font=fuente(19))
        p.text((x0 + 425, y), str(fila["verdad"]), fill="black", font=fuente(19))
        p.text((x0 + 500, y), "  ".join(fila["cumple"]), fill=(60, 60, 60), font=fuente(19))
        y += 32
    y += 14
    for linea in resumen:
        p.text((x0, y), linea, fill="black", font=fuente(18))
        y += 28
    y += 10
    for estado, texto in (("haleon", "Haleon aceptada"), ("revisar", "por revisar (duda o rechazo cercano)"),
                          ("intruso", "intruso: rechazada y al frente"), ("fondo", "fondo u otra repisa: no cuenta")):
        p.rectangle([x0, y + 4, x0 + 22, y + 22], outline=COLOR[estado], width=3)
        p.text((x0 + 32, y), texto, fill="black", font=fuente(18))
        y += 28
    SALIDA.mkdir(parents=True, exist_ok=True)
    lienzo.save(SALIDA / f"{foto}.jpg", quality=88)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("fotos", nargs="*", help="fotos a procesar (por defecto, todas las que tienen zona)")
    args = parser.parse_args()

    cajas = e6.cargar_todas()
    decisiones = e6.correr(cajas, e6.embeddings(cajas), por_grupo=True, cobertura=0.90)
    zonas_json = leer_json(ETIQUETAS / "zonas.json")["fotos"]
    zonas = {f: [z["caja"] for z in zs] for f, zs in zonas_json.items()}
    estados = clasificar(cajas, decisiones, zonas)
    rutas = {nombre(r): r for r in listar_fotos()}
    fotos = args.fotos or [f for f, zs in zonas_json.items() if zs]

    md = ["# Fichas por foto: cadena sin entrenar con zona confirmada", "",
          "Generadas por `ml/experimentos/ficha.py`. Cuentan cajas visibles (sin E7). La verdad es la del banco "
          "(un solo etiquetador): sirve para que una persona la valide mirando la ficha.", ""]
    totales = Counter()
    for foto in fotos:
        propias = [c for c in cajas if c["foto"] == foto]
        cadena, revisar, verdad = Counter(), Counter(), Counter()
        cuenta = Counter()
        for c in propias:
            if c["etiqueta"] != "UNK" and e6b.en_alguna(c["caja"], zonas[foto]) and e6.es_haleon(c["etiqueta"]):
                verdad[c["grupo"]] += 1
            if c["id"] not in estados:
                continue
            estado, grupo, _ = estados[c["id"]]
            cuenta[estado] += 1
            if estado == "haleon":
                cadena[grupo] += 1
            elif estado == "revisar" and grupo:
                cadena[grupo] += 1  # propuesta de la cadena: el auditor la confirma o la corrige
                revisar[grupo] += 1
        grupos = sorted(set(cadena) | set(verdad), key=lambda g: list(NOMBRES).index(g) if g in NOMBRES else 99)
        tabla = []
        for g in grupos:
            minimos = e6.MINIMOS.get(g)
            cumple = ["·" if not minimos or m is None else (SI if cadena[g] >= m else NO) for m in (minimos or (None,) * 4)]
            tabla.append({"grupo": g, "cadena": cadena[g], "revisar": revisar[g], "verdad": verdad[g], "cumple": cumple})
        exactas = sum(f["cadena"] == f["verdad"] for f in tabla)
        intrusos_v = sum(1 for c in propias if c["etiqueta"] == "NH" and not c["manual"] and not c.get("fondo")
                         and e6b.en_alguna(c["caja"], zonas[foto]))
        resumen = [f"Grupos con el conteo exacto: {exactas} de {len(tabla)}",
                   f"Cajas en zona: {sum(cuenta.values())} · por revisar: {cuenta['revisar']}",
                   f"Alertas de intruso: {cuenta['intruso']} (intrusos en la verdad: {intrusos_v})"]
        dibujar(foto, rutas[foto], propias, estados, zonas_json[foto], tabla, resumen)
        totales.update({"grupos": len(tabla), "exactos": exactas, "cajas": sum(cuenta.values()),
                        "revisar": cuenta["revisar"], "alertas": cuenta["intruso"], "intrusos": intrusos_v})
        md += [f"## {foto}", "", f"![ficha]({foto}.jpg)", "",
               "| Grupo | Cadena | Por revisar | Verdad | Cumple D O P B |", "|---|---|---|---|---|"]
        md += [f"| {NOMBRES.get(f['grupo'], f['grupo'])} | {f['cadena']} | {f['revisar'] or ''} | {f['verdad']} | "
               f"{' '.join(f['cumple'])} |" for f in tabla]
        md += ["", *[f"- {r}" for r in resumen], ""]
        print(f"{foto}: {exactas}/{len(tabla)} grupos exactos · revisar {cuenta['revisar']} · "
              f"alertas {cuenta['intruso']} (intrusos {intrusos_v})", flush=True)
    md[4:4] = [f"**Total:** {totales['exactos']} de {totales['grupos']} grupos con el conteo exacto; "
               f"{totales['revisar']} de {totales['cajas']} cajas por revisar "
               f"({totales['revisar'] / max(1, totales['cajas']):.0%}); {totales['alertas']} alertas de intruso "
               f"para {totales['intrusos']} intrusos.", ""]
    (SALIDA / "resumen.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(md[4])


if __name__ == "__main__":
    main()
