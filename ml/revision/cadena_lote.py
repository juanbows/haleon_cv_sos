"""Corre la cadena sin entrenar sobre las fotos con zona Haleon de un lote y deja las propuestas.

Por foto (las que la revisión de clasificar.py marcó con zona Haleon):
  1. cajas con el detector SKU-110K en modo combinado (ml/experimentos/candidatos.py), en orden de góndola;
  2. texto leído dentro de cada caja (OCR del lote) y su propuesta por reglas (reglas_texto.py);
  3. identidad con SigLIP2 congelado contra la galería de las cajas Haleon verificadas del banco
     (recorte idéntico al de E1), con rechazo por similitud y duda por GRUPO, calibrados con el banco
     (validación anidada de e6_conteo.py, PRUEBAS_MODELO §8.10);
  4. zonas automáticas por la frase del riel (e6b_zona.py).

Estado de cada caja: "haleon" (aceptada), "duda" (aceptada con margen de grupo bajo), "cerca"
(rechazada a menos de 0,03 del umbral), "no-haleon". Si el texto y la imagen dan grupos distintos, la
caja queda marcada como "conflicto".

Galería ampliada (MODELO §16.2, aprendizaje entre tandas): con --galeria tanda-1 se suman a la galería
del banco las cajas Haleon con producto que Claude ya revisó en esas tandas del lote. Los umbrales siguen
siendo los del banco, para que la comparación sea limpia. Con --fotos tanda-2 se corre solo esa tanda y con
--reusar-cajas se toman las cajas (y sus embeddings) de la corrida anterior: cambia solo la identidad.

La galería ampliada se CURA por defecto (--curar 3): se quitan las cajas de la campaña que son la vecina más
cercana, por encima del umbral, de 3 o más cajas no Haleon conocidas (banco y tandas revisadas). Sin curar,
dos recortes pequeños atraían 217 de los 258 falsos de la tanda 2 (PRUEBAS_MODELO §11.5). --curar 0 desactiva la curación.

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01
    ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01 --fotos tanda-2 --galeria tanda-1 --reusar-cajas
    # otra corrida en otra carpeta, para comparar (la medida está en medir_tanda.py)
    ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01 --fotos tanda-2 --galeria tanda-1 --curar 0 \
        --reusar-cajas --destino propuestas-sin-curar
Escribe ml/.salidas/revision/<lote>/<destino>/<foto>.json y <foto>_mapa.jpg (lado mayor 2000 px).
"""
import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))

import e1_identidad as e1  # noqa: E402
import e6_conteo as e6  # noqa: E402
import e6b_zona as e6b  # noqa: E402
from banco import GRUPO, grupo_de  # noqa: E402  (agrega ml/prueba_cpu a la ruta)
from candidatos import detectar_combinado, orden_de_lectura, textos_en  # noqa: E402
from comun import abrir  # noqa: E402
from detector import Detector  # noqa: E402
from reglas_texto import proponer  # noqa: E402

CLAVE = "siglip2-b"
COBERTURA_DUDA = 0.90       # 10 % de menor margen de grupo en duda (§8.10)
CERCA = e6b.CERCA_DEL_UMBRAL
FUENTE = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
COLOR = {"haleon": (40, 210, 60), "duda": (255, 170, 0), "cerca": (255, 120, 255), "no-haleon": (150, 150, 150)}


def galeria_del_banco(extra: list[tuple[str, str, np.ndarray]] = ()):
    """Galería y umbrales con todo el banco (ninguna visita del banco está en el lote).

    extra: cajas revisadas de la campaña (id, etiqueta, vector) que se suman a la galería; no tocan los umbrales.
    """
    cajas = e6.cargar_todas()
    vecs = e6.embeddings(cajas)
    umbral_sim, umbral_margen = e6.calibrar(cajas, vecs, "(ninguna)", por_grupo=True, cobertura=COBERTURA_DUDA)
    for id_, etiqueta, vec in extra:
        cajas.append({"id": id_, "visita": "campana", "etiqueta": etiqueta, "manual": True})
        vecs[id_] = vec
    galeria = e6.Galeria(cajas, vecs, excluir=set())
    return galeria, umbral_sim, umbral_margen


