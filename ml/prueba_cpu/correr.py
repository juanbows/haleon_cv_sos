"""Prueba de factibilidad en CPU sobre las fotos de ejemplo, sin entrenar nada.

Mide, por foto:
  1. si el OCR lee las frases de los rieles (y con qué ancho, para separarlas de avisos);
  2. qué palabras de marca y variante se leen con el original y con la foto reducida a 765 px;
  3. cuántas cajas encuentra el detector genérico, en la imagen completa y por mosaicos;
  4. cuánto tarda cada paso.

Uso (desde la raíz del repositorio):
    ml/.venv/bin/python ml/prueba_cpu/correr.py [--limite N]

Escribe en ml/.salidas/prueba_cpu/ (no se versiona): resultados.json, resumen.md y las fotos
anotadas. Ninguna salida debe copiarse al repositorio: contienen fotos reales.
"""
import argparse
import json
import statistics
import time
from collections import Counter

import cv2
import numpy as np

import catalogo
from comun import SALIDAS, abrir, grupo, listar_fotos, nombre, reducir
from detector import Detector
from lector import Lector

LADO_FORMULARIO = 765
MOSAICO = 1600


def cronometrar(funcion, *args, **kwargs):
    inicio = time.perf_counter()
    resultado = funcion(*args, **kwargs)
    return resultado, round(time.perf_counter() - inicio, 2)


def cajas_con_texto(cajas: np.ndarray, lineas: list[dict]) -> float:
    """Fracción de cajas detectadas que contienen una línea con marca o variante."""
    centros = [((l["caja"][0] + l["caja"][2]) / 2, (l["caja"][1] + l["caja"][3]) / 2)
               for l in lineas if catalogo.linea_con_palabra(l)]
    if len(cajas) == 0:
        return 0.0
    con_texto = sum(any(x1 <= cx <= x2 and y1 <= cy <= y2 for cx, cy in centros)
                    for x1, y1, x2, y2, _ in cajas)
    return round(con_texto / len(cajas), 3)


