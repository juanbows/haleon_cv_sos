"""E6a · conteo por grupo con la cadena completa (sin zona). Protocolo: docs/PRUEBAS_MODELO.md §5.

Cadena: cajas del detector → SigLIP2 congelado → 1-NN contra galería de otras visitas → rechazo
por similitud y duda por margen, con umbrales calibrados en validación anidada (nunca con la visita
de prueba). Se compara el conteo por foto y grupo con el conteo de las etiquetas verificadas.

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/e6_conteo.py
Escribe ml/.salidas/experimentos/e6/resultados.json.
"""
from collections import Counter, defaultdict

import numpy as np

import e1_identidad as e1
from banco import ETIQUETAS, SALIDAS, GRUPO, grupo_de, leer_json, escribir_json

SALIDA = SALIDAS / "e6"
CLAVE = "siglip2-b"
RECALL_RECHAZO = 0.95   # el umbral de similitud conserva el 95 % de las Haleon de calibración
COBERTURA = 0.80        # el 20 % de menor margen queda en duda
# Mínimos de caras, resto del país: Diamante, Oro, Plata, Bronce (PLANTEAMIENTO §2.8.3 y §2.8.10)
MINIMOS = {
    "dolex-verdes": (5, 5, 4, 2), "dolex-rojos": (3, 3, 2, 1), "voltaren": (2, 1, 1, 1),
    "advil-adultos": (6, 5, 3, 2), "advil-eyc": (3, 3, 3, 1), "ninos": (16, 6, 6, 4),
    "antigripales": (4, 3, 2, 2), "gripa-max": (3, 3, 2, 1), "advitabs": (3, 3, 2, 2),
    "scott": (5, 3, 2, None), "centrum": (6, 5, 4, 3), "sensodyne": (9, 9, 6, 4), "corega": (5, 4, 2, 1),
}
CATEGORIAS = ("diamante", "oro", "plata", "bronce")


def es_haleon(etiqueta: str) -> bool:
    g = grupo_de(etiqueta)
    return g is not None and g != "no-haleon"


def cargar_todas() -> list[dict]:
    cajas = []
    for ruta in sorted((ETIQUETAS / "cajas").glob("*.json")):
        d = leer_json(ruta)
        for c in d["cajas"]:
            cajas.append({"id": f"{d['foto']}:{c['n']}", "foto": d["foto"], "visita": d["visita"], "caja": c["caja"],
                          "etiqueta": c["etiqueta"], "grupo": grupo_de(c["etiqueta"]),
                          "manual": c.get("origen") == "manual", "fondo": c.get("fondo"),
                          "nivel": c.get("nivel"), "parado": c.get("parado")})
    return cajas


def embeddings(cajas: list[dict]) -> dict[str, np.ndarray]:
    """Reusa los de E1 y calcula solo los que faltan (cajas X y UNK)."""
    vecs = dict(np.load(e1.SALIDA / f"embeddings_{CLAVE}.npz"))
    cache = SALIDA / f"embeddings_{CLAVE}_extra.npz"
    if cache.exists():
        vecs.update(dict(np.load(cache)))
    faltan = [c for c in cajas if c["id"] not in vecs]
    if faltan:
        print(f"calculando {len(faltan)} embeddings nuevos", flush=True)
        nuevos = _embeber(e1.recortes(faltan))
        anteriores = dict(np.load(cache)) if cache.exists() else {}
        anteriores.update(nuevos)
        np.savez(cache, **anteriores)
        vecs.update(nuevos)
    return vecs


def _embeber(imagenes):
    import torch
    from transformers import AutoImageProcessor, AutoModel
    procesador = AutoImageProcessor.from_pretrained(e1.MODELOS[CLAVE])
    modelo = AutoModel.from_pretrained(e1.MODELOS[CLAVE]).eval()
    ids, salida = list(imagenes), {}
    with torch.inference_mode():
        for i in range(0, len(ids), 32):
            lote = [imagenes[k] for k in ids[i:i + 32]]
            x = procesador(images=lote, return_tensors="pt", do_resize=False)["pixel_values"]
            v = modelo.get_image_features(pixel_values=x)
            v = torch.nn.functional.normalize(getattr(v, "pooler_output", v), dim=-1).numpy()
            salida.update(zip(ids[i:i + 32], v))
    return salida


