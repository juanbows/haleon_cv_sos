"""Propagación por apariencia: etiqueta las cajas sin texto legible con las que el OCR ya identificó.

Es un primer prototipo del paso 5 del pipeline (docs/MODELO.md §3): embeddings de un modelo
preentrenado y congelado (DINOv2) más una galería kNN, **sin entrenar nada**.

1. Recorta cada caja propuesta por preanotar.py y calcula su embedding, más un histograma de color.
   DINOv2 solo se fija sobre todo en el diseño de la caja y confunde variantes de una marca que se
   distinguen por el color (Advil Ultra naranja, Gripa gris, Gripa Max azul, Max rojo).
2. La galería son las cajas a las que el OCR propuso producto, grupo o No Haleon.
3. Calibra el umbral de similitud dejando fuera una foto a la vez: qué tanto coinciden los vecinos
   de **otras** fotos con lo que leyó el OCR. Se elige el umbral más bajo que llega a la meta de acuerdo.
4. A cada "CARA sin clasificar" se le propone etiqueta solo si sus vecinos superan el umbral y coinciden.
   Si dudan entre productos de un mismo grupo, se propone el grupo. Si no, queda sin clasificar.

El acuerdo con el OCR **no es exactitud**: el OCR también se equivoca. Es la mejor medida disponible
hasta que haya fotos anotadas.

Uso (desde la raíz del repositorio, después de preanotar.py):
    ml/.venv/bin/python ml/anotacion/propagar.py [--meta 0.95]

Reescribe ml/.salidas/anotacion/tareas.json con las nuevas predicciones y escribe propagacion.md.
Guarda la salida de preanotar.py en tareas_ocr.json, así que se puede repetir con otro umbral
(--umbral) sin volver a preanotar. Luego `proyecto.py montar` reemplaza las predicciones de las
fotos que todavía no se han anotado.
"""
import argparse
import json
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModel

import etiquetas
from preanotar import IMAGENES, MODELO as MODELO_PREANOTACION, SALIDAS

MODELO_VISUAL = "facebook/dinov2-base"
REVISION = "f9e44c814b77203eaa57a6bdbbd535f21ede1415"  # fija los pesos que se descargan de Hugging Face
MODELO = f"{MODELO_PREANOTACION} + {MODELO_VISUAL.split('/')[1]} y color kNN"
VECINOS = 5
PESO_COLOR = 0.5  # similitud = (1 - peso) · DINOv2 + peso · color
CACHE = SALIDAS / "embeddings.npz"
SOLO_OCR = SALIDAS / "tareas_ocr.json"  # copia de la salida de preanotar.py: la galería sale solo del OCR


def caja(imagen: Image.Image, valor: dict, margen: float = 0.04) -> Image.Image:
    """Recorte de la caja (coordenadas de Label Studio, en %) con un margen pequeño."""
    ancho, alto = imagen.size
    x1, y1 = valor["x"] * ancho / 100, valor["y"] * alto / 100
    x2, y2 = x1 + valor["width"] * ancho / 100, y1 + valor["height"] * alto / 100
    mx, my = (x2 - x1) * margen, (y2 - y1) * margen
    return imagen.crop((max(0, x1 - mx), max(0, y1 - my), min(ancho, x2 + mx), min(alto, y2 + my)))