def anotar(rgb: np.ndarray, cajas: np.ndarray, rieles: dict, destino) -> None:
    lienzo = np.ascontiguousarray(rgb[:, :, ::-1])
    grosor = max(2, rgb.shape[1] // 600)
    for x1, y1, x2, y2, _ in cajas:
        cv2.rectangle(lienzo, (int(x1), int(y1)), (int(x2), int(y2)), (60, 220, 60), grosor)
    for tipo, hallazgos in rieles.items():
        for h in hallazgos:
            x1, y1, x2, y2 = map(int, h["caja"])
            cv2.rectangle(lienzo, (x1, y1), (x2, y2), (255, 0, 255), grosor * 2)
            cv2.putText(lienzo, tipo, (x1, max(0, y1 - 8)), cv2.FONT_HERSHEY_SIMPLEX,
                        rgb.shape[1] / 1500, (255, 0, 255), grosor)
    escala = 1600 / max(lienzo.shape[:2])
    lienzo = cv2.resize(lienzo, None, fx=escala, fy=escala, interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(destino), lienzo, [cv2.IMWRITE_JPEG_QUALITY, 85])


def procesar(foto, lector: Lector, detector: Detector) -> dict:
    (rgb, meta), t_abrir = cronometrar(abrir, foto)
    lineas, t_ocr = cronometrar(lector.leer, rgb)
    pequena = reducir(rgb, LADO_FORMULARIO)
    lineas_765, t_ocr_765 = cronometrar(lector.leer, pequena)
    cajas, t_det = cronometrar(detector.detectar, rgb)
    cajas_mosaico, t_det_mosaico = cronometrar(detector.detectar, rgb, mosaico=MOSAICO)

    rieles = catalogo.rieles_en(lineas, meta["ancho"], catalogo.RIELES_HALEON)
    rieles_765 = catalogo.rieles_en(lineas_765, pequena.shape[1], catalogo.RIELES_HALEON)
    competencia = catalogo.rieles_en(lineas, meta["ancho"], catalogo.RIELES_COMPETENCIA)
    anotar(rgb, cajas, rieles, SALIDAS / "anotadas" / f"{nombre(foto)}.jpg")
    anotar(rgb, cajas_mosaico, {}, SALIDAS / "anotadas" / f"{nombre(foto)}_mosaico.jpg")

    return {
        "foto": nombre(foto),
        "grupo": grupo(foto),
        **meta,
        "megapixeles": round(meta["ancho"] * meta["alto"] / 1e6, 1),
        "tiempos_s": {"abrir": t_abrir, "ocr": t_ocr, "ocr_765": t_ocr_765,
                      "detector": t_det, "detector_mosaico": t_det_mosaico},
        "lineas_leidas": len(lineas),
        "lineas_leidas_765": len(lineas_765),
        "rieles": {t: [h["ancho_relativo"] for h in v] for t, v in rieles.items()},
        "textos_de_riel": {t: [h["texto"] for h in v] for t, v in rieles.items()},
        "rieles_765": sorted(rieles_765),
        "competencia": {t: [h["texto"] for h in v] for t, v in competencia.items()},
        "palabras": dict(catalogo.palabras_en(lineas)),
        "palabras_765": dict(catalogo.palabras_en(lineas_765)),
        "cajas": len(cajas),
        "cajas_mosaico": len(cajas_mosaico),
        "cajas_con_texto": cajas_con_texto(cajas, lineas),
        "lineas": [{"texto": l["texto"], "caja": l["caja"]} for l in lineas],
        "alto_mediano_caja_px": round(float(np.median(cajas[:, 3] - cajas[:, 1])), 1) if len(cajas) else None,
    }


def evaluar_rieles(resultados: list[dict], clave: str = "rieles") -> dict:
    vp = fn = fp = fp_fuera = 0
    for r in resultados:
        hallados = set(r[clave])
        esperados = catalogo.REFERENCIA.get(r["foto"])
        if esperados is None:
            fp_fuera += len(hallados)
            continue
        vp += len(hallados & esperados)
        fn += len(esperados - hallados)
        fp += len(hallados - esperados)
    return {"verdaderos": vp, "faltantes": fn, "falsos_en_programa": fp, "falsos_fuera": fp_fuera,
            "recall": round(vp / (vp + fn), 3) if vp + fn else None}


def resumir(resultados: list[dict]) -> str:
    def mediana(clave):
        return round(statistics.median(r["tiempos_s"][clave] for r in resultados), 1)

    originales = [r for r in resultados if r["megapixeles"] >= 9]
    lineas = ["# Prueba en CPU sobre las fotos de ejemplo", ""]
    lineas += ["## Tiempos (mediana por foto, s)", ""]
    lineas += [f"- {c}: {mediana(c)}" for c in ("abrir", "ocr", "ocr_765", "detector", "detector_mosaico")]
    for clave, titulo in (("rieles", "original"), ("rieles_765", "reducida a 765 px")):
        e = evaluar_rieles(resultados, clave)
        lineas += ["", f"## Rieles Haleon por OCR ({titulo})", "",
                   f"- encontrados {e['verdaderos']}, faltantes {e['faltantes']}, recall {e['recall']}",
                   f"- falsos en fotos del programa: {e['falsos_en_programa']}; en fotos de fuera: {e['falsos_fuera']}"]
    lineas += ["", "## Rieles por foto (programa)", "", "| foto | esperados | leídos (ancho relativo) | a 765 px |", "|---|---|---|---|"]
    for r in resultados:
        if r["foto"] in catalogo.REFERENCIA:
            leidos = ", ".join(f"{t} ({max(v)})" for t, v in sorted(r["rieles"].items())) or "—"
            lineas.append(f"| {r['foto']} | {', '.join(sorted(catalogo.REFERENCIA[r['foto']])) or '—'} | {leidos} | {', '.join(r['rieles_765']) or '—'} |")
    falsos = [(r["foto"], t, max(v)) for r in resultados if r["foto"] not in catalogo.REFERENCIA for t, v in r["rieles"].items()]
    lineas += ["", "## Frases de riel leídas en fotos de fuera del programa", ""]
    lineas += [f"- {f}: {t} (ancho {a})" for f, t, a in falsos] or ["- ninguna"]
    total, total_765 = Counter(), Counter()
    for r in originales:
        total.update(r["palabras"])
        total_765.update(r["palabras_765"])
    lineas += ["", f"## Palabras de marca y variante leídas ({len(originales)} originales)", "",
               f"- original: {sum(total.values())} lecturas, {len(total)} palabras distintas",
               f"- reducida a 765 px: {sum(total_765.values())} lecturas, {len(total_765)} palabras distintas", "",
               "| palabra | original | 765 px |", "|---|---|---|"]
    for palabra, n in total.most_common():
        lineas.append(f"| {palabra} | {n} | {total_765.get(palabra, 0)} |")
    lineas += ["", "## Detector (imagen completa / mosaicos de 1600 px)", "",
               "| foto | grupo | MP | cajas | cajas en mosaico | % cajas con texto | alto mediano (px) |", "|---|---|---|---|---|---|---|"]
    for r in resultados:
        lineas.append(f"| {r['foto']} | {r['grupo']} | {r['megapixeles']} | {r['cajas']} | {r['cajas_mosaico']} | "
                      f"{round(100 * r['cajas_con_texto'])} | {r['alto_mediano_caja_px']} |")
    competencia = [(r["foto"], t) for r in resultados for t in r["competencia"]]
    lineas += ["", "## Rieles de la competencia leídos", ""] + ([f"- {f}: {t}" for f, t in competencia] or ["- ninguno"])
    return "\n".join(lineas) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limite", type=int, default=None, help="procesar solo las primeras N fotos")
    args = parser.parse_args()

    (SALIDAS / "anotadas").mkdir(parents=True, exist_ok=True)
    fotos = listar_fotos()[: args.limite]
    lector, detector = Lector(), Detector()
    resultados = []
    for i, foto in enumerate(fotos, 1):
        r = procesar(foto, lector, detector)
        resultados.append(r)
        print(f"[{i}/{len(fotos)}] {r['foto']} ocr={r['tiempos_s']['ocr']}s cajas={r['cajas']} rieles={sorted(r['rieles'])}", flush=True)

    (SALIDAS / "resultados.json").write_text(json.dumps(resultados, ensure_ascii=False, indent=1))
    resumen = resumir(resultados)
    (SALIDAS / "resumen.md").write_text(resumen)
    print(resumen)


if __name__ == "__main__":
    main()