def cajas_revisadas(carpeta: Path, tandas: list[str], procesador, modelo, dispositivo):
    """Cajas Haleon con producto de las tandas ya revisadas: (id, etiqueta, vector)."""
    if not tandas:
        return []
    datos_tandas = json.loads((carpeta / "tandas.json").read_text())
    propuestas = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas"
    etiquetas = RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas"
    salida, faltan = [], []
    for foto in (f for t in tandas for f in datos_tandas["tandas"][t]):
        d = json.loads((etiquetas / f"{foto}.json").read_text())
        emb = np.load(propuestas / f"{foto}_emb.npy").astype(np.float32)
        for c in d["cajas"]:
            if c["etiqueta"] not in GRUPO or not e6.es_haleon(c["etiqueta"]):
                continue
            id_ = f"campana:{foto}:{c['n']}"
            if c.get("origen") == "manual":
                faltan.append((id_, c["etiqueta"], d["archivo"], c["caja"]))
            else:
                salida.append((id_, c["etiqueta"], emb[c["n"] - 1]))
    por_archivo = {}
    for f in faltan:
        por_archivo.setdefault(f[2], []).append(f)
    for archivo, items in por_archivo.items():
        rgb, _ = abrir(carpeta / archivo)
        vec = embeber([e1.recorte(rgb, caja) for *_, caja in items], procesador, modelo, dispositivo)
        salida.extend((id_, etiqueta, v) for (id_, etiqueta, _, _), v in zip(items, vec))
    return salida


def negativos_revisados(carpeta: Path, tandas: list[str]) -> np.ndarray:
    """Vectores de cajas que se sabe que NO son Haleon: las NH del banco y las de las tandas revisadas."""
    cajas = e6.cargar_todas()
    vecs = e6.embeddings(cajas)
    salida = [vecs[c["id"]] for c in cajas if c["etiqueta"] == "NH"]
    datos_tandas = json.loads((carpeta / "tandas.json").read_text())
    propuestas = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas"
    etiquetas = RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas"
    for foto in (f for t in tandas for f in datos_tandas["tandas"][t]):
        emb = np.load(propuestas / f"{foto}_emb.npy").astype(np.float32)
        for c in json.loads((etiquetas / f"{foto}.json").read_text())["cajas"]:
            if c["etiqueta"] == "NH" and c.get("origen") != "manual":
                salida.append(emb[c["n"] - 1])
    return np.stack(salida)


def curar(extra, galeria_banco, negativos: np.ndarray, umbral: float, maximo: int):
    """Quita de la galería las cajas de la campaña que atraen cajas no Haleon conocidas (hubs).

    Una caja de la galería "atrae" un negativo si es su vecina más cercana con similitud ≥ umbral. Se quitan
    las que atraen `maximo` negativos o más, y se repite hasta que no quede ninguna (PRUEBAS_MODELO §11.5).
    """
    quitadas = []
    while extra:
        matriz = np.concatenate([galeria_banco.vec, np.stack([v for *_, v in extra])])
        sim = negativos @ matriz.T
        vecino, maxima = sim.argmax(axis=1), sim.max(axis=1)
        cuenta = np.bincount(vecino[maxima >= umbral], minlength=len(matriz))[len(galeria_banco.vec):]
        malas = {i for i, n in enumerate(cuenta) if n >= maximo}
        if not malas:
            break
        quitadas += [(extra[i][0], extra[i][1], int(cuenta[i])) for i in sorted(malas)]
        extra = [x for i, x in enumerate(extra) if i not in malas]
    return extra, quitadas


def modelo_siglip():
    from transformers import AutoImageProcessor, AutoModel
    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    procesador = AutoImageProcessor.from_pretrained(e1.MODELOS[CLAVE])
    modelo = AutoModel.from_pretrained(e1.MODELOS[CLAVE]).eval().to(dispositivo)
    return procesador, modelo, dispositivo


