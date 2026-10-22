"""E1 · identidad sin entrenar, y E2 · fusión con el texto. Protocolo: docs/PRUEBAS_MODELO.md §2.

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/e1_identidad.py
Escribe ml/.salidas/experimentos/e1/{embeddings_*.npz, resultados.json, resumen.md}.
"""
import json
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from sklearn.metrics import roc_auc_score

import banco
from banco import ETIQUETAS, SALIDAS, GRUPO, grupo_de, leer_json, escribir_json
from comun import abrir, listar_fotos, nombre
from reglas_texto import proponer

SALIDA = SALIDAS / "e1"
LADO = 224
GRIS = (114, 114, 114)
MODELOS = {
    "dinov2-s": "facebook/dinov2-small",
    "siglip2-b": "google/siglip2-base-patch16-224",
}
K_GALERIA = [1, 3, 5]
SORTEOS = 5
COBERTURA = 0.80
# Pares casi duplicados de CATALOGO_PRODUCTOS.md §6 (en cualquier orden)
PARES = {frozenset(p) for p in [("MX", "GX"), ("GR", "GX"), ("RA", "AV"), ("N2", "N2C"), ("BB", "N2"),
                                 ("N2", "N7"), ("CH", "UL"), ("AT", "GR"), ("EC", "UL"), ("EC", "MX"),
                                 ("UL", "MX"), ("GM", "DG"), ("SD_RA", "SD_RP"), ("SD_PC", "SD_RP"),
                                 ("SD_PC", "SD_RA"), ("SD_SE", "SD_RP"), ("CG_CR", "CG_TB")]}
ES_HALEON = lambda e: e in GRUPO and GRUPO[e] not in ("no-haleon",)  # noqa: E731


# ---------- Datos ----------

def cargar_cajas() -> list[dict]:
    """Cajas verificadas de producto Haleon (con código) y NH, con el texto leído dentro."""
    cajas = []
    for ruta in sorted((ETIQUETAS / "cajas").glob("*.json")):
        d = leer_json(ruta)
        textos = {c["n"]: c.get("textos", []) for c in leer_json(SALIDAS / "candidatos" / f"{d['foto']}.json")["cajas"]}
        for c in d["cajas"]:
            e = c["etiqueta"]
            if e in banco.EXCLUIDAS or e is None:
                continue
            cajas.append({"id": f"{d['foto']}:{c['n']}", "foto": d["foto"], "visita": d["visita"], "caja": c["caja"],
                          "etiqueta": e, "grupo": grupo_de(e), "textos": textos.get(c["n"], [])})
    return cajas


