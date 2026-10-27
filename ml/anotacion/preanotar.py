"""Preanotación de las fotos para Label Studio: el anotador corrige en lugar de dibujar desde cero.

Por foto:
  1. guarda una copia JPEG ya orientada según el EXIF (Label Studio no muestra HEIC y las
     coordenadas de la anotación quedan referidas a la foto derecha);
  2. propone las caras con el detector SKU-110K, por mosaicos solo si las cajas salen pequeñas
     (docs/MODELO.md §12.2, punto 4);
  3. propone el producto de cada cara cuando el OCR lee dentro de ella la marca y la palabra que lo
     distingue. Una palabra de variante sola no basta (CATALOGO_PRODUCTOS DC-6). Si no hay lectura
     segura, la cara queda como "CARA sin clasificar" o como grupo;
  4. propone los rieles, la base y la tira de Today y los rieles de la competencia por la frase de
     su texto, con el tipo de entrepaño y el texto leído.

Todo es una **predicción**: el anotador la acepta o la corrige. Nada de esto es verdad de campo.

Uso (desde la raíz del repositorio):
    ml/.venv/bin/python ml/anotacion/preanotar.py [--limite N] [--carpeta "mock de fotos"]

Escribe en ml/.salidas/anotacion/ (no se versiona): imagenes/<grupo>/<foto>.jpg, tareas.json
(para importar en Label Studio) y resumen.md.
"""
import argparse
import json
import re
import statistics
import sys
import time
import uuid
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from rapidfuzz import fuzz

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "prueba_cpu"))

import catalogo  # noqa: E402  (frases de riel y normalización de texto de la prueba en CPU)
import etiquetas  # noqa: E402
from comun import FOTOS, RAIZ, abrir, grupo, listar_fotos, nombre  # noqa: E402
from detector import LADO, PESOS, Detector  # noqa: E402
from lector import Lector  # noqa: E402

SALIDAS = RAIZ / "ml" / ".salidas" / "anotacion"
IMAGENES = SALIDAS / "imagenes"
# Ruta con la que Label Studio sirve las imágenes (ver ml/anotacion/label_studio.sh).
URL_IMAGENES = "/data/local-files/?d=imagenes"
MODELO = f"preanotacion-v1 · {PESOS.stem} + rapidocr · esquema {etiquetas.VERSION}"

# Mosaicos adaptativos: el detector rinde con cajas de unos 40 px de alto en su entrada de 640 px.
ALTO_OBJETIVO = 40
MOSAICO_MINIMO = 1024

# Frase de riel (clave de prueba_cpu/catalogo.py) → etiqueta de estructura y tipo de entrepaño.
RIELES = {
    "dolex": ("RIEL_HALEON", "dolex-5x"),
    "dolex_ninos": ("RIEL_HALEON", "fiebre-dolor"),
    "espalda_cuello": ("RIEL_HALEON", "espalda-cuello"),
    "advitabs": ("RIEL_HALEON", "garganta"),
    "gripa_max": ("RIEL_HALEON", "gripa-max"),
    "centrum": ("RIEL_HALEON", "multivitaminico"),
    "sensodyne": ("RIEL_HALEON", "sensodyne"),
    "advil_max_cabezote": ("EXH_PISO", None),
}
TODAY = {"SIENTE LA SEGURIDAD": "BASE_TODAY", "NUEVA IMAGEN": "TIRA_TODAY"}

MARCAS_HALEON = {
    # Familia → palabras de marca. ADVITABS lleva también "ADVIL" en la caja.
    "advil": ["ADVIL", "ADVITABS"], "dolex": ["DOLEX"], "voltaren": ["VOLTAREN"], "scott": ["SCOTT"],
    "centrum": ["CENTRUM"], "caltrate": ["CALTRATE"], "sensodyne": ["SENSODYNE"], "corega": ["COREGA"],
    "today": ["TODAY"],
}
# Confusores de la competencia (CATALOGO_PRODUCTOS §7). Palabras cortas o comunes (MK, KIN, PIEL, KY)
# quedan fuera: darían falsos "No Haleon".
MARCAS_COMPETENCIA = ["DOLIVIUM", "DEXEX", "COLGATE", "GENFAR", "ADOREM", "IBUFLASH", "APRONAX",
                      "NORAVER", "SEVEDOL", "LUMBAL", "ASPIRINA", "ALKA SELTZER", "CAFIASPIRINA", "BAYER",
                      "WHOLE FRESH", "PROQUIDENT", "CALCIBON", "BIOCALCIUM", "OROCAL", "DAYAMINERAL",
                      "HEALTHY AMERICA", "TARRITO ROJO", "FERRO VITAL", "ORAL B", "VITIS"]