@torch.inference_mode()
def embeber(imagenes, procesador, modelo, dispositivo) -> np.ndarray:
    salida = []
    for i in range(0, len(imagenes), 32):
        x = procesador(images=imagenes[i:i + 32], return_tensors="pt", do_resize=False,
                       do_center_crop=False)["pixel_values"].to(dispositivo)
        v = modelo.get_image_features(pixel_values=x)
        v = getattr(v, "pooler_output", v)
        salida.append(torch.nn.functional.normalize(v, dim=-1).float().cpu().numpy())
    return np.concatenate(salida) if salida else np.zeros((0, 768))


def mapa(rgb, cajas, zonas, destino) -> None:
    imagen = Image.fromarray(rgb)
    k = 2000 / max(imagen.size)
    imagen = imagen.resize((round(imagen.width * k), round(imagen.height * k)), Image.LANCZOS)
    d = ImageDraw.Draw(imagen)
    for z in zonas:
        d.rectangle([v * k for v in z["caja"]], outline=(255, 0, 255), width=5)
        d.text((z["caja"][0] * k + 6, z["caja"][1] * k + 4), z["tipo"], fill=(255, 0, 255), font=FUENTE,
               stroke_width=3, stroke_fill="white")
    for c in cajas:
        x1, y1, x2, y2 = (v * k for v in c["caja"])
        d.rectangle((x1, y1, x2, y2), outline=COLOR[c["estado"]], width=2 if c["estado"] == "no-haleon" else 3)
        texto = str(c["n"])
        ancho = d.textlength(texto, font=FUENTE)
        d.rectangle((x1, y1, x1 + ancho + 6, y1 + 26), fill=(0, 0, 0))
        d.text((x1 + 3, y1), texto, fill=(255, 255, 0), font=FUENTE)
    imagen.save(destino, quality=88)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("--fotos", help="solo las fotos de esta tanda (tandas.json)")
    parser.add_argument("--galeria", nargs="*", default=[], help="tandas revisadas que se suman a la galería")
    parser.add_argument("--reusar-cajas", action="store_true",
                        help="toma cajas, textos y embeddings de la corrida anterior (solo cambia la identidad)")
    parser.add_argument("--curar", type=int, default=3,
                        help="quita de la galería las cajas de la campaña que atraen N o más cajas no Haleon conocidas (0: no cura)")
    parser.add_argument("--destino", default="propuestas",
                        help="carpeta de salida dentro de ml/.salidas/revision/<lote>/ (para comparar corridas)")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    clasificacion = json.loads((carpeta / "clasificacion.json").read_text())["fotos"]
    inventario = {f["archivo"]: f for f in json.loads((carpeta / "inventario.json").read_text())["fotos"]}
    ocr = json.loads((RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "ocr.json").read_text())
    origen = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas"
    salida = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / args.destino
    salida.mkdir(parents=True, exist_ok=True)
    fotos = sorted((a for a, v in clasificacion.items() if (v.get("revision") or {}).get("zona_haleon")),
                   key=lambda a: inventario[a]["tomada"] or inventario[a]["enviado"])
    if args.fotos:
        de_la_tanda = set(json.loads((carpeta / "tandas.json").read_text())["tandas"][args.fotos])
        fotos = [a for a in fotos if inventario[a]["original"].split(".")[0] in de_la_tanda]

    procesador, modelo, dispositivo = modelo_siglip()
    extra = cajas_revisadas(carpeta, args.galeria, procesador, modelo, dispositivo)
    quitadas = []
    if args.curar and extra:
        banco, umbral_banco, _ = galeria_del_banco()
        extra, quitadas = curar(extra, banco, negativos_revisados(carpeta, args.galeria), umbral_banco, args.curar)
        for id_, etiqueta, n in quitadas:
            print(f"fuera de la galería: {id_} ({etiqueta}) atraía {n} cajas no Haleon", flush=True)
    galeria, umbral_sim, umbral_margen = galeria_del_banco(extra)
    print(f"umbrales del banco: similitud {umbral_sim:.3f}, margen de grupo {umbral_margen:.3f} · "
          f"galería: {len(galeria.vec) - len(extra)} del banco + {len(extra)} de {args.galeria or 'ninguna tanda'}",
          flush=True)
    detector = None if args.reusar_cajas else Detector()
    for i, archivo in enumerate(fotos, 1):
        inicio = time.perf_counter()
        rgb, meta = abrir(carpeta / archivo)
        foto = inventario[archivo]["original"].split(".")[0]
        o = ocr[archivo]
        escala = meta["ancho"] / o["ancho_ocr"]
        lineas = [{"texto": l["texto"], "caja": [v * escala for v in l["caja"]]} for l in o["lineas"]]
        if args.reusar_cajas:
            anterior = json.loads((origen / f"{foto}.json").read_text())
            cajas = [{k: c[k] for k in ("n", "caja", "puntaje", "textos", "propuesta_texto")} for c in anterior["cajas"]]
        else:
            det = detectar_combinado(detector, rgb)
            det = det[orden_de_lectura(det)] if len(det) else det
            cajas = []
            for n, (x1, y1, x2, y2, puntaje) in enumerate(det, 1):
                caja = [round(float(v), 1) for v in (max(0, x1), max(0, y1), min(meta["ancho"], x2), min(meta["alto"], y2))]
                textos = textos_en(caja, lineas)
                texto_prop, _ = proponer(textos)
                cajas.append({"n": n, "caja": caja, "puntaje": round(float(puntaje), 3), "textos": textos,
                              "propuesta_texto": texto_prop})
        if cajas:
            if args.reusar_cajas:
                vec = np.load(origen / f"{foto}_emb.npy").astype(np.float32)
            else:
                vec = embeber([e1.recorte(rgb, c["caja"]) for c in cajas], procesador, modelo, dispositivo)
                np.save(salida / f"{foto}_emb.npy", vec.astype(np.float16))
            productos, sims, margenes = galeria.clasificar(vec, por_grupo=True)
            for c, p, s, m in zip(cajas, productos, sims, margenes):
                aceptada = s >= umbral_sim
                estado = ("duda" if m < umbral_margen else "haleon") if aceptada else (
                    "cerca" if s >= umbral_sim - CERCA else "no-haleon")
                g_texto = grupo_de(c["propuesta_texto"]) if c["propuesta_texto"] else None
                c.update({"propuesta_imagen": p, "similitud": round(float(s), 4), "margen_grupo": round(float(m), 4),
                          "estado": estado,
                          "conflicto": bool(aceptada and g_texto and g_texto != GRUPO[p])})
        zonas = e6b.zonas_automaticas(archivo, cajas, lineas, meta["ancho"]) if cajas else []
        datos = {"foto": foto, "archivo": archivo, "lote": carpeta.name, "visita": inventario[archivo]["visita"],
                 "ancho": meta["ancho"], "alto": meta["alto"], "umbral_sim": round(umbral_sim, 4),
                 "umbral_margen": round(umbral_margen, 4),
                 "galeria": {"banco": len(galeria.vec) - len(extra), "campana": len(extra), "tandas": args.galeria,
                             "curada": args.curar, "quitadas": [q[0] for q in quitadas]},
                 "zonas_propuestas": zonas, "cajas": cajas}
        (salida / f"{foto}.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        mapa(rgb, cajas, zonas, salida / f"{foto}_mapa.jpg")
        cuenta = {e: sum(c["estado"] == e for c in cajas) for e in COLOR}
        print(f"[{i}/{len(fotos)}] {foto}: {len(cajas)} cajas {cuenta} · zonas {len(zonas)} · "
              f"{time.perf_counter() - inicio:.0f} s", flush=True)


if __name__ == "__main__":
    main()
