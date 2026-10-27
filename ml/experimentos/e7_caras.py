"""E7 · caras válidas por grupo. Protocolo y criterios: docs/PRUEBAS_MODELO.md §9.

Verdad: las cajas Haleon de las zonas con su estructura marcada a mano (nivel, parado, fondo).
Cadena: las cajas del detector con la identidad de E6a y la estructura deducida por geometría.
Reglas: OTC con evaluarCaja del motor de la app (web/scripts/evaluar-cajas.ts); Cuidado Oral aquí
(toda caja visible cuenta salvo el fondo; Corega parada cuenta y se marca). Today queda fuera.

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/e7_caras.py
Escribe ml/.salidas/experimentos/e7/resultados.json.
"""
import json
import subprocess
from collections import Counter, defaultdict

import numpy as np

import e6_conteo as e6
import e6b_zona as e6b
from banco import ETIQUETAS, GRUPO, RAIZ, SALIDAS, escribir_json, grupo_de, leer_json

SALIDA = SALIDAS / "e7"
CATEGORIAS = ("diamante", "oro", "plata", "bronce")
# Geometría (fijada en §9.1)
APOYO = 0.25        # el borde inferior de la apilada queda a menos de 0,25·H del borde superior de la de abajo
ALTO_MINIMO = 0.7   # una apilada muestra al menos el 70 % del alto típico de su producto
SOLAPE = 0.5        # misma columna: solape horizontal ≥ 50 % del ancho menor
PARADO = 1.6        # parado: alto/ancho ≥ 1,6 veces la mediana del producto en la galería
# Exploratorio (§9.4, elegido después de ver los errores): base de la repisa como recta, no horizontal
BASE_INCLINADA = False
# SKU del motor (web/src/domain/tipos.ts). Una etiqueta de grupo cuenta con el producto más restrictivo.
SKU_MOTOR = {"RA", "AV", "AG", "FO", "GM", "DG", "BB", "N2", "N2C", "N7", "UL", "EC", "MX", "FE", "GR", "GX",
             "CH", "AT", "VO", "SC", "CE", "CUBO_AT", "CUBO_GX", "EXH_EC", "TE"}
RESTRICTIVO = {"dolex-verdes": "RA", "dolex-rojos": "FO", "antigripales": "GM", "ninos": "N2",
               "advil-adultos": "UL", "advil-eyc": "EC", "gripa-max": "GX", "advitabs": "AT", "voltaren": "VO",
               "scott": "SC", "centrum": "CE", "sensodyne": "SD_PC", "corega": "CG_CR"}
CUIDADO_ORAL = {"sensodyne", "corega"}


def producto(etiqueta: str) -> str:
    return RESTRICTIVO.get(etiqueta[2:], etiqueta) if etiqueta.startswith("G:") else etiqueta


def caja_alto(c):
    return c[3] - c[1]


def solapan(a, b) -> bool:
    inter = min(a[2], b[2]) - max(a[0], b[0])
    return inter >= SOLAPE * min(a[2] - a[0], b[2] - b[0])


def aspecto_galeria(cajas) -> dict:
    """Mediana de alto/ancho por producto y visita, para excluir la visita propia al usarla."""
    por = defaultdict(list)
    for c in cajas:
        if c["etiqueta"] in GRUPO and e6.es_haleon(c["etiqueta"]):
            x1, y1, x2, y2 = c["caja"]
            por[c["etiqueta"]].append((c["visita"], (y2 - y1) / max(1.0, x2 - x1)))
    return por


def estructura(zona_cajas, productos, referencia, galeria, visita) -> dict:
    """Nivel (0, 1, 2…, o None = fondo) y parado de cada caja de una zona, por geometría (§9.1)."""
    if referencia:
        alto_ref = float(np.median([caja_alto(r) for r in referencia]))
        base = float(np.percentile([r[3] for r in referencia], 75))
    else:
        alto_ref = float(np.median([caja_alto(c["caja"]) for c in zona_cajas]))
        base = max(c["caja"][3] for c in zona_cajas)
    base_en = lambda x: base  # noqa: E731
    if BASE_INCLINADA and len(referencia) >= 3:
        base_en = recta_de_base([((r[0] + r[2]) / 2, r[3]) for r in referencia], alto_ref)
    nivel = {c["id"]: 0 for c in zona_cajas
             if c["caja"][3] >= base_en((c["caja"][0] + c["caja"][2]) / 2) - e6b.FRENTE_ALTURA * alto_ref}
    altos = defaultdict(list)
    for c in zona_cajas:
        if c["id"] in nivel and productos.get(c["id"]):
            altos[productos[c["id"]]].append(caja_alto(c["caja"]))
    tipico = {p: float(np.median(v)) for p, v in altos.items()}
    resto = sorted((c for c in zona_cajas if c["id"] not in nivel), key=lambda c: -c["caja"][3])
    cambio = True
    while cambio:
        cambio = False
        for c in resto:
            if c["id"] in nivel:
                continue
            alto = caja_alto(c["caja"])
            if alto < ALTO_MINIMO * tipico.get(productos.get(c["id"]), alto_ref):
                continue
            for s in zona_cajas:
                if s["id"] in nivel and solapan(c["caja"], s["caja"]) and abs(c["caja"][3] - s["caja"][1]) < APOYO * alto_ref:
                    nivel[c["id"]] = nivel[s["id"]] + 1
                    cambio = True
                    break
    salida = {}
    for c in zona_cajas:
        p = productos.get(c["id"])
        x1, y1, x2, y2 = c["caja"]
        normal = [a for v, a in galeria.get(p, []) if v != visita]
        parado = bool(normal) and (y2 - y1) / max(1.0, x2 - x1) >= PARADO * float(np.median(normal))
        salida[c["id"]] = {"nivel": nivel.get(c["id"]), "parado": parado}
    return salida


