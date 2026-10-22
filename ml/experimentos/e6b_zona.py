"""E6b · conteo dentro de la zona del riel. Protocolo: docs/PRUEBAS_MODELO.md §6.

E6b-1 cuenta dentro de las zonas marcadas a mano (datos/etiquetas/zonas.json).
E6b-2 cuenta dentro de zonas encontradas por la cadena: OCR de la frase del riel + cajas del detector.
La cadena (detector → SigLIP2 → rechazo y duda) y sus umbrales son los de E6a (e6_conteo.py).

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/e6b_zona.py
Escribe ml/.salidas/experimentos/e6b/{resultados.json, zonas_auto_<foto>.jpg}.
"""
import json
from collections import Counter, defaultdict

import numpy as np
from PIL import Image, ImageDraw

import e6_conteo as e6
from banco import ETIQUETAS, SALIDAS, leer_json, escribir_json  # agrega ml/prueba_cpu a la ruta
import catalogo  # noqa: E402  (ml/prueba_cpu/catalogo.py: frases de riel)

SALIDA = SALIDAS / "e6b"
CERCA_DEL_UMBRAL = 0.03
OCR = SALIDAS.parent / "prueba_cpu" / "resultados.json"


def dentro(caja, zona) -> bool:
    cx, cy = (caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2
    return zona[0] <= cx <= zona[2] and zona[1] <= cy <= zona[3]


def en_alguna(caja, zonas) -> bool:
    return any(dentro(caja, z) for z in zonas)


def iou(a, b) -> float:
    x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, x2 - x1) * max(0, y2 - y1)
    area = lambda c: (c[2] - c[0]) * (c[3] - c[1])  # noqa: E731
    return inter / (area(a) + area(b) - inter + 1e-9)


# ---------- E6b-2: zonas automáticas ----------

def filas_de_riel(lineas: list[dict], ancho: int) -> list[dict]:
    hallados = catalogo.rieles_en(lineas, ancho, catalogo.RIELES_HALEON)
    filas = []
    for tipo, lista in hallados.items():
        for h in sorted(lista, key=lambda h: (h["caja"][1] + h["caja"][3]) / 2):
            x1, y1, x2, y2 = h["caja"]
            alto = y2 - y1
            for f in filas:
                if f["tipo"] == tipo and abs((f["y1"] + f["y2"]) / 2 - (y1 + y2) / 2) < 2 * max(alto, f["alto"]):
                    f.update(xa=min(f["xa"], x1), xb=max(f["xb"], x2), y1=min(f["y1"], y1), y2=max(f["y2"], y2),
                             alto=max(f["alto"], alto))
                    break
            else:
                filas.append({"tipo": tipo, "xa": x1, "xb": x2, "y1": y1, "y2": y2, "alto": alto})
    return filas


def zonas_automaticas(foto: str, cajas_det: list[dict], lineas: list[dict], ancho: int) -> list[dict]:
    if not cajas_det:
        return []
    c = np.array([d["caja"] for d in cajas_det])
    hm, wm = np.median(c[:, 3] - c[:, 1]), np.median(c[:, 2] - c[:, 0])
    filas = filas_de_riel(lineas, ancho)
    zonas = []
    for f in filas:
        base = c[(c[:, 3] >= f["y1"] - 0.5 * hm) & (c[:, 3] <= f["y2"] + 0.2 * hm)]
        centros = (base[:, 0] + base[:, 2]) / 2
        semilla = base[(centros >= f["xa"]) & (centros <= f["xb"])]
        x1, x2 = f["xa"], f["xb"]
        if len(semilla):
            x1, x2 = min(x1, semilla[:, 0].min()), max(x2, semilla[:, 2].max())
            cambio = True
            while cambio:
                cambio = False
                for b in base:
                    # a menos de 0,5·Wm del tramo, incluidas las que se superponen con él (distancia ≤ 0)
                    cerca = b[0] < x2 + 0.5 * wm and b[2] > x1 - 0.5 * wm
                    if cerca and (b[0] < x1 or b[2] > x2):
                        x1, x2, cambio = min(x1, b[0]), max(x2, b[2]), True
        alto_base = np.median(base[:, 3] - base[:, 1]) if len(base) else hm
        arriba = [g["y2"] for g in filas if g is not f and g["y2"] < f["y1"] and g["xb"] > x1 and g["xa"] < x2]
        y1 = max(arriba) if arriba else f["y1"] - 2.5 * alto_base
        zonas.append({"tipo": f["tipo"], "caja": [float(x1), float(max(0, y1)), float(x2), float(f["y2"])]})
    return zonas


# ---------- Conteo e intrusos ----------

