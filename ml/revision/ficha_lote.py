"""Ficha de una foto de la campaña: lo que propone la cadena sin entrenar, como lo vería el auditor, y
dónde se equivoca frente a las etiquetas revisadas (PRUEBAS_MODELO §11).

Para que la ficha sea honesta, las etiquetas de la foto no deben estar en la galería de la corrida que se
muestra. Para la tanda 2 es `propuestas-curada` (galería del banco más la tanda 1, curada).

Con --claude aplica además la revisión de Claude Code en consola (revision_claude_lote.py): el código que
Claude da a las cajas en duda, las cajas que encierran dos productos o una parte, las que no son Haleon y
los productos Haleon sin caja. De estos últimos solo cuentan los del frente o apilados (los de la fila de
atrás se dibujan, pero no cuentan). Un UNK de Claude no cuenta y queda por revisar para el auditor.

Cuenta CAJAS VISIBLES en toda la foto. Todavía no cuenta caras válidas (apilados, parados, cubos: E7) ni
recorta a la zona del riel; las zonas automáticas se dibujan solo como referencia. "Cadena" son las cajas
que se cuentan como Haleon (también las que quedan en duda); "Revisar" son las que el auditor tendría que
mirar. Los mínimos son los del resto del país. Las etiquetas también son de Claude (en el chat): con
--claude la comparación es informativa, no mide el error (falta la validación humana, E8).

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20
    ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20 --claude
Escribe ml/.salidas/revision/<lote>/fichas/<código>_ficha.jpg y <código>_errores.jpg (con --claude,
<código>_ficha_claude.jpg y <código>_errores_claude.jpg).
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))
import e6_conteo as e6  # noqa: E402
from banco import GRUPO, grupo_de  # noqa: E402  (agrega ml/prueba_cpu a la ruta)
from comun import abrir  # noqa: E402
from ficha import NO, NOMBRES, SI, fuente  # noqa: E402

LADO = 1500
PANEL = 780
VERDE, NARANJA, GRIS = (40, 200, 70), (255, 170, 0), (150, 150, 150)
ROJO, AZUL, AMARILLO, MAGENTA, CIAN = (230, 30, 50), (30, 110, 255), (240, 220, 0), (255, 0, 255), (0, 200, 230)
CUENTAN = ("frente", "apilada")


def es_haleon(etiqueta: str) -> bool:
    g = grupo_de(etiqueta) if etiqueta not in ("X", "UNK") else None
    return g not in (None, "no-haleon")


def iou(a, b) -> float:
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter or 1)


def mismo_objeto(a, b) -> bool:
    """¿La caja `a` (de Claude) es el mismo producto que la caja de referencia `b` (del detector o de la verdad)?

    Sí si se solapan (IoU ≥ 0,3) o si, con tamaños parecidos, el centro de `a` se aleja del de `b` menos de medio
    ancho y de tres cuartos del alto de `b`. Lo segundo cubre las cajas pequeñas que Claude ubica corridas unos píxeles
    (en F13, unos 35 px hacia arriba); la vecina de al lado queda a un ancho y la apilada a un alto: no coinciden."""
    if iou(a, b) >= 0.3:
        return True
    wb, hb = b[2] - b[0], b[3] - b[1]
    razon = (a[2] - a[0]) * (a[3] - a[1]) / max(1.0, wb * hb)
    dx = abs((a[0] + a[2]) / 2 - (b[0] + b[2]) / 2)
    dy = abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2)
    return 0.4 <= razon <= 2.5 and dx <= 0.5 * wb and dy <= 0.75 * hb


def dentro(a, b) -> float:
    """Fracción del área de `a` que cae dentro de `b`."""
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    return ix * iy / ((a[2] - a[0]) * (a[3] - a[1]) or 1)


def decisiones(prop: dict, claude: dict | None) -> list[dict]:
    """Una decisión por caja: productos que cuenta, si queda por revisar y de dónde sale."""
    salida = []
    for c in prop["cajas"]:
        e, q = c["estado"], c["propuesta_imagen"]
        salida.append({"n": c["n"], "caja": c["caja"], "propuesta": q, "estado": e, "fuente": "cadena",
                       "productos": [q] if e in ("haleon", "duda") else [], "revisar": e in ("duda", "cerca"),
                       "contar": True})
    if not claude:
        return salida
    por_n = {d["n"]: d for d in salida}
    for n, v in claude["cajas"].items():
        d = por_n[int(n)]
        # Un UNK de Claude sobre una caja que la cadena ya rechazó queda rechazada: dos señales en contra (en la
        # tanda 2, 52 de 54 UNK eran no Haleon y ninguno Haleon). En una caja que la cadena aceptó, va al auditor.
        revisar = v["revisar"] and d["estado"] != "cerca"
        d.update(productos=v["productos"], revisar=revisar, fuente="claude", codigo=v["codigo"],
                 parte=v.get("parte", False))
    for v in claude["nuevas"]:
        contar = v["posicion"] in CUENTAN
        # Claude identifica y el detector ubica: si la caja de Claude es el mismo objeto que una caja del detector,
        # se usa la del detector (precisa). Si esa caja ya cuenta o ya se revisó con su recorte, manda el recorte
        # y no se cuenta dos veces; si es una gris sin revisar, pasa a Haleon con el código de Claude.
        iguales = [d for d in salida if d["n"] is not None and mismo_objeto(d["caja"], v["caja"])]
        if iguales:
            cercana = max(iguales, key=lambda d: iou(d["caja"], v["caja"]))
            revisada = cercana["productos"] or cercana["fuente"] == "claude" or cercana["estado"] in ("duda", "cerca")
            if contar and not revisada:
                cercana.update(productos=[v["codigo"]], revisar=False, fuente="claude", codigo=v["codigo"])
            continue
        if any(d["n"] is None and mismo_objeto(d["caja"], v["caja"]) for d in salida):
            continue  # Claude dio dos veces el mismo producto (por ejemplo, en la vista completa y en una parte)
        salida.append({"n": None, "caja": v["caja"], "propuesta": None, "estado": "nueva", "fuente": "claude",
                       "codigo": v["codigo"], "productos": [v["codigo"]] if contar else [], "revisar": False,
                       "contar": contar, "posicion": v["posicion"]})
    return juntar_partes(salida)


def juntar_partes(decs: list[dict]) -> list[dict]:
    """Las medias cajas vecinas del mismo producto (la cadena parte en dos una caja de lado) cuentan como uno."""
    partes = [d for d in decs if d.get("parte") and d["productos"]]
    cerca = lambda a, b: iou(  # noqa: E731  (cajas que se tocan, ampliadas un 15 % de su lado menor)
        [a[0] - 0.15 * min(a[2] - a[0], a[3] - a[1]), a[1] - 0.15 * min(a[2] - a[0], a[3] - a[1]),
         a[2] + 0.15 * min(a[2] - a[0], a[3] - a[1]), a[3] + 0.15 * min(a[2] - a[0], a[3] - a[1])], b) > 0
    grupo = {id(d): id(d) for d in partes}

    def raiz(x):
        while grupo[x] != x:
            x = grupo[x]
        return x
    for i, a in enumerate(partes):
        for b in partes[i + 1:]:
            if a["productos"][0] == b["productos"][0] and cerca(a["caja"], b["caja"]):
                grupo[raiz(id(b))] = raiz(id(a))
    vistos = set()
    for d in partes:
        r = raiz(id(d))
        if r in vistos:
            d.update(productos=[], parte_de=r)
        vistos.add(r)
    return decs


def foto_reducida(carpeta: Path, archivo: str):
    rgb, _ = abrir(carpeta / archivo)
    im = Image.fromarray(rgb)
    k = LADO / max(im.size)
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), k


def rotulo(d, x, y, texto, color):
    d.text((x + 3, y + 2), texto, fill=color, font=fuente(15), stroke_width=2, stroke_fill="black")


def panel(im, titulo, lineas_previas, tabla, resumen, leyenda, columna="Cadena"):
    alto = max(im.height, 220 + 32 * (len(tabla) + len(resumen) + len(leyenda) + len(lineas_previas) + 4))
    lienzo = Image.new("RGB", (im.width + PANEL, alto), "white")
    lienzo.paste(im, (0, 0))
    p = ImageDraw.Draw(lienzo)
    x0, y = im.width + 24, 20
    p.text((x0, y), titulo, fill="black", font=fuente(28))
    y += 42
    for linea in lineas_previas:
        p.text((x0, y), linea, fill=(90, 90, 90), font=fuente(16))
        y += 24
    y += 12
    if tabla:
        for dx, t in [(0, "Grupo"), (220, columna), (305, "Revisar"), (395, "Verdad"), (480, "Cumple D O P B")]:
            p.text((x0 + dx, y), t, fill="black", font=fuente(18))
        y += 28
        p.line([(x0, y), (x0 + PANEL - 50, y)], fill=(180, 180, 180), width=1)
        y += 8
        for f in tabla:
            p.text((x0, y), NOMBRES.get(f["grupo"], f["grupo"]), fill="black", font=fuente(18))
            p.text((x0 + 235, y), str(f["cadena"]), fill=(0, 120, 0) if f["cadena"] == f["verdad"] else (200, 0, 0),
                   font=fuente(18))
            p.text((x0 + 325, y), str(f["revisar"] or ""), fill=NARANJA, font=fuente(18))
            p.text((x0 + 410, y), str(f["verdad"]), fill="black", font=fuente(18))
            for i, (marca, igual) in enumerate(f["cumple"]):
                p.text((x0 + 482 + 30 * i, y), marca, fill=(60, 60, 60) if igual else (200, 0, 0), font=fuente(18))
            y += 30
        y += 14
    for linea in resumen:
        p.text((x0, y), linea, fill="black", font=fuente(17))
        y += 27
    y += 10
    for color, texto, grueso in leyenda:
        p.rectangle([x0, y + 4, x0 + 22, y + 22], outline=color, width=grueso)
        p.text((x0 + 32, y), texto, fill="black", font=fuente(17))
        y += 27
    return lienzo


def errores_frente_a_verdad(etiq: dict, decs: list[dict]):
    """Errores caja por caja frente a las etiquetas: (marcas para dibujar, conteo por tipo, Haleon encontradas)."""
    por_n = {d["n"]: d for d in decs if d["n"] is not None}
    nuevas = [d for d in decs if d["n"] is None]
    multiples = [d for d in decs if len(d["productos"]) >= 2]
    usadas, marcas, conteo, encontradas = set(), [], Counter(), 0
    # Una caja X de la verdad (media caja o dos juntas) que la cadena o Claude cuentan representa a los productos
    # Haleon de la verdad del mismo grupo que se solapan con ella, hasta el número de productos que cuenta.
    representa, tomadas = {}, set()
    for c in etiq["cajas"]:
        d = por_n.get(c["n"]) if c.get("origen") != "manual" else None
        if c["etiqueta"] != "X" or d is None or not d["productos"]:
            continue
        candidatas = [t for t in etiq["cajas"] if es_haleon(t["etiqueta"]) and t["n"] != c["n"] and t["n"] not in tomadas
                      and grupo_de(t["etiqueta"]) == GRUPO[d["productos"][0]]
                      and max(dentro(t["caja"], c["caja"]), dentro(c["caja"], t["caja"])) > 0.6]
        elegidas = candidatas[:len(d["productos"])]
        representa[c["n"]] = [t["n"] for t in elegidas]
        tomadas.update(t["n"] for t in elegidas)
    for c in etiq["cajas"]:
        e, h = c["etiqueta"], es_haleon(c["etiqueta"])
        d = por_n.get(c["n"]) if c.get("origen") != "manual" else None
        if d is not None and d["productos"]:
            q = d["productos"][0]
            if not h:
                if e == "X" and len(representa.get(c["n"], [])) == len(d["productos"]):
                    conteo["bien"] += 1
                    marcas.append((c["caja"], VERDE, 1, None))
                    continue
                tipo = {"X": "caja mal cortada (media caja o dos juntas)", "UNK": "ilegible"}.get(e, "no es Haleon")
                color = ROJO
            elif grupo_de(e) != GRUPO[q]:
                tipo, color = "otro grupo", ROJO
            elif e != q:
                tipo, color = "otra variante", AMARILLO
            else:
                conteo["bien"] += 1
                encontradas += 1
                marcas.append((c["caja"], VERDE, 1, None))
                continue
            encontradas += h
            marcas.append((c["caja"], color, 4, f"{q}→{e}"))
            conteo[tipo] += 1
        elif h:
            if c["n"] in tomadas:
                encontradas += 1
                conteo["representada por media caja o caja doble"] += 1
                marcas.append((c["caja"], VERDE, 2, None))
                continue
            nueva = max((x for x in nuevas if id(x) not in usadas and mismo_objeto(x["caja"], c["caja"])),
                        key=lambda x: iou(x["caja"], c["caja"]), default=None)
            if nueva and nueva["contar"]:
                usadas.add(id(nueva))
                encontradas += 1
                bien = grupo_de(nueva["codigo"]) == grupo_de(e)
                conteo["recuperada por Claude" if bien else "recuperada con otro grupo"] += 1
                marcas.append((c["caja"], CIAN if bien else ROJO, 4, f"+{nueva['codigo']}" + ("" if bien else f"→{e}")))
                continue
            if any(dentro(c["caja"], m["caja"]) > 0.6 for m in multiples):
                encontradas += 1
                conteo["recuperada por Claude (caja doble)"] += 1
                marcas.append((c["caja"], CIAN, 2, None))
                continue
            tipo = "sin caja del detector" if d is None else "rechazada"
            marcas.append((c["caja"], AZUL, 4, e + ("·" if d is None else "")))
            conteo[f"Haleon perdida ({tipo})"] += 1
    for d in nuevas:
        if d["contar"] and id(d) not in usadas:
            conteo["agregada por Claude sin Haleon en la verdad"] += 1
            marcas.append((d["caja"], ROJO, 4, f"+{d['codigo']}?"))
    return marcas, conteo, encontradas


def medir(etiq: dict, decs: list[dict], grupos_extra=()) -> dict:
    """Conteo por grupo, dictamen contra los mínimos y errores frente a las etiquetas de la foto.

    `grupos_extra` suma grupos a la tabla, para comparar dos corridas sobre el mismo conjunto de grupos."""
    cadena, revisar = Counter(), Counter()
    for x in decs:
        for p in x["productos"]:
            cadena[GRUPO[p]] += 1
        if x["revisar"]:
            revisar[GRUPO.get(x["productos"][0] if x["productos"] else x["propuesta"], "?")] += 1
    verdad = Counter(grupo_de(c["etiqueta"]) for c in etiq["cajas"] if es_haleon(c["etiqueta"]))
    orden = list(NOMBRES)
    grupos = sorted(set(cadena) | set(verdad) | set(grupos_extra), key=lambda g: orden.index(g) if g in orden else 99)
    tabla, dictamen, dictamen_igual = [], 0, 0
    for g in grupos:
        cumple = []
        for m in e6.MINIMOS.get(g, (None,) * 4):
            if m is None:
                cumple.append(("·", True))
                continue
            igual = (cadena[g] >= m) == (verdad[g] >= m)
            cumple.append((SI if cadena[g] >= m else NO, igual))
            dictamen += 1
            dictamen_igual += igual
        tabla.append({"grupo": g, "cadena": cadena[g], "revisar": revisar[g], "verdad": verdad[g], "cumple": cumple})
    marcas, errores, encontradas = errores_frente_a_verdad(etiq, decs)
    return {"tabla": tabla, "dictamen": dictamen, "dictamen_igual": dictamen_igual, "revisar": revisar,
            "exactos": sum(f["cadena"] == f["verdad"] for f in tabla), "grupos": len(tabla),
            "haleon": sum(verdad.values()), "encontradas": encontradas, "errores": errores, "marcas": marcas,
            "cuenta": sum(cadena.values()), "por_revisar": sum(revisar.values())}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("codigo", help="código de la foto en el lote (F20…)")
    parser.add_argument("--propuestas", default="propuestas-curada")
    parser.add_argument("--claude", action="store_true", help="aplica la revisión de revision_claude_lote.py")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    foto = {c: f for f, c in tandas["codigos"].items()}[args.codigo]
    tanda = next(t for t, fotos in tandas["tandas"].items() if foto in fotos)
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    prop = json.loads((base / args.propuestas / f"{foto}.json").read_text())
    etiq = json.loads((RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas" / f"{foto}.json").read_text())
    galeria = prop.get("galeria", {})
    if tanda in galeria.get("tandas", []):
        print(f"Aviso: la galería de {args.propuestas} incluye la {tanda}: la ficha no es honesta", file=sys.stderr)
    claude = None
    if args.claude:
        claude = json.loads((base / "claude" / args.codigo / "correcciones.json").read_text())
        if claude["propuestas"] != args.propuestas:
            raise SystemExit(f"La revisión de Claude se hizo sobre {claude['propuestas']}, no sobre {args.propuestas}")
    decs = decisiones(prop, claude)

    # --- ficha del auditor ---
    im, k = foto_reducida(carpeta, prop["archivo"])
    d = ImageDraw.Draw(im)
    for z in prop.get("zonas_propuestas", []):
        x1, y1, x2, y2 = (v * k for v in z["caja"])
        d.rectangle([x1, y1, x2, y2], outline=MAGENTA, width=3)
        d.text((x1 + 6, y1 + 4), f"riel {z['tipo']}", fill=MAGENTA, font=fuente(20), stroke_width=2,
               stroke_fill="white")
    for x in decs:
        x1, y1, x2, y2 = (v * k for v in x["caja"])
        if x["fuente"] == "claude":
            texto = "+".join(x["productos"]) or x.get("codigo", "NH")
            if x["n"] is None and not x["contar"]:
                d.rectangle([x1, y1, x2, y2], outline=CIAN, width=1)
                rotulo(d, x1, y1, f"{x['codigo']} fondo", CIAN)
            else:
                d.rectangle([x1, y1, x2, y2], outline=CIAN if x["productos"] else GRIS, width=3)
                rotulo(d, x1, y1, texto + ("?" if x["revisar"] else ""), CIAN if x["productos"] else GRIS)
        elif x["productos"] or x["revisar"]:
            color = VERDE if x["productos"] and not x["revisar"] else NARANJA
            d.rectangle([x1, y1, x2, y2], outline=color, width=3)
            rotulo(d, x1, y1, (x["productos"] or [x["propuesta"]])[0] + ("?" if x["revisar"] else ""), color)
        else:
            d.rectangle([x1, y1, x2, y2], outline=GRIS, width=1)

    m = medir(etiq, decs)
    tabla, dictamen, dictamen_igual, revisar = m["tabla"], m["dictamen"], m["dictamen_igual"], m["revisar"]

    # --- errores frente a las etiquetas revisadas ---
    im2, _ = foto_reducida(carpeta, prop["archivo"])
    d2 = ImageDraw.Draw(im2)
    marcas, errores, encontradas = m["marcas"], m["errores"], m["encontradas"]
    for caja, color, grueso, texto in marcas:
        x1, y1, x2, y2 = (v * k for v in caja)
        d2.rectangle([x1, y1, x2, y2], outline=color, width=grueso)
        if texto:
            rotulo(d2, x1, y1, texto, color)

    sufijo = "_claude" if claude else ""
    exactos, n_haleon = m["exactos"], m["haleon"]
    origen = (f"Cadena sin entrenar ({args.propuestas}): galería del banco"
              + (f" + {', '.join(galeria.get('tandas', []))}" + (" curada" if galeria.get("curada") else "")
                 if galeria.get("tandas") else ""))
    previas = [f"{carpeta.name} · {tanda} · foto {foto}", origen]
    if claude:
        previas.append(f"+ revisión de Claude Code ({', '.join(claude['modelo'])}, suscripción): "
                       f"{claude['recortes']} recortes y la región, {claude['duracion_s']:.0f} s")
    previas += ["Cajas visibles en toda la foto (sin apilados ni parados: E7)",
                "Verdad: etiquetas revisadas por Claude en el chat (falta validación humana)"]
    resumen = [f"Grupos con el conteo exacto: {exactos} de {len(tabla)}",
               f"Dictamen cumple/no cumple igual a la verdad: {dictamen_igual} de {dictamen}",
               f"Haleon encontradas: {encontradas} de {n_haleon}",
               f"Cajas por revisar: {sum(revisar.values())} de {len(prop['cajas'])}",
               "En rojo: conteo o dictamen distinto del de la verdad"]
    leyenda = [(VERDE, "Haleon aceptada por la cadena (código del producto)", 3),
               (NARANJA, "por revisar: duda o rechazo cercano (?)", 3), (GRIS, "rechazada: no Haleon", 1),
               (MAGENTA, "zona automática del riel (referencia)", 3)]
    if claude:
        leyenda.insert(2, (CIAN, "corregida o agregada por Claude (fondo: no cuenta)", 3))
    destino = base / "fichas"
    destino.mkdir(parents=True, exist_ok=True)
    titulo = f"Ficha {args.codigo}" + (" · cadena + Claude" if claude else "")
    panel(im, titulo, previas, tabla, resumen, leyenda, "Cuenta" if claude else "Cadena").save(
        destino / f"{args.codigo}_ficha{sufijo}.jpg", quality=88)
    lineas = [f"{t}: {n}" for t, n in errores.most_common() if t != "bien"]
    leyenda2 = [(VERDE, "contada y correcta", 1), (ROJO, "error que cambia el conteo: propuesta→verdad", 4),
                (AMARILLO, "otra variante del mismo grupo (no cambia el conteo)", 4),
                (AZUL, "Haleon perdida (· = el detector no la vio)", 4)]
    if claude:
        leyenda2.insert(1, (CIAN, "recuperada por Claude", 4))
    panel(im2, f"Errores {args.codigo}" + (" · cadena + Claude" if claude else ""),
          [f"Contadas correctas: {errores['bien']}"], [], lineas, leyenda2).save(
        destino / f"{args.codigo}_errores{sufijo}.jpg", quality=88)

    print(f"| Grupo | {'Cuenta' if claude else 'Cadena'} | Revisar | Verdad | Cumple D O P B |\n|---|---|---|---|---|")
    for f in tabla:
        print(f"| {NOMBRES.get(f['grupo'], f['grupo'])} | {f['cadena']} | {f['revisar'] or ''} | {f['verdad']} | "
              + " ".join(m if igual else f"**{m}**" for m, igual in f["cumple"]) + " |")
    print("\n" + "\n".join(resumen + [""] + lineas))
    print(f"\n{destino / f'{args.codigo}_ficha{sufijo}.jpg'}\n{destino / f'{args.codigo}_errores{sufijo}.jpg'}")


if __name__ == "__main__":
    main()