class Galeria:
    def __init__(self, cajas, vecs, excluir: set[str]):
        sel = [c for c in cajas if c["visita"] not in excluir and c["etiqueta"] in GRUPO and es_haleon(c["etiqueta"])]
        self.vec = np.stack([vecs[c["id"]] for c in sel])
        self.productos = sorted({c["etiqueta"] for c in sel})
        idx = {p: i for i, p in enumerate(self.productos)}
        self.columna = np.array([idx[c["etiqueta"]] for c in sel])

    def clasificar(self, q: np.ndarray, por_grupo: bool = False):
        """Para una matriz de consultas: producto, similitud máxima y margen.

        El margen es la distancia al segundo producto, o con por_grupo=True al mejor producto de OTRO grupo:
        dudar entre dos productos del mismo grupo no cambia el conteo (PRUEBAS_MODELO §8.10).
        """
        sim = q @ self.vec.T
        por_producto = np.full((len(q), len(self.productos)), -1.0)
        for j in range(len(self.productos)):
            por_producto[:, j] = sim[:, self.columna == j].max(axis=1)
        mejor = por_producto.argmax(axis=1)
        if por_grupo:
            grupos = np.array([GRUPO[p] for p in self.productos])
            otro = np.where(grupos[None, :] != grupos[mejor][:, None], por_producto, -1.0).max(axis=1)
            margen = por_producto.max(axis=1) - otro
        else:
            orden = np.sort(por_producto, axis=1)
            margen = orden[:, -1] - (orden[:, -2] if por_producto.shape[1] > 1 else -1.0)
        return [self.productos[j] for j in mejor], sim.max(axis=1), margen


def calibrar(cajas, vecs, v: str, por_grupo: bool = False, cobertura: float = COBERTURA) -> tuple[float, float]:
    """Umbrales con las otras visitas, sin mirar la visita de prueba v (validación anidada)."""
    sims, margenes = [], []
    for w in sorted({c["visita"] for c in cajas} - {v}):
        consultas = [c for c in cajas if c["visita"] == w and not c["manual"] and es_haleon(c["etiqueta"])]
        if not consultas:
            continue
        _, s, m = Galeria(cajas, vecs, {v, w}).clasificar(np.stack([vecs[c["id"]] for c in consultas]), por_grupo)
        sims.extend(s)
        margenes.extend(m)
    return float(np.quantile(sims, 1 - RECALL_RECHAZO)), float(np.quantile(margenes, 1 - cobertura))


def correr(cajas, vecs, por_grupo: bool = False, cobertura: float = COBERTURA) -> list[dict]:
    """Decisiones de la cadena. Por defecto, la política de E6a (margen de producto, 20 % en duda)."""
    decisiones = []
    for v in sorted({c["visita"] for c in cajas}):
        umbral_sim, umbral_margen = calibrar(cajas, vecs, v, por_grupo, cobertura)
        detectadas = [c for c in cajas if c["visita"] == v and not c["manual"]]
        prod, s, m = Galeria(cajas, vecs, {v}).clasificar(np.stack([vecs[c["id"]] for c in detectadas]), por_grupo)
        for c, p, si, ma in zip(detectadas, prod, s, m):
            aceptada = si >= umbral_sim
            decisiones.append({**{k: c[k] for k in ("id", "foto", "visita", "etiqueta", "grupo")},
                               "aceptada": bool(aceptada), "pred": p if aceptada else None,
                               "grupo_pred": GRUPO[p] if aceptada else None,
                               "duda": bool(aceptada and ma < umbral_margen),
                               "similitud": round(float(si), 4), "margen": round(float(ma), 4),
                               "umbral_sim": round(umbral_sim, 4), "umbral_margen": round(umbral_margen, 4)})
    return decisiones


def conteos(cajas, decisiones, con_revision: bool):
    verdad, pred = Counter(), Counter()
    for c in cajas:
        if es_haleon(c["etiqueta"]):
            verdad[(c["foto"], c["grupo"])] += 1
    for d in decisiones:
        if d["etiqueta"] == "UNK":
            continue  # indiferente
        if con_revision and d["duda"]:
            if es_haleon(d["etiqueta"]):
                pred[(d["foto"], d["grupo"])] += 1  # el auditor la corrige
            continue
        if d["aceptada"]:
            pred[(d["foto"], d["grupo_pred"])] += 1
    return verdad, pred