# (código, familia, todas estas — cada una con alternativas separadas por "|" —, ninguna de estas).
# Gana la primera regla que se cumple, así que las más específicas van antes.
REGLAS = [
    ("AT", "advil", ["ADVITABS"], []),
    ("GX", "advil", ["GRIPA", "MAX"], []),
    ("GR", "advil", ["GRIPA"], ["MAX"]),
    ("EC", "advil", ["ESPALDA|CUELLO"], []),
    ("CH", "advil", ["CHILDREN"], []),
    ("TE", "advil", ["TEENS"], []),
    ("UL", "advil", ["ULTRA"], []),
    ("FE", "advil", ["FEM"], []),
    ("MX", "advil", ["MAX"], ["GRIPA"]),
    ("AG", "dolex", ["ACTIVGEL"], []),
    ("FO", "dolex", ["FORTE"], []),
    ("BB", "dolex", ["BEBES|1 24 MESES"], []),
    ("N7", "dolex", ["NINOS", "7+"], []),
    ("N2C", "dolex", ["NINOS", "MASTICABLES"], []),
    ("N2", "dolex", ["NINOS", "JARABE"], []),
    ("G:ninos", "dolex", ["NINOS"], []),
    ("G:antigripales", "dolex", ["GRIPA"], []),
    ("RA", "dolex", ["RAPIDA ACCION"], []),
    # "AVANZADO" sale en Avanzado x10 y en Rápida Acción (DC-4): solo dice el grupo.
    ("G:dolex-verdes", "dolex", ["AVANZADO"], []),
    ("VO", "voltaren", [], []),
    ("SC", "scott", [], []),
    ("CE", "centrum", [], []),
    ("CA", "caltrate", [], []),
    ("SD_PC", "sensodyne", ["PROTECCION COMPLETA|COMPLETE PROTECTION"], []),
    ("SD_RP", "sensodyne", ["REPARA|REPAIR"], []),
    ("SD_RA", "sensodyne", ["RAPIDO ALIVIO|RAPID RELIEF"], []),
    ("SD_SE", "sensodyne", ["ENCIAS|GUM"], []),
    ("G:sensodyne", "sensodyne", [], []),
    ("CG_TB", "corega", ["TABS"], []),
    ("CG_CR", "corega", ["MENTA|SIN SABOR|CREMA|ADHESIVA"], []),
    ("G:corega", "corega", [], []),
    ("TD_LU", "today", ["LUBRICADO"], []),
    ("TD_TP", "today", ["TRIPLE PLEASURE"], []),
    ("TD_PG", "today", ["PUNTO G"], []),
    ("TD_LA", "today", ["LONG ACTION"], []),
    ("TD_HS", "today", ["HOT SENSATION"], []),
    ("TD_RS", "today", ["REAL SENSATION"], []),
    ("G:today", "today", [], []),
]


def tiene(texto: str, palabra: str) -> bool:
    """Palabra o frase como unidad; las palabras largas admiten un error de lectura del OCR."""
    if re.search(rf"(?<![A-Z0-9]){re.escape(palabra)}(?![A-Z0-9])", texto):
        return True
    if " " in palabra or len(palabra) < 6:
        return False
    return any(fuzz.ratio(palabra, p) >= 88 for p in texto.split())


def proponer_producto(texto: str) -> str | None:
    """Código propuesto para una caja según el texto leído dentro de ella, o None si no es seguro."""
    familias = {f for f, marcas in MARCAS_HALEON.items() if any(tiene(texto, m) for m in marcas)}
    competencia = any(tiene(texto, m) for m in MARCAS_COMPETENCIA)
    if competencia:
        return "NH" if not familias else None
    if len(familias) != 1:
        return None  # sin marca o con dos marcas (lectura que cruza cajas): no se adivina
    familia = familias.pop()
    for cod, fam, todas, ninguna in REGLAS:
        if fam != familia:
            continue
        if all(any(tiene(texto, alt) for alt in req.split("|")) for req in todas) \
                and not any(tiene(texto, p) for p in ninguna):
            return cod
    return None


def detectar(detector: Detector, rgb: np.ndarray) -> tuple[np.ndarray, int | None, float | None]:
    """Primera pasada completa; si las cajas salen pequeñas para el detector, otra por mosaicos."""
    cajas = detector.detectar(rgb)
    lado = max(rgb.shape[:2])
    if len(cajas) == 0:
        return detector.detectar(rgb, mosaico=1600), 1600, None
    alto = float(np.median(cajas[:, 3] - cajas[:, 1]))
    mosaico = max(MOSAICO_MINIMO, round(LADO * alto / ALTO_OBJETIVO))
    if mosaico >= 0.9 * lado:
        return cajas, None, alto
    return detector.detectar(rgb, mosaico=mosaico), mosaico, alto