def recortar(imagen: Image.Image, valor: dict) -> Image.Image:
    """La caja centrada en un cuadrado gris: el modelo espera imágenes 1:1."""
    recorte = caja(imagen, valor)
    lado = max(recorte.size)
    cuadro = Image.new("RGB", (lado, lado), (124, 116, 104))
    cuadro.paste(recorte, ((lado - recorte.width) // 2, (lado - recorte.height) // 2))
    return cuadro


def color(recorte: Image.Image) -> np.ndarray:
    """Histograma de tono y saturación, más blanco, gris y negro para lo poco saturado; norma 1."""
    hsv = np.asarray(recorte.convert("HSV").resize((64, 64)), dtype=np.float32) / 255
    h, s, v = hsv[..., 0].ravel(), hsv[..., 1].ravel(), hsv[..., 2].ravel()
    saturado = (s >= 0.2) & (v >= 0.15)
    tonos, _, _ = np.histogram2d(h[saturado], s[saturado], bins=(18, 3), range=((0, 1), (0.2, 1)))
    neutros, _ = np.histogram(v[~saturado], bins=3, range=(0, 1))
    histograma = np.sqrt(np.concatenate([tonos.ravel(), neutros]) / h.size)  # Hellinger
    return histograma / max(np.linalg.norm(histograma), 1e-9)


def combinar(vectores: np.ndarray, colores: np.ndarray, peso_color: float) -> np.ndarray:
    """Vector unitario cuyo producto punto es (1 - peso) · similitud DINOv2 + peso · similitud de color."""
    return np.hstack([np.sqrt(1 - peso_color) * vectores, np.sqrt(peso_color) * colores])


def calcular_embeddings(tareas: list[dict]) -> tuple[np.ndarray, np.ndarray, list[tuple[int, int]]]:
    """Embedding DINOv2 y color de cada caja, L2-normalizados; se guardan en caché por foto y región."""
    claves = []
    for i, tarea in enumerate(tareas):
        for j, r in enumerate(tarea["predictions"][0]["result"]):
            if r["type"] == "rectanglelabels":
                claves.append((i, j))
    ids = [f"{tareas[i]['data']['original']}#{tareas[i]['predictions'][0]['result'][j]['id']}" for i, j in claves]
    if CACHE.exists():
        guardado = np.load(CACHE, allow_pickle=False)
        if list(guardado["ids"]) == ids and str(guardado["modelo"]) == MODELO_VISUAL:
            return guardado["vectores"], guardado["colores"], claves

    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    procesador = AutoImageProcessor.from_pretrained(MODELO_VISUAL, revision=REVISION)
    modelo = AutoModel.from_pretrained(MODELO_VISUAL, revision=REVISION).to(dispositivo).eval()
    vectores, colores = [], []
    por_foto = defaultdict(list)
    for i, j in claves:
        por_foto[i].append(j)
    inicio = time.perf_counter()
    for i, regiones in por_foto.items():
        tarea = tareas[i]
        imagen = Image.open(IMAGENES / tarea["data"]["grupo"] / f"{tarea['data']['foto']}.jpg").convert("RGB")
        valores = [tarea["predictions"][0]["result"][j]["value"] for j in regiones]
        recortes = [recortar(imagen, v) for v in valores]
        colores += [color(caja(imagen, v)) for v in valores]
        for k in range(0, len(recortes), 64):
            entrada = procesador(images=recortes[k:k + 64], return_tensors="pt").to(dispositivo)
            with torch.inference_mode():
                salida = modelo(**entrada).pooler_output
            vectores.append(torch.nn.functional.normalize(salida, dim=1).float().cpu().numpy())
    vectores = np.concatenate(vectores)
    print(f"{len(vectores)} embeddings en {time.perf_counter() - inicio:.0f} s ({dispositivo})")
    colores = np.stack(colores)
    np.savez(CACHE, vectores=vectores, colores=colores, ids=np.array(ids), modelo=np.array(MODELO_VISUAL))
    return vectores, colores, claves


def votar(similitudes: np.ndarray, codigos: list[str], umbral: float) -> tuple[str | None, float]:
    """Etiqueta por votación de los vecinos que superan el umbral, con respaldo al grupo."""
    orden = np.argsort(-similitudes)[:VECINOS]
    validos = [(codigos[o], float(similitudes[o])) for o in orden if similitudes[o] >= umbral]
    if not validos:
        return None, 0.0
    votos = Counter(c for c, _ in validos)
    codigo, n = votos.most_common(1)[0]
    if n / len(validos) >= 0.6 and validos[0][0] == codigo:
        return codigo, validos[0][1]
    caras = etiquetas.todas_las_caras()
    grupos = {caras[c]["grupo"] for c, _ in validos}
    if len(grupos) == 1 and None not in grupos:
        return f"G:{grupos.pop()}", validos[0][1]
    return None, 0.0


def calibrar(vectores: np.ndarray, codigos: list[str], fotos: list[str], meta: float) -> tuple[float, list[dict]]:
    """Acuerdo con el OCR, dejando fuera la foto de cada caja de la galería, para varios umbrales."""
    similitudes = vectores @ vectores.T
    misma_foto = np.array(fotos)[:, None] == np.array(fotos)[None, :]
    similitudes[misma_foto] = -1
    caras = etiquetas.todas_las_caras()
    tabla = []
    for umbral in np.arange(0.50, 0.91, 0.05):
        propuestas = [votar(similitudes[i], codigos, umbral)[0] for i in range(len(codigos))]
        cubiertas = [(p, c) for p, c in zip(propuestas, codigos) if p]
        de_acuerdo = sum(p == c or (p.startswith("G:") and p[2:] == caras[c]["grupo"]) for p, c in cubiertas)
        tabla.append({"umbral": round(float(umbral), 2), "cobertura": len(cubiertas) / len(codigos),
                      "acuerdo": de_acuerdo / len(cubiertas) if cubiertas else 0.0})
    elegido = next((f for f in tabla if round(f["acuerdo"], 2) >= meta and f["cobertura"] > 0), tabla[-1])
    return elegido["umbral"], tabla


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--meta", type=float, default=0.95, help="acuerdo mínimo con el OCR entre fotos distintas")
    parser.add_argument("--umbral", type=float, default=None, help="fija el umbral en lugar de calibrarlo con --meta")
    parser.add_argument("--peso-color", type=float, default=PESO_COLOR, help="peso del color en la similitud (0 a 1)")
    args = parser.parse_args()

    ruta = SALIDAS / "tareas.json"
    tareas = json.loads(ruta.read_text())
    if all(t["predictions"][0]["model_version"] == MODELO_PREANOTACION for t in tareas):
        SOLO_OCR.write_text(ruta.read_text())  # recién salido de preanotar.py
    elif SOLO_OCR.exists():
        tareas = json.loads(SOLO_OCR.read_text())  # ya propagado: se parte otra vez de la galería del OCR
    else:
        sys.exit("tareas.json no viene de preanotar.py: corra antes ml/anotacion/preanotar.py")
    dino, colores, claves = calcular_embeddings(tareas)
    vectores = combinar(dino, colores, args.peso_color)
    resultado = lambda i, j: tareas[i]["predictions"][0]["result"][j]  # noqa: E731
    codigo_de = lambda i, j: etiquetas.codigo(resultado(i, j)["value"]["rectanglelabels"][0])  # noqa: E731
    codigos = [codigo_de(i, j) for i, j in claves]
    galeria = [k for k, c in enumerate(codigos) if c != "CARA"]
    sin_clasificar = [k for k, c in enumerate(codigos) if c == "CARA"]

    umbral, tabla = calibrar(vectores[galeria], [codigos[k] for k in galeria],
                             [tareas[claves[k][0]]["data"]["original"] for k in galeria], args.meta)
    if args.umbral is not None:
        umbral = args.umbral

    caras = etiquetas.todas_las_caras()
    similitudes = vectores[sin_clasificar] @ vectores[galeria].T
    codigos_galeria = [codigos[k] for k in galeria]
    propuestas = Counter()
    for fila, k in enumerate(sin_clasificar):
        codigo, similitud = votar(similitudes[fila], codigos_galeria, umbral)
        if codigo:
            r = resultado(*claves[k])
            r["value"]["rectanglelabels"] = [caras[codigo]["valor"]]
            r["score"] = round(similitud, 3)
            propuestas[codigo] += 1
    version = f"{MODELO} · umbral {umbral} · color {args.peso_color}"
    for tarea in tareas:
        tarea["predictions"][0]["model_version"] = version
    ruta.write_text(json.dumps(tareas, ensure_ascii=False))

    total = len(codigos)
    nuevas = sum(propuestas.values())
    de_grupo = sum(n for c, n in propuestas.items() if c.startswith("G:"))
    lineas = ["# Propagación por apariencia", "", f"Modelo: `{MODELO}`", "",
              f"- peso del color: {args.peso_color}",
              f"- cajas: {total}; galería del OCR: {len(galeria)}; sin clasificar antes: {len(sin_clasificar)}",
              f"- umbral: **{umbral}**" + (" (fijado a mano)" if args.umbral is not None else
                                         f" (meta de acuerdo con el OCR entre fotos distintas: {args.meta})"),
              f"- propuestas nuevas: **{nuevas}** ({de_grupo} solo con grupo); quedan sin clasificar "
              f"{len(sin_clasificar) - nuevas} ({round(100 * (len(sin_clasificar) - nuevas) / total)} % de las cajas)",
              "", "## Calibración (dejando fuera la foto de cada caja de la galería)", "",
              "| umbral | cobertura | acuerdo con el OCR |", "|---|---|---|"]
    lineas += [f"| {f['umbral']} | {round(100 * f['cobertura'])} % | {round(100 * f['acuerdo'])} % |" for f in tabla]
    lineas += ["", "## Propuestas nuevas por etiqueta", "", "| etiqueta | cajas |", "|---|---|"]
    lineas += [f"| {c} | {n} |" for c, n in propuestas.most_common()]
    texto = "\n".join(lineas) + "\n"
    (SALIDAS / "propagacion.md").write_text(texto)
    print(texto)


if __name__ == "__main__":
    main()
