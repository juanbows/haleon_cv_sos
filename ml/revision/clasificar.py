"""Propone, por foto de un lote, si muestra una zona Haleon, de qué sección y con qué rieles.

Cruza el inventario (inventario.py) con el OCR (rieles_lote.py). Es una PROPUESTA de la máquina: la
revisa Claude en el chat (MODELO §16) y la confirma, con la fuente registrada en el archivo.

Uso (desde la raíz):  ml/.venv/bin/python ml/revision/clasificar.py datos/campana/lote-01
Escribe <lote>/clasificacion.json (conserva las revisiones ya hechas) y un resumen en pantalla.
"""
import argparse
import json
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
OTC = {"dolex", "dolex_ninos", "espalda_cuello", "advitabs", "gripa_max", "centrum", "advil_max_cabezote"}


def proponer(ocr: dict) -> dict:
    rieles = set(ocr.get("rieles", {}))
    secciones = []
    if rieles & OTC:
        secciones.append("OTC")
    if "sensodyne" in rieles:
        secciones.append("Cuidado Oral")
    if "today" in rieles:
        secciones.append("Today")
    return {"zona_haleon": bool(secciones), "secciones": secciones, "rieles": sorted(rieles),
            "competencia": sorted(ocr.get("competencia", {}))}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    inventario = json.loads((carpeta / "inventario.json").read_text())["fotos"]
    ocr = json.loads((RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "ocr.json").read_text())
    ruta = carpeta / "clasificacion.json"
    previa = json.loads(ruta.read_text())["fotos"] if ruta.exists() else {}
    salida = {}
    for f in inventario:
        if f["en_banco"]:
            continue
        propuesta = proponer(ocr.get(f["archivo"], {}))
        anterior = previa.get(f["archivo"], {})
        salida[f["archivo"]] = {"original": f["original"], "visita": f["visita"], "propuesta_ocr": propuesta,
                                "revision": anterior.get("revision")}  # {zona_haleon, secciones, notas, fuente, fecha}
    ruta.write_text(json.dumps({"lote": carpeta.name, "fotos": salida}, ensure_ascii=False, indent=1) + "\n",
                    encoding="utf-8")
    con_zona = [a for a, v in salida.items() if v["propuesta_ocr"]["zona_haleon"]]
    print(f"{len(salida)} fotos nuevas · con zona Haleon por OCR: {len(con_zona)}")
    print("secciones:", dict(Counter(s for v in salida.values() for s in v["propuesta_ocr"]["secciones"])))
    print("rieles:", dict(Counter(r for v in salida.values() for r in v["propuesta_ocr"]["rieles"])))


if __name__ == "__main__":
    main()