def frase_de(texto: str) -> tuple[str, str | None] | None:
    """Etiqueta de estructura y tipo de entrepaño si la línea es la frase de un riel o de Today."""
    for clave, (cod, tipo) in RIELES.items():
        if any(catalogo.coincide(f, texto) for f in catalogo.RIELES_HALEON[clave]):
            return cod, tipo
    for frase, cod in TODAY.items():
        if catalogo.coincide(frase, texto):
            return cod, None
    for fragmentos in catalogo.RIELES_COMPETENCIA.values():
        if any(catalogo.coincide(f, texto) for f in fragmentos):
            return "RIEL_COMPETENCIA", None
    return None


def agrupar_frases(lineas: list[dict]) -> list[dict]:
    """Une las líneas de una misma frase partida por el OCR ("ALIVIA DOLORES" / "FUERTES DE ESPAL")."""
    frases = []
    for linea in lineas:
        hallazgo = frase_de(catalogo.normalizar(linea["texto"]))
        if not hallazgo:
            continue
        cod, tipo = hallazgo
        x1, y1, x2, y2 = linea["caja"]
        for f in frases:
            fx1, fy1, fx2, fy2 = f["caja"]
            alto = max(y2 - y1, fy2 - fy1)
            misma_fila = min(y2, fy2) - max(y1, fy1) > 0.5 * min(y2 - y1, fy2 - fy1)
            cerca = max(x1, fx1) - min(x2, fx2) < 3 * alto
            if f["codigo"] == cod and f["tipo"] == tipo and misma_fila and cerca:
                f["puntos"] += linea["puntos"]
                f["textos"].append(linea["texto"])
                f["caja"] = [min(x1, fx1), min(y1, fy1), max(x2, fx2), max(y2, fy2)]
                break
        else:
            frases.append({"codigo": cod, "tipo": tipo, "puntos": list(linea["puntos"]),
                           "textos": [linea["texto"]], "caja": list(linea["caja"])})
    for f in frases:
        rectangulo = cv2.minAreaRect(np.asarray(f["puntos"], dtype=np.float32))
        f["puntos"] = cv2.boxPoints(rectangulo).tolist()
    return frases


def texto_en_caja(caja: np.ndarray, lineas: list[dict]) -> str:
    x1, y1, x2, y2 = caja[:4]
    dentro = [l for l in lineas
              if x1 <= (l["caja"][0] + l["caja"][2]) / 2 <= x2 and y1 <= (l["caja"][1] + l["caja"][3]) / 2 <= y2]
    return " ".join(catalogo.normalizar(l["texto"]) for l in dentro)


def _pct(v: float, total: int) -> float:
    return round(100 * min(max(float(v), 0.0), total) / total, 3)


def resultados_label_studio(cajas: np.ndarray, propuestas: list[str | None], frases: list[dict],
                            ancho: int, alto: int) -> list[dict]:
    caras = etiquetas.todas_las_caras()
    comun = {"to_name": "foto", "original_width": ancho, "original_height": alto, "image_rotation": 0}
    resultados = []
    for (x1, y1, x2, y2, puntaje), cod in zip(cajas, propuestas):
        resultados.append({
            **comun, "id": uuid.uuid4().hex[:10], "from_name": "cara", "type": "rectanglelabels",
            "score": round(float(puntaje), 3),
            "value": {"x": _pct(x1, ancho), "y": _pct(y1, alto), "width": _pct(x2 - x1, ancho),
                      "height": _pct(y2 - y1, alto), "rotation": 0,
                      "rectanglelabels": [caras[cod or "CARA"]["valor"]]},
        })
    for f in frases:
        id_region = uuid.uuid4().hex[:10]
        puntos = [[_pct(x, ancho), _pct(y, alto)] for x, y in f["puntos"]]
        resultados.append({**comun, "id": id_region, "from_name": "estructura", "type": "polygonlabels",
                           "value": {"points": puntos, "closed": True,
                                     "polygonlabels": [etiquetas.valor_estructura(f["codigo"])]}})
        resultados.append({**comun, "id": id_region, "from_name": "texto", "type": "textarea",
                           "value": {"points": puntos, "text": [" / ".join(f["textos"])]}})
        if f["tipo"]:
            resultados.append({**comun, "id": id_region, "from_name": "tipo_riel", "type": "choices",
                               "value": {"points": puntos, "choices": [f["tipo"]]}})
    codigos = {f["codigo"] for f in frases}
    zona = ("Zona Haleon con riel" if "RIEL_HALEON" in codigos
            else "Zona de Today" if codigos & {"BASE_TODAY", "TIRA_TODAY"} else "Zona no encontrada")
    resultados.append({"id": uuid.uuid4().hex[:10], "from_name": "zona_foto", "to_name": "foto",
                       "type": "choices", "value": {"choices": [zona]}})
    return resultados