def recorte(rgb: np.ndarray, caja: list[float]) -> Image.Image:
    x1, y1, x2, y2 = (int(round(v)) for v in caja)
    im = Image.fromarray(rgb[max(0, y1):y2, max(0, x1):x2])
    lado = max(im.size)
    lienzo = Image.new("RGB", (lado, lado), GRIS)
    lienzo.paste(im, ((lado - im.width) // 2, (lado - im.height) // 2))
    return lienzo.resize((LADO, LADO), Image.BICUBIC)


def recortes(cajas: list[dict]) -> dict[str, Image.Image]:
    fotos = {nombre(f): f for f in listar_fotos()}
    por_foto = defaultdict(list)
    for c in cajas:
        por_foto[c["foto"]].append(c)
    salida = {}
    for foto, lista in por_foto.items():
        rgb, _ = abrir(fotos[foto])
        for c in lista:
            salida[c["id"]] = recorte(rgb, c["caja"])
    return salida


# ---------- Embeddings ----------

@torch.inference_mode()
def embeber(clave: str, imagenes: dict[str, Image.Image]) -> dict[str, np.ndarray]:
    cache = SALIDA / f"embeddings_{clave}.npz"
    if cache.exists():
        datos = np.load(cache)
        if set(datos.files) >= set(imagenes):
            return {k: datos[k] for k in imagenes}
    from transformers import AutoImageProcessor, AutoModel
    procesador = AutoImageProcessor.from_pretrained(MODELOS[clave])
    modelo = AutoModel.from_pretrained(MODELOS[clave]).eval()
    ids, salida = list(imagenes), {}
    for i in range(0, len(ids), 32):
        lote = [imagenes[k] for k in ids[i:i + 32]]
        entrada = procesador(images=lote, return_tensors="pt", do_resize=False, do_center_crop=False)
        if clave.startswith("dinov2"):
            vec = modelo(pixel_values=entrada["pixel_values"]).pooler_output
        else:
            vec = modelo.get_image_features(pixel_values=entrada["pixel_values"])
            vec = getattr(vec, "pooler_output", vec)
        vec = torch.nn.functional.normalize(vec, dim=-1).numpy()
        salida.update(zip(ids[i:i + 32], vec))
    np.savez(cache, **salida)
    return salida


# ---------- Evaluación ----------

def clasificar(q: np.ndarray, gal_vec: np.ndarray, gal_et: list[str], modo: str, permitidos=None):
    """Devuelve (producto, similitud máxima, margen al segundo producto)."""
    sim = gal_vec @ q
    por_producto = defaultdict(list)
    for s, e in zip(sim, gal_et):
        if permitidos is None or e in permitidos:
            por_producto[e].append(s)
    if not por_producto:
        return None, float(sim.max()), 0.0
    if modo == "1nn":
        puntaje = {e: max(v) for e, v in por_producto.items()}
    else:  # prototipo: similitud al promedio normalizado
        puntaje = {}
        for e in por_producto:
            proto = gal_vec[[i for i, x in enumerate(gal_et) if x == e]].mean(0)
            puntaje[e] = float(proto @ q / (np.linalg.norm(proto) + 1e-9))
    orden = sorted(puntaje.items(), key=lambda x: -x[1])
    margen = orden[0][1] - (orden[1][1] if len(orden) > 1 else -1.0)
    return orden[0][0], float(sim.max()), float(margen)


def galeria(cajas, vecs, excluir_visita, k=None, semilla=0):
    candidatas = [c for c in cajas if c["visita"] != excluir_visita and c["etiqueta"] in GRUPO
                  and ES_HALEON(c["etiqueta"])]
    if k is not None:
        rng = np.random.default_rng(semilla)
        por = defaultdict(list)
        for c in candidatas:
            por[c["etiqueta"]].append(c)
        candidatas = [x for lista in por.values()
                      for x in (rng.choice(lista, size=min(k, len(lista)), replace=False).tolist())]
    return np.stack([vecs[c["id"]] for c in candidatas]), [c["etiqueta"] for c in candidatas]


def evaluar(cajas, vecs, modo="1nn", k=None, semilla=0, con_texto=False):
    registros, puntajes_h, puntajes_nh = [], [], []
    for v in sorted({c["visita"] for c in cajas}):
        gal_vec, gal_et = galeria(cajas, vecs, v, k, semilla)
        disponibles = set(gal_et)
        for c in (c for c in cajas if c["visita"] == v):
            q = vecs[c["id"]]
            texto, _ = proponer(c["textos"]) if con_texto else (None, "")
            if c["etiqueta"] == "NH":
                rechazada = texto == "NH"
                _, smax, _ = clasificar(q, gal_vec, gal_et, modo)
                puntajes_nh.append(-1.0 if rechazada else smax)
                continue
            if not ES_HALEON(c["etiqueta"]) and not c["etiqueta"].startswith("G:"):
                continue
            permitidos = None
            if texto and texto.startswith("G:"):
                permitidos = {e for e in disponibles if GRUPO.get(e) == texto[2:]} or None
            pred, smax, margen = clasificar(q, gal_vec, gal_et, modo, permitidos)
            fuente = "embedding"
            if texto and texto in GRUPO and texto != "NH":
                pred, fuente, margen = texto, "texto", 9.0
            elif texto == "NH":
                pred, fuente, margen = "NH", "texto", 9.0
            elif permitidos:
                fuente = "texto-grupo+embedding"
            puntajes_h.append(smax)
            registros.append({
                "id": c["id"], "visita": v, "verdad": c["etiqueta"], "grupo": c["grupo"], "pred": pred,
                "grupo_pred": GRUPO.get(pred), "margen": margen, "fuente": fuente,
                "sin_galeria": not c["etiqueta"].startswith("G:") and c["etiqueta"] not in disponibles,
            })
    return registros, puntajes_h, puntajes_nh


def metricas(registros, puntajes_h, puntajes_nh) -> dict:
    con = [r for r in registros if not r["sin_galeria"]]
    prod = [r for r in con if not r["verdad"].startswith("G:")]
    acc_g = np.mean([r["grupo_pred"] == r["grupo"] for r in con])
    acc_p = np.mean([r["pred"] == r["verdad"] for r in prod])
    orden = sorted(con, key=lambda r: -r["margen"])
    top = orden[:int(round(COBERTURA * len(orden)))]
    acc_g80 = np.mean([r["grupo_pred"] == r["grupo"] for r in top])
    y = [1] * len(puntajes_h) + [0] * len(puntajes_nh)
    auroc = roc_auc_score(y, puntajes_h + puntajes_nh) if puntajes_nh else None
    umbral = np.quantile(puntajes_h, 0.05)
    nh_aceptadas = float(np.mean(np.array(puntajes_nh) >= umbral)) if puntajes_nh else None
    errores_pares = [r for r in prod if r["pred"] != r["verdad"] and frozenset((r["pred"], r["verdad"])) in PARES]
    errores_otros = [r for r in prod if r["pred"] != r["verdad"] and frozenset((r["pred"], r["verdad"])) not in PARES]
    return {
        "consultas": len(con), "sin_galeria": len(registros) - len(con),
        "exactitud_grupo": round(float(acc_g), 4), "exactitud_producto": round(float(acc_p), 4),
        "exactitud_grupo_cobertura80": round(float(acc_g80), 4),
        "auroc_haleon_vs_nh": round(float(auroc), 4) if auroc is not None else None,
        "nh_aceptadas_al_95": round(nh_aceptadas, 4) if nh_aceptadas is not None else None,
        "errores_pares": len(errores_pares), "errores_otros": len(errores_otros),
        "confusiones": Counter(f"{r['verdad']}→{r['pred']}" for r in prod if r["pred"] != r["verdad"]).most_common(15),
    }


def solo_texto(cajas) -> dict:
    h = [c for c in cajas if ES_HALEON(c["etiqueta"]) or c["etiqueta"].startswith("G:")]
    props = [(c, proponer(c["textos"])[0]) for c in h]
    especificas = [(c, p) for c, p in props if p and not p.startswith("G:")]
    nh = [c for c in cajas if c["etiqueta"] == "NH"]
    nh_props = [proponer(c["textos"])[0] for c in nh]
    return {
        "cajas_haleon": len(h),
        "con_producto": len(especificas),
        "producto_correcto": sum(p == c["etiqueta"] for c, p in especificas),
        "con_grupo": sum(1 for _, p in props if p and p.startswith("G:")),
        "grupo_correcto_total": sum(1 for c, p in props if p and grupo_de(p) == c["grupo"]),
        "nh_con_texto_nh": sum(p == "NH" for p in nh_props),
        "nh_tomadas_por_haleon": sum(1 for p in nh_props if p and p != "NH"),
        "errores": [f"{c['etiqueta']}→{p}" for c, p in especificas if p != c["etiqueta"]],
    }


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    cajas = cargar_cajas()
    print(f"{len(cajas)} cajas ({sum(c['etiqueta'] == 'NH' for c in cajas)} NH)", flush=True)
    imagenes = recortes(cajas)
    resultados = {"protocolo": "docs/PRUEBAS_MODELO.md §2", "solo_texto": solo_texto(cajas), "modelos": {}}
    for clave in MODELOS:
        vecs = embeber(clave, imagenes)
        r = {}
        for modo in ("1nn", "prototipo"):
            r[modo] = metricas(*evaluar(cajas, vecs, modo))
        r["1nn_texto"] = metricas(*evaluar(cajas, vecs, "1nn", con_texto=True))
        for k in K_GALERIA:
            corridas = [metricas(*evaluar(cajas, vecs, "1nn", k=k, semilla=s)) for s in range(SORTEOS)]
            r[f"1nn_k{k}"] = {m: round(float(np.mean([c[m] for c in corridas])), 4)
                              for m in ("exactitud_grupo", "exactitud_producto", "exactitud_grupo_cobertura80")}
        resultados["modelos"][clave] = r
        print(clave, json.dumps({m: {x: r[m][x] for x in ("exactitud_grupo", "exactitud_producto",
                                                           "exactitud_grupo_cobertura80")}
                                 for m in r}, ensure_ascii=False), flush=True)
    escribir_json(SALIDA / "resultados.json", resultados)
    print(json.dumps(resultados, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
