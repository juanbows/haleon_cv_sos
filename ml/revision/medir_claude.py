"""Cadena sola frente a cadena + revisión de Claude Code, en todas las fotos revisadas de una tanda
(PRUEBAS_MODELO §11.6).

Por foto: grupos con el conteo exacto, dictamen cumple/no cumple igual a la verdad (grupo × categoría, mínimos
del resto del país), cajas Haleon encontradas y cajas por revisar, con y sin la revisión. También el tiempo y
el uso de cada llamada, y los cambios de Claude por tipo. Cuenta cajas visibles en toda la foto (sin E7 ni
zona). La verdad son las etiquetas del lote, también de Claude (en el chat): la comparación es informativa.

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/medir_claude.py datos/campana/lote-01 tanda-2
Escribe ml/.salidas/revision/<lote>/claude/resumen-<tanda>.md y .json.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "revision"))
from ficha_lote import decisiones, medir  # noqa: E402
from banco import GRUPO  # noqa: E402


def cambios(prop: dict, claude: dict) -> Counter:
    """Cambios de Claude que mueven el conteo, por tipo."""
    antes = {d["n"]: d for d in decisiones(prop, None)}
    tipos = Counter()
    for d in decisiones(prop, claude):
        if d["n"] is None:
            tipos["caja nueva" if d["contar"] else "caja nueva de fondo (no cuenta)"] += 1
            continue
        a = antes[d["n"]]
        if d["productos"] == a["productos"]:
            continue
        if not a["productos"]:
            tipos["rechazada que pasa a Haleon"] += 1
        elif not d["productos"]:
            tipos["aceptada que sale (no Haleon, X o UNK)"] += 1
        elif len(d["productos"]) > 1:
            tipos["caja doble"] += 1
        else:
            tipos["otro producto"] += 1
    return tipos


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("tanda")
    parser.add_argument("--propuestas", default="propuestas-curada")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    etiquetas = RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas"

    filas, faltan, total, tipos = [], [], Counter(), Counter()
    for foto in tandas["tandas"][args.tanda]:
        codigo = tandas["codigos"][foto]
        ruta = base / "claude" / codigo / "correcciones.json"
        if not ruta.exists():
            faltan.append(codigo)
            continue
        prop = json.loads((base / args.propuestas / f"{foto}.json").read_text())
        etiq = json.loads((etiquetas / f"{foto}.json").read_text())
        claude = json.loads(ruta.read_text())
        da, dd = decisiones(prop, None), decisiones(prop, claude)
        grupos = {GRUPO[p] for x in da + dd for p in x["productos"]}  # mismos grupos en las dos corridas
        a, d = medir(etiq, da, grupos), medir(etiq, dd, grupos)
        t = cambios(prop, claude)
        tipos.update(t)
        fila = {"codigo": codigo, "foto": foto, "haleon": a["haleon"], "grupos": d["grupos"],
                "exactos": [a["exactos"], d["exactos"]], "grupos_antes": a["grupos"],
                "dictamen": [a["dictamen_igual"], d["dictamen_igual"]], "dictamenes": [a["dictamen"], d["dictamen"]],
                "encontradas": [a["encontradas"], d["encontradas"]], "por_revisar": [a["por_revisar"], d["por_revisar"]],
                "cuenta": [a["cuenta"], d["cuenta"]], "segundos": claude["duracion_s"],
                "usd": claude.get("costo_equivalente_usd") or 0, "recortes": claude["recortes"],
                "cambios": sum(t.values()),
                "errores_despues": {k: v for k, v in d["errores"].items() if k != "bien" and not k.startswith(("recuperada por", "representada"))},
                "recuperadas": sum(v for k, v in d["errores"].items() if k.startswith(("recuperada por", "representada")))}
        filas.append(fila)
        for clave in ("exactos", "dictamen", "encontradas", "por_revisar", "cuenta", "dictamenes"):
            total[clave + "_antes"] += fila[clave][0]
            total[clave + "_despues"] += fila[clave][1]
        for clave in ("haleon", "grupos", "grupos_antes", "segundos", "usd", "recortes"):
            total[clave] += fila[clave]

    lineas = [f"# Revisión con Claude Code · {carpeta.name} · {args.tanda}", "",
              f"Generado por `ml/revision/medir_claude.py`. Cadena: `{args.propuestas}`. Cajas visibles en toda la foto; "
              "verdad = etiquetas del lote (también de Claude, en el chat): informativo hasta la validación humana.", "",
              "| Foto | Haleon | Grupos exactos | Dictamen igual | Haleon encontradas | Por revisar | Cambios de Claude | Tiempo | US$ eq. |",
              "|---|---|---|---|---|---|---|---|---|"]
    for f in filas:
        lineas.append(
            f"| {f['codigo']} | {f['haleon']} | {f['exactos'][0]}/{f['grupos_antes']} → **{f['exactos'][1]}/{f['grupos']}** | "
            f"{f['dictamen'][0]}/{f['dictamenes'][0]} → **{f['dictamen'][1]}/{f['dictamenes'][1]}** | "
            f"{f['encontradas'][0]} → **{f['encontradas'][1]}** | {f['por_revisar'][0]} → {f['por_revisar'][1]} | "
            f"{f['cambios']} | {f['segundos']:.0f} s | {f['usd']:.2f} |")
    if filas:
        lineas.append(
            f"| **Total ({len(filas)})** | {total['haleon']} | {total['exactos_antes']}/{total['grupos_antes']} → "
            f"**{total['exactos_despues']}/{total['grupos']}** | {total['dictamen_antes']}/{total['dictamenes_antes']} → "
            f"**{total['dictamen_despues']}/{total['dictamenes_despues']}** | {total['encontradas_antes']} → "
            f"**{total['encontradas_despues']}** | {total['por_revisar_antes']} → {total['por_revisar_despues']} | "
            f"{sum(f['cambios'] for f in filas)} | {total['segundos'] / 60:.0f} min | {total['usd']:.2f} |")
        lineas += ["", "**Cambios de Claude por tipo:**", ""] + [f"- {k}: {v}" for k, v in tipos.most_common()]
        lineas += ["", f"**Haleon que la cadena no vio y Claude recuperó con caja nueva o doble:** "
                   f"{sum(f['recuperadas'] for f in filas)}", ""]
        lineas += ["", "**Errores que quedan después de la revisión, frente a la verdad:**", ""]
        quedan = Counter()
        for f in filas:
            quedan.update(f["errores_despues"])
        lineas += [f"- {k}: {v}" for k, v in quedan.most_common()] or ["- ninguno"]
    if faltan:
        lineas += ["", f"Sin revisión de Claude todavía: {', '.join(faltan)}"]
    destino = base / "claude"
    (destino / f"resumen-{args.tanda}.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
    (destino / f"resumen-{args.tanda}.json").write_text(json.dumps(
        {"filas": filas, "total": dict(total), "tipos": dict(tipos), "faltan": faltan}, ensure_ascii=False,
        indent=1) + "\n")
    print("\n".join(lineas))


if __name__ == "__main__":
    main()