def recta_de_base(puntos, alto_ref):
    """Recta por los bordes inferiores de la primera fila: se ajusta y se descartan los puntos muy por
    encima de ella (apiladas, fondo), tres veces."""
    x = np.array([p[0] for p in puntos])
    y = np.array([p[1] for p in puntos])
    usar = np.ones(len(x), bool)
    for _ in range(3):
        if usar.sum() < 2 or np.ptp(x[usar]) == 0:
            break
        a, b = np.polyfit(x[usar], y[usar], 1)
        usar = y >= a * x + b - 0.2 * alto_ref
    if usar.sum() < 2 or np.ptp(x[usar]) == 0:
        base = float(np.percentile(y, 75))
        return lambda _x: base
    a, b = np.polyfit(x[usar], y[usar], 1)
    return lambda xx: a * xx + b


def evaluar_motor(entradas: list[dict]) -> list[dict]:
    """Llama a evaluarCaja del motor de la app con todas las cajas OTC de una vez."""
    r = subprocess.run(["npx", "tsx", "scripts/evaluar-cajas.ts"], cwd=RAIZ / "web", input=json.dumps(entradas),
                       capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def caras_validas(cajas_eval: list[dict]) -> dict:
    """{(id, categoría): (cuenta, motivo)} para cajas {id, sku, nivel (None = fondo), parado}."""
    resultado, otc = {}, []
    for c in cajas_eval:
        grupo = GRUPO.get(c["sku"])
        for cat in CATEGORIAS:
            if c["nivel"] is None:
                resultado[(c["id"], cat)] = (False, "fondo")
            elif grupo in CUIDADO_ORAL:
                marca = "corega-parada" if grupo == "corega" and c["parado"] else "cara"
                resultado[(c["id"], cat)] = (True, marca)
            elif c["sku"] in SKU_MOTOR:
                otc.append({"id": f"{c['id']}|{cat}", "sku": c["sku"], "nivel": c["nivel"], "parado": c["parado"],
                            "categoria": cat})
            else:
                resultado[(c["id"], cat)] = (False, "otro-haleon")
    for r in evaluar_motor(otc) if otc else []:
        caja, cat = r["id"].rsplit("|", 1)
        resultado[(caja, cat)] = (r["cuenta"], r["motivo"])
    return resultado


def conteo(cajas_eval, validas) -> Counter:
    total = Counter()
    for c in cajas_eval:
        for cat in CATEGORIAS:
            if validas[(c["id"], cat)][0]:
                total[(c["foto"], GRUPO[c["sku"]], cat)] += 1
    return total


def metricas(verdad: Counter, pred: Counter) -> dict:
    celdas = [k for k in set(verdad) | set(pred) if k[1] in e6.MINIMOS]
    exactas = sum(verdad[k] == pred[k] for k in celdas)
    dictamen = []
    for k in celdas:
        minimo = e6.MINIMOS[k[1]][CATEGORIAS.index(k[2])]
        if minimo is not None:
            dictamen.append((verdad[k] >= minimo) == (pred[k] >= minimo))
    return {"celdas": len(celdas), "pct_exactas": round(exactas / max(1, len(celdas)), 4),
            "error_absoluto_medio": round(float(np.mean([abs(verdad[k] - pred[k]) for k in celdas])), 3),
            "dictamen_coincide": round(float(np.mean(dictamen)), 4), "dictamen_comparaciones": len(dictamen)}


def correr() -> dict:
    cajas = e6.cargar_todas()
    decisiones = {d["id"]: d for d in e6.correr(cajas, e6.embeddings(cajas))}
    zonas = {f: [z for z in zs if z["tipo"] != "today"] for f, zs in leer_json(ETIQUETAS / "zonas.json")["fotos"].items()}
    galeria = aspecto_galeria(cajas)
    por_id = {c["id"]: c for c in cajas}

    # Verdad: cajas Haleon (sin Today) en las zonas, con su estructura marcada
    verdad_eval = []
    for c in cajas:
        zs = [z["caja"] for z in zonas.get(c["foto"], [])]
        if c["etiqueta"] == "UNK" or not e6.es_haleon(c["etiqueta"]) or not e6b.en_alguna(c["caja"], zs):
            continue
        if grupo_de(c["etiqueta"]) in ("today", "otro-haleon"):
            continue
        verdad_eval.append({"id": c["id"], "foto": c["foto"], "sku": producto(c["etiqueta"]),
                            "nivel": None if c.get("fondo") else c.get("nivel") or 0, "parado": bool(c.get("parado"))})

    # Cadena: estructura por geometría sobre las cajas del detector de cada zona; identidad de E6a
    lecturas = {}
    for revision in (False, True):
        cadena_eval, estructura_cadena = [], {}
        for foto, zs in zonas.items():
            for i, z in enumerate(zs):
                zona_cajas = [c for c in cajas if c["foto"] == foto and not c["manual"] and e6b.dentro(c["caja"], z["caja"])]
                if not zona_cajas:
                    continue
                productos, haleon = {}, []
                for c in zona_cajas:
                    d = decisiones[c["id"]]
                    cerca = not d["aceptada"] and d["similitud"] >= d["umbral_sim"] - e6b.CERCA_DEL_UMBRAL
                    if revision and (d["duda"] or cerca):
                        p = producto(c["etiqueta"]) if e6.es_haleon(c["etiqueta"]) and c["etiqueta"] != "UNK" else None
                    else:
                        p = d["pred"] if d["aceptada"] else None
                    productos[c["id"]] = p
                    if p:
                        haleon.append(c)
                referencia = [c["caja"] for c in haleon]
                est = estructura(zona_cajas, productos, referencia, galeria, zona_cajas[0]["visita"])
                estructura_cadena.update(est)
                for c in haleon:
                    g = GRUPO.get(productos[c["id"]])
                    if g in ("today", "otro-haleon") or c["etiqueta"] == "UNK":
                        continue
                    cadena_eval.append({"id": c["id"], "foto": foto, "sku": productos[c["id"]], **est[c["id"]]})
        lecturas["con_revision" if revision else "automatico"] = (cadena_eval, estructura_cadena)

    validas_verdad = caras_validas(verdad_eval)
    verdad = conteo(verdad_eval, validas_verdad)
    resultado = {"protocolo": "docs/PRUEBAS_MODELO.md §9"}
    for nombre, (cadena_eval, est) in lecturas.items():
        validas = caras_validas(cadena_eval)
        resultado[nombre] = metricas(verdad, conteo(cadena_eval, validas))
        # Línea base: cajas visibles de la cadena (sin reglas) frente a la verdad de caras válidas
        visibles = Counter()
        for c in cadena_eval:
            for cat in CATEGORIAS:
                visibles[(c["foto"], GRUPO[c["sku"]], cat)] += 1
        resultado[f"{nombre}_cajas_visibles"] = metricas(verdad, visibles)

    # Estructura por caja: cajas del detector que son Haleon en la verdad
    _, est = lecturas["automatico"]
    clase = lambda n: "fondo" if n is None else ("nivel 0" if n == 0 else "apilada")  # noqa: E731
    confusion, parado_ok, n = Counter(), 0, 0
    for v in verdad_eval:
        if por_id[v["id"]]["manual"] or v["id"] not in est:
            continue
        confusion[(clase(v["nivel"]), clase(est[v["id"]]["nivel"]))] += 1
        parado_ok += v["parado"] == est[v["id"]]["parado"]
        n += 1
    resultado["estructura"] = {
        "cajas": n, "clase_exacta": round(sum(x for (a, b), x in confusion.items() if a == b) / max(1, n), 4),
        "parado_exacto": round(parado_ok / max(1, n), 4),
        "confusion": {f"{a} → {b}": x for (a, b), x in sorted(confusion.items())}}
    # Cuánto cambian las reglas la verdad: cajas visibles de la verdad frente a caras válidas de la verdad
    visibles_verdad = Counter()
    for v in verdad_eval:
        for cat in CATEGORIAS:
            visibles_verdad[(v["foto"], GRUPO[v["sku"]], cat)] += 1
    resultado["efecto_de_las_reglas_en_la_verdad"] = metricas(verdad, visibles_verdad)
    resultado["motivos_verdad"] = dict(Counter(m for (_, cat), (cuenta, m) in validas_verdad.items()
                                               if cat == "oro" and not cuenta))
    return resultado


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    global BASE_INCLINADA
    resultado = correr()  # la corrida registrada: base horizontal, como fijó el protocolo
    BASE_INCLINADA = True
    exploratorio = correr()
    BASE_INCLINADA = False
    resultado["exploratorio_base_inclinada"] = {
        "nota": "elegido después de ver los errores (§9.4); se confirma con las fotos de la campaña",
        **{k: exploratorio[k] for k in ("automatico", "con_revision", "estructura")}}
    escribir_json(SALIDA / "resultados.json", resultado)
    print(json.dumps(resultado, ensure_ascii=False, indent=1))
    print("E7 terminó", flush=True)


if __name__ == "__main__":
    main()