def procesar(foto: Path, lector: Lector, detector: Detector) -> tuple[dict, dict]:
    inicio = time.perf_counter()
    rgb, meta = abrir(foto)
    destino = IMAGENES / grupo(foto) / f"{nombre(foto)}.jpg"
    destino.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb).save(destino, quality=92)

    cajas, mosaico, alto_caja = detectar(detector, rgb)
    lineas = lector.leer(rgb)
    frases = agrupar_frases(lineas)
    textos_de_riel = {id(l) for l in lineas if frase_de(catalogo.normalizar(l["texto"]))}
    lineas_producto = [l for l in lineas if id(l) not in textos_de_riel]
    propuestas = [proponer_producto(texto_en_caja(c, lineas_producto)) for c in cajas]

    ancho, alto = meta["ancho"], meta["alto"]
    resultados = resultados_label_studio(cajas, propuestas, frases, ancho, alto)
    tarea = {
        "data": {"imagen": f"{URL_IMAGENES}/{grupo(foto)}/{nombre(foto)}.jpg", "foto": nombre(foto),
                 "grupo": grupo(foto), "original": str(foto.relative_to(RAIZ))},
        "predictions": [{"model_version": MODELO, "result": resultados,
                         "score": round(float(np.mean(cajas[:, 4])), 3) if len(cajas) else 0.0}],
    }
    resumen = {
        "foto": nombre(foto), "grupo": grupo(foto), "megapixeles": round(ancho * alto / 1e6, 1),
        "cajas": len(cajas), "mosaico": mosaico,
        "alto_caja_px": round(alto_caja, 1) if alto_caja else None,
        "con_producto": sum(1 for p in propuestas if p and not p.startswith("G:")),
        "con_grupo": sum(1 for p in propuestas if p and p.startswith("G:")),
        "no_haleon": sum(1 for p in propuestas if p == "NH"),
        "estructura": sorted(f["codigo"] + (f":{f['tipo']}" if f["tipo"] else "") for f in frases),
        "segundos": round(time.perf_counter() - inicio, 1),
    }
    return tarea, resumen


def resumir(resumenes: list[dict]) -> str:
    total = sum(r["cajas"] for r in resumenes)
    producto = sum(r["con_producto"] for r in resumenes)
    grupo_ = sum(r["con_grupo"] for r in resumenes)
    lineas = ["# Preanotación", "", f"Modelo: `{MODELO}`", "",
              f"- fotos: {len(resumenes)}; cajas propuestas: {total}",
              f"- con producto propuesto por OCR: {producto} ({round(100 * producto / max(total, 1))} %); "
              f"solo con grupo: {grupo_}; el resto queda como CARA sin clasificar",
              f"- tiempo mediano por foto: {statistics.median(r['segundos'] for r in resumenes)} s", "",
              "| foto | grupo | MP | cajas | mosaico | alto caja (px) | producto | grupo | NH | estructura |",
              "|---|---|---|---|---|---|---|---|---|---|"]
    for r in resumenes:
        lineas.append(f"| {r['foto']} | {r['grupo']} | {r['megapixeles']} | {r['cajas']} | {r['mosaico'] or '—'} | "
                      f"{r['alto_caja_px']} | {r['con_producto']} | {r['con_grupo']} | {r['no_haleon']} | "
                      f"{', '.join(r['estructura']) or '—'} |")
    return "\n".join(lineas) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--carpeta", type=Path, default=FOTOS, help="carpeta de fotos (por defecto, mock de fotos)")
    parser.add_argument("--limite", type=int, default=None, help="procesar solo las primeras N fotos")
    args = parser.parse_args()

    fotos = listar_fotos(args.carpeta.resolve())[: args.limite]
    lector, detector = Lector(), Detector()
    tareas, resumenes = [], []
    for i, foto in enumerate(fotos, 1):
        tarea, resumen = procesar(foto, lector, detector)
        tareas.append(tarea)
        resumenes.append(resumen)
        print(f"[{i}/{len(fotos)}] {resumen['foto']} cajas={resumen['cajas']} mosaico={resumen['mosaico']} "
              f"producto={resumen['con_producto']} estructura={resumen['estructura']}", flush=True)

    SALIDAS.mkdir(parents=True, exist_ok=True)
    (SALIDAS / "tareas.json").write_text(json.dumps(tareas, ensure_ascii=False))
    texto = resumir(resumenes)
    (SALIDAS / "resumen.md").write_text(texto)
    print(texto)


if __name__ == "__main__":
    main()
