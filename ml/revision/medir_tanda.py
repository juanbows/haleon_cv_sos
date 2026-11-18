"""Qué tan bien propuso la cadena en una tanda ya etiquetada (PRUEBAS_MODELO §11).

Compara las propuestas de la cadena (estado y producto de cada caja) con las etiquetas finales de la tanda.
Con --propuestas se elige qué corrida medir: `propuestas` (la que se revisó) o `propuestas-banco` (la de
solo galería del banco, guardada antes de ampliar la galería). Las cajas son las mismas en las dos
corridas (cadena_lote.py --reusar-cajas), así que la comparación es caja a caja.

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/medir_tanda.py datos/campana/lote-01 tanda-2
    ml/.venv/bin/python ml/revision/medir_tanda.py datos/campana/lote-01 tanda-2 --propuestas propuestas-banco
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))
from banco import GRUPO, grupo_de  # noqa: E402

ESTADOS = ("haleon", "duda", "cerca", "no-haleon")


def es_haleon(etiqueta: str) -> bool:
    g = grupo_de(etiqueta) if etiqueta not in ("X", "UNK") else None
    return g not in (None, "no-haleon")


def medir(carpeta: Path, tanda: str, propuestas: str) -> dict:
    tandas = json.loads((carpeta / "tandas.json").read_text())
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / propuestas
    etiquetas = RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas"
    por_estado = {e: Counter() for e in ESTADOS}
    total = Counter()
    for foto in tandas["tandas"][tanda]:
        prop = {c["n"]: c for c in json.loads((base / f"{foto}.json").read_text())["cajas"]}
        for c in json.loads((etiquetas / f"{foto}.json").read_text())["cajas"]:
            e = c["etiqueta"]
            h = es_haleon(e)
            total["cajas"] += 1
            total["haleon"] += h
            if c.get("origen") == "manual":
                total["omitidas"] += 1
                continue
            p = prop[c["n"]]
            k = por_estado[p["estado"]]
            k["n"] += 1
            if p["estado"] in ("haleon", "duda"):
                if e in ("X", "UNK"):
                    k[e] += 1
                elif not h:
                    k["no Haleon"] += 1
                elif e == p["propuesta_imagen"]:
                    k["producto"] += 1
                elif grupo_de(e) == GRUPO[p["propuesta_imagen"]]:
                    k["mismo grupo"] += 1
                else:
                    k["otro grupo"] += 1
                total["aceptadas_haleon"] += h
            elif h:
                k["era Haleon"] += 1
            else:
                k[e if e in ("X", "UNK") else "ok"] += 1
    return {"estados": {e: dict(v) for e, v in por_estado.items()}, "total": dict(total)}


def resumen(r: dict) -> str:
    t, s = r["total"], r["estados"]
    acept = s["haleon"].get("n", 0) + s["duda"].get("n", 0)
    bien = sum(s[e].get("producto", 0) for e in ("haleon", "duda"))
    grupo = bien + sum(s[e].get("mismo grupo", 0) for e in ("haleon", "duda"))
    lineas = [
        f"cajas {t['cajas']} · Haleon {t['haleon']} · omitidas por el detector {t.get('omitidas', 0)}",
        f"Haleon aceptadas: {t.get('aceptadas_haleon', 0)} de {t['haleon']} "
        f"({100 * t.get('aceptadas_haleon', 0) / max(1, t['haleon']):.1f} %)",
        f"aceptadas o en duda: {acept} · producto correcto {bien} ({100 * bien / max(1, acept):.1f} %) · "
        f"grupo correcto {grupo} ({100 * grupo / max(1, acept):.1f} %)",
        f"a revisar (aceptadas, duda y cercanas): {acept + s['cerca'].get('n', 0)}",
    ]
    for e in ESTADOS:
        lineas.append(f"  {e:10s} {s[e]}")
    return "\n".join(lineas)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("tanda")
    parser.add_argument("--propuestas", default="propuestas")
    parser.add_argument("--json", action="store_true", help="salida en JSON")
    args = parser.parse_args()
    r = medir(args.lote.resolve(), args.tanda, args.propuestas)
    print(json.dumps(r, ensure_ascii=False, indent=1) if args.json else resumen(r))


if __name__ == "__main__":
    main()