def metricas(verdad, pred, excluir=("today",)) -> dict:
    celdas = [k for k in set(verdad) | set(pred) if k[1] not in excluir]
    exactas = sum(verdad[k] == pred[k] for k in celdas)
    errores = [abs(verdad[k] - pred[k]) for k in celdas]
    dictamen = []
    for k in celdas:
        if k[1] in MINIMOS:
            for minimo in MINIMOS[k[1]]:
                if minimo is not None:
                    dictamen.append((verdad[k] >= minimo) == (pred[k] >= minimo))
    peores = sorted(celdas, key=lambda k: (-abs(verdad[k] - pred[k]), k))[:10]  # empates en orden fijo
    return {"celdas": len(celdas), "exactas": exactas, "pct_exactas": round(exactas / len(celdas), 4),
            "error_absoluto_medio": round(float(np.mean(errores)), 3),
            "dictamen_coincide": round(float(np.mean(dictamen)), 4), "dictamen_comparaciones": len(dictamen),
            "peores": [f"{f} {g}: verdad {verdad[(f, g)]}, cadena {pred[(f, g)]}" for f, g in peores]}


def desglose(cajas, decisiones) -> dict:
    return {
        "omitidas_por_detector": sum(1 for c in cajas if c["manual"] and es_haleon(c["etiqueta"])),
        "haleon_rechazadas": sum(1 for d in decisiones if es_haleon(d["etiqueta"]) and not d["aceptada"]),
        "haleon_grupo_equivocado": sum(1 for d in decisiones if es_haleon(d["etiqueta"]) and d["aceptada"]
                                       and d["grupo_pred"] != d["grupo"]),
        "nh_aceptadas": sum(1 for d in decisiones if d["etiqueta"] == "NH" and d["aceptada"]),
        "x_aceptadas": sum(1 for d in decisiones if d["etiqueta"] == "X" and d["aceptada"]),
        "unk_aceptadas": sum(1 for d in decisiones if d["etiqueta"] == "UNK" and d["aceptada"]),
        "aceptadas": sum(d["aceptada"] for d in decisiones if d["etiqueta"] != "UNK"),
        "en_duda": sum(d["duda"] for d in decisiones if d["etiqueta"] != "UNK"),
        "errores_atrapados_por_duda": sum(1 for d in decisiones if d["duda"] and d["etiqueta"] != "UNK" and
                                          (not es_haleon(d["etiqueta"]) or d["grupo_pred"] != d["grupo"])),
        "errores_sin_atrapar": sum(1 for d in decisiones if d["aceptada"] and not d["duda"] and d["etiqueta"] != "UNK"
                                   and (not es_haleon(d["etiqueta"]) or d["grupo_pred"] != d["grupo"])),
    }


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    cajas = cargar_todas()
    vecs = embeddings(cajas)
    decisiones = correr(cajas, vecs)
    resultado = {"protocolo": "docs/PRUEBAS_MODELO.md §5", "desglose": desglose(cajas, decisiones)}
    for nombre, revision in (("automatico", False), ("con_revision", True)):
        verdad, pred = conteos(cajas, decisiones, revision)
        resultado[nombre] = metricas(verdad, pred)
        resultado[f"{nombre}_today"] = metricas(verdad, pred, excluir=tuple(g for g in MINIMOS) + ("otro-haleon",))
    d = resultado["desglose"]
    resultado["carga_revision"] = round(d["en_duda"] / max(1, d["aceptadas"]), 4)
    resultado["umbrales"] = sorted({(x["visita"], x["umbral_sim"], x["umbral_margen"]) for x in decisiones})
    escribir_json(SALIDA / "resultados.json", resultado)
    escribir_json(SALIDA / "decisiones.json", decisiones)
    import json
    print(json.dumps(resultado, ensure_ascii=False, indent=1))
    print("E6a terminó", flush=True)


if __name__ == "__main__":
    main()
