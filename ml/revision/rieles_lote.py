"""OCR de un lote para saber qué fotos muestran una zona Haleon: frases de riel, Today y competencia.

Usa el lector y el catálogo de frases de la prueba en CPU (ml/prueba_cpu/). Las fotos de más de
4080 px de lado mayor se reducen a 4080 (el tamaño con que se midió el OCR, MODELO §12).

Uso (desde la raíz):  ml/.venv/bin/python ml/revision/rieles_lote.py datos/campana/lote-01
Escribe ml/.salidas/revision/<lote>/ocr.json (líneas leídas y rieles por foto).
"""
import argparse
import json
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "prueba_cpu"))

import catalogo  # noqa: E402
from comun import abrir, reducir  # noqa: E402
from lector import Lector  # noqa: E402

LADO_MAXIMO = 4080


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    inventario = json.loads((carpeta / "inventario.json").read_text())["fotos"]
    salida = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    salida.mkdir(parents=True, exist_ok=True)
    ruta = salida / "ocr.json"
    hechos = json.loads(ruta.read_text()) if ruta.exists() else {}
    lector = Lector()
    for i, f in enumerate(inventario, 1):
        if f["en_banco"] or f["archivo"] in hechos:
            continue
        inicio = time.perf_counter()
        rgb, _ = abrir(carpeta / f["archivo"])
        rgb = reducir(rgb, LADO_MAXIMO)
        lineas = lector.leer(rgb)
        ancho = rgb.shape[1]
        hechos[f["archivo"]] = {
            "ancho_ocr": ancho, "alto_ocr": rgb.shape[0],
            "rieles": {t: [h["texto"] for h in v] for t, v in catalogo.rieles_en(lineas, ancho, catalogo.RIELES_HALEON).items()},
            "competencia": {t: [h["texto"] for h in v]
                            for t, v in catalogo.rieles_en(lineas, ancho, catalogo.RIELES_COMPETENCIA).items()},
            "palabras": dict(catalogo.palabras_en(lineas)),
            "lineas": [{"texto": l["texto"], "caja": l["caja"]} for l in lineas],
        }
        ruta.write_text(json.dumps(hechos, ensure_ascii=False))  # se guarda foto a foto: se puede retomar
        print(f"[{i}/{len(inventario)}] {f['original']} {time.perf_counter() - inicio:.0f} s "
              f"rieles={sorted(hechos[f['archivo']]['rieles'])}", flush=True)


if __name__ == "__main__":
    main()
