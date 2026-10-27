"""Aplica etiquetas verificadas a las cajas de una foto y las guarda en datos/etiquetas/cajas/.

La primera vez copia las cajas candidatas (ml/.salidas/experimentos/candidatos/<foto>.json). Después
solo cambia la etiqueta de las cajas indicadas. Las asignaciones van por número de caja o por rango:

    ml/.venv/bin/python ml/experimentos/etiquetar.py 20261008_144049 "1-2 NH; 3-5 BB; 13 N2C; 19-20 X"

Una nota opcional va entre paréntesis después de la etiqueta: "13 N2C (masticables)".

La posición en profundidad va después de la etiqueta: "36-45 NH fondo" o "8 NH frente". Una caja de
"fondo" está detrás de la primera fila (se ve por encima o entre las del frente): no es una cara y no
puede ser intruso. Si se escribe solo la posición con "=" se conserva la etiqueta: "36-45 = fondo".

Cajas que el detector no encontró: "+ x1,y1,x2,y2 ETIQUETA (nota)", con coordenadas en píxeles del
mapa (<foto>_mapa.jpg, lado mayor de 2000 px). Quedan con origen "manual": cuentan como omisiones del
detector en la prueba E3 y entran a las pruebas de identidad como cualquier otra caja.

Con --estado muestra cuántas cajas faltan por etiquetar.
"""
import argparse
import re
from datetime import date

from banco import ETIQUETAS, SALIDAS, es_valida, escribir_json, leer_json


def cargar(foto: str) -> dict:
    ruta = ETIQUETAS / "cajas" / f"{foto}.json"
    datos = leer_json(ruta)
    if datos is None:
        candidatos = leer_json(SALIDAS / "candidatos" / f"{foto}.json")
        if candidatos is None:
            raise SystemExit(f"No hay candidatos para {foto}: corre candidatos.py primero")
        datos = {"foto": foto, "visita": candidatos["visita"], "ancho": candidatos["ancho"],
                 "alto": candidatos["alto"], "detector": "YOLO11s SKU-110K, modo combinado",
                 "cajas": [{"n": c["n"], "caja": c["caja"], "propuesta": c["propuesta"],
                            "etiqueta": None, "nota": ""} for c in candidatos["cajas"]]}
    return datos


def aplicar(datos: dict, asignaciones: str) -> list[str]:
    por_numero = {c["n"]: c for c in datos["cajas"]}
    escala = max(datos["ancho"], datos["alto"]) / 2000
    errores = []
    for parte in filter(None, (p.strip() for p in asignaciones.split(";"))):
        nueva = re.fullmatch(r"\+\s*(\d+),(\d+),(\d+),(\d+)\s+(\S+)(?:\s*\((.*)\))?", parte)
        if nueva:
            x1, y1, x2, y2 = (round(int(v) * escala, 1) for v in nueva.groups()[:4])
            etiqueta, nota = nueva[5], (nueva[6] or "").strip()
            if not es_valida(etiqueta):
                errores.append(f"etiqueta desconocida: '{etiqueta}' en '{parte}'")
                continue
            if any(c.get("origen") == "manual" and c["caja"] == [x1, y1, x2, y2] for c in datos["cajas"]):
                continue  # ya agregada en una corrida anterior
            n = max(por_numero) + 1
            caja = {"n": n, "caja": [x1, y1, x2, y2], "propuesta": None, "etiqueta": etiqueta,
                    "nota": nota or "omitida por el detector", "origen": "manual"}
            datos["cajas"].append(caja)
            por_numero[n] = caja
            continue
        m = re.fullmatch(r"(\d+)(?:-(\d+))?\s+(\S+)(?:\s+(fondo|frente))?(?:\s*\((.*)\))?", parte)
        if not m:
            errores.append(f"no se entiende: '{parte}'")
            continue
        desde, hasta, etiqueta, posicion, nota = int(m[1]), int(m[2] or m[1]), m[3], m[4], (m[5] or "").strip()
        if etiqueta == "=" and not posicion:
            errores.append(f"'=' solo sirve con una posición (fondo o frente): '{parte}'")
            continue
        if etiqueta != "=" and not es_valida(etiqueta):
            errores.append(f"etiqueta desconocida: '{etiqueta}' en '{parte}'")
            continue
        for n in range(desde, hasta + 1):
            if n not in por_numero:
                errores.append(f"no existe la caja {n}")
                continue
            if etiqueta != "=":
                por_numero[n]["etiqueta"] = etiqueta
            if posicion:
                por_numero[n]["fondo"] = posicion == "fondo"
            if nota:
                por_numero[n]["nota"] = nota
    return errores


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("foto")
    parser.add_argument("asignaciones", nargs="?", default="")
    parser.add_argument("--estado", action="store_true")
    args = parser.parse_args()
    datos = cargar(args.foto)
    errores = aplicar(datos, args.asignaciones)
    if errores:
        raise SystemExit("Nada se guardó:\n  " + "\n  ".join(errores))
    datos["revisado"] = date.today().isoformat()
    escribir_json(ETIQUETAS / "cajas" / f"{args.foto}.json", datos)
    faltan = [c["n"] for c in datos["cajas"] if c["etiqueta"] is None]
    distintas = sum(1 for c in datos["cajas"] if c["etiqueta"] and c["propuesta"] and c["etiqueta"] != c["propuesta"])
    print(f"{args.foto}: {len(datos['cajas'])} cajas · faltan {len(faltan)} · propuestas corregidas {distintas}")
    if faltan and args.estado:
        print("sin etiqueta:", faltan)


if __name__ == "__main__":
    main()