def evaluar(cajas, decisiones, zonas_verdad, zonas_cadena=None) -> dict:
    """La verdad se cuenta siempre en las zonas marcadas a mano; la cadena, en sus zonas (o en las mismas)."""
    zonas_cadena = zonas_verdad if zonas_cadena is None else zonas_cadena
    por_id = {d["id"]: d for d in decisiones}
    verdad, auto, revisada = Counter(), Counter(), Counter()
    revision = cajas_zona = 0
    intrusos_v = alertas = aciertos = falsas_x = 0
    for c in cajas:
        if c["etiqueta"] == "UNK":
            continue
        en_verdad = en_alguna(c["caja"], zonas_verdad.get(c["foto"], []))
        en_cadena = en_alguna(c["caja"], zonas_cadena.get(c["foto"], []))
        clave = lambda g: (c["foto"], g)  # noqa: E731
        if en_verdad and e6.es_haleon(c["etiqueta"]):
            verdad[clave(c["grupo"])] += 1
        if en_verdad and not c["manual"] and c["etiqueta"] == "NH":
            intrusos_v += 1
        if c["manual"] or not en_cadena:
            continue
        d = por_id[c["id"]]
        cajas_zona += 1
        cerca = not d["aceptada"] and d["similitud"] >= d["umbral_sim"] - CERCA_DEL_UMBRAL
        a_revision = d["duda"] or cerca
        revision += a_revision
        if d["aceptada"]:
            auto[clave(d["grupo_pred"])] += 1
        if a_revision:
            if e6.es_haleon(c["etiqueta"]):
                revisada[clave(c["grupo"])] += 1
        elif d["aceptada"]:
            revisada[clave(d["grupo_pred"])] += 1
        # intrusos: alerta = caja de la zona de la cadena rechazada; acierta si es NH dentro de una zona de verdad
        if not d["aceptada"]:
            alertas += 1
            aciertos += c["etiqueta"] == "NH" and en_verdad
            falsas_x += c["etiqueta"] == "X"
    return {
        "automatico": e6.metricas(verdad, auto),
        "con_revision": e6.metricas(verdad, revisada),
        "today_automatico": e6.metricas(verdad, auto, excluir=tuple(e6.MINIMOS) + ("otro-haleon",)),
        "carga_revision": round(revision / max(1, cajas_zona), 4), "cajas_en_zona": cajas_zona,
        "intrusos": {"verdaderos": intrusos_v, "alertas": alertas, "alertas_correctas": aciertos,
                     "alertas_por_x": falsas_x,
                     "recall": round(aciertos / max(1, intrusos_v), 4),
                     "precision": round(aciertos / max(1, alertas), 4)},
    }


def dibujar(foto, zonas_verdad, zonas_auto) -> None:
    mapa = SALIDAS / "candidatos" / f"{foto}_mapa.jpg"
    im = Image.open(mapa).convert("RGB")
    cajas = leer_json(ETIQUETAS / "cajas" / f"{foto}.json")
    k = 2000 / max(cajas["ancho"], cajas["alto"])
    d = ImageDraw.Draw(im)
    for z in zonas_verdad:
        d.rectangle([v * k for v in z], outline=(255, 0, 255), width=5)
    for z in zonas_auto:
        d.rectangle([v * k for v in z["caja"]], outline=(0, 200, 255), width=5)
        d.text((z["caja"][0] * k + 8, z["caja"][3] * k - 30), z["tipo"], fill=(0, 200, 255))
    im.thumbnail((1000, 1000))
    im.save(SALIDA / f"zonas_auto_{foto}.jpg", quality=85)


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    cajas = e6.cargar_todas()
    vecs = e6.embeddings(cajas)
    decisiones = e6.correr(cajas, vecs)
    verdad_zonas = {f: [z["caja"] for z in zs] for f, zs in leer_json(ETIQUETAS / "zonas.json")["fotos"].items()}
    r1 = evaluar(cajas, decisiones, verdad_zonas)

    ocr = {r["foto"]: r for r in json.loads(OCR.read_text())}
    auto, emparejadas, falsas, detalle = {}, 0, 0, []
    for foto, zonas_v in verdad_zonas.items():
        det = [c for c in cajas if c["foto"] == foto and not c["manual"]]
        za = zonas_automaticas(foto, det, ocr[foto]["lineas"], ocr[foto]["ancho"])
        auto[foto] = [z["caja"] for z in za]
        for zv in zonas_v:
            mejor = max((iou(zv, z["caja"]) for z in za), default=0.0)
            emparejadas += mejor >= 0.5
            detalle.append(f"{foto}: zona de verdad, mejor IoU {mejor:.2f}")
        for z in za:
            if max((iou(z["caja"], zv) for zv in zonas_v), default=0.0) < 0.3:
                falsas += 1
                detalle.append(f"{foto}: zona automática falsa ({z['tipo']})")
        dibujar(foto, zonas_v, za)
    r2 = evaluar(cajas, decisiones, verdad_zonas, auto)
    total_v = sum(len(z) for z in verdad_zonas.values())
    r2["zonas"] = {"verdad": total_v, "encontradas_iou50": emparejadas, "falsas": falsas,
                   "pct_encontradas": round(emparejadas / total_v, 4), "detalle": detalle}
    resultado = {"protocolo": "docs/PRUEBAS_MODELO.md §6", "e6b1_zona_manual": r1, "e6b2_zona_automatica": r2}
    escribir_json(SALIDA / "resultados.json", resultado)
    print(json.dumps(resultado, ensure_ascii=False, indent=1))
    print("E6b terminó", flush=True)


if __name__ == "__main__":
    main()
