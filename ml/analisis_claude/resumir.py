"""Junta los análisis por foto en un resumen por producto, para decidir la lista de productos.

Uso (desde la raíz):  ml/.venv/bin/python ml/analisis_claude/resumir.py
Lee y escribe en ml/.salidas/analisis_claude/ (no se versiona). El resumen no lleva nombres de
droguerías; las fotos se citan por su hora de toma.
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SALIDAS = RAIZ / "ml" / ".salidas" / "analisis_claude"
CATALOGO = RAIZ / "docs" / "CATALOGO_PRODUCTOS.md"


def codigos_del_catalogo() -> list[str]:
    texto = CATALOGO.read_text(encoding="utf-8")
    return list(dict.fromkeys(re.findall(r"^\| ([A-Z][A-Z0-9_]*) \|", texto, flags=re.M)))


def main() -> None:
    registros = [json.loads(p.read_text()) for p in sorted(SALIDAS.glob("*.json"))]
    validos = [r for r in registros if "analisis" in r]
    errores = [r for r in registros if "error" in r]

    por_codigo: dict[str, dict] = defaultdict(lambda: {"fotos": set(), "apariencias": Counter(), "colores": Counter(),
                                                       "textos": Counter(), "certeza": Counter(), "orientacion": Counter(),
                                                       "empaque": Counter(), "notas": []})
    nuevos, parecidos, material, evidencia = [], defaultdict(list), Counter(), defaultdict(list)
    for r in validos:
        a = r["analisis"]
        for p in a["productos_haleon"]:
            if p["codigo"] == "NUEVO":
                nuevos.append((r["foto"], p))
                continue
            c = por_codigo[p["codigo"]]
            c["fotos"].add(r["foto"])
            if p["apariencia"]:
                c["apariencias"][p["apariencia"]] += 1
            c["colores"][p["color_dominante"]] += 1
            c["textos"].update(t.upper() for t in p["texto_leido"])
            c["certeza"][p["certeza"]] += 1
            c["orientacion"][p["orientacion"]] += 1
            c["empaque"][p["empaque"]] += 1
            if p["nota"]:
                c["notas"].append(f"{r['foto']}: {p['nota']}")
        for q in a["parecidos_no_haleon"]:
            parecidos[q["se_parece_a"]].append((r["foto"], q))
        for m in a["material"]:
            material[(m["es_haleon"], m["tipo"], m["texto"].strip().upper()[:80])] += 1
        for e in a["evidencia_preguntas"]:
            evidencia[e["pregunta"]].append((r["foto"], e["evidencia"]))

    def top(contador: Counter, n: int = 6) -> str:
        return "; ".join(f"{k} ({v})" for k, v in contador.most_common(n)) or "—"

    costo = sum(r.get("costo_usd_aprox", 0) for r in registros)
    lineas = ["# Análisis con la API de Claude: evidencia para la lista de productos", "",
              f"- Fotos analizadas: {len(validos)} · con error: {len(errores)} · costo aproximado: US$ {costo:.2f}",
              f"- Modelo: {', '.join(sorted({r.get('modelo', '?') for r in validos}))} · esfuerzo: {', '.join(sorted({r.get('esfuerzo', '?') for r in validos}))}", ""]
    for r in errores:
        lineas.append(f"- Error en {r['foto']}: {r['error']}")

    lineas += ["", "## Productos de la lista vistos", "",
               "| código | fotos | apariencias | colores | textos leídos | empaque | orientación | certeza |", "|---|---|---|---|---|---|---|---|"]
    for codigo in sorted(por_codigo, key=lambda k: -len(por_codigo[k]["fotos"])):
        c = por_codigo[codigo]
        lineas.append(f"| {codigo} | {len(c['fotos'])} | {top(c['apariencias'])} | {top(c['colores'], 3)} | {top(c['textos'], 8)} | "
                      f"{top(c['empaque'], 3)} | {top(c['orientacion'], 3)} | {top(c['certeza'], 3)} |")
    no_vistos = [k for k in codigos_del_catalogo() if k not in por_codigo]
    lineas += ["", f"**Códigos de la lista que no aparecieron:** {', '.join(no_vistos) or 'ninguno'}", ""]

    lineas += ["## Notas del analista por producto", ""]
    for codigo, c in sorted(por_codigo.items()):
        for nota in c["notas"]:
            lineas.append(f"- **{codigo}** · {nota}")

    lineas += ["", "## Productos Haleon que no están en la lista", ""]
    lineas += [f"- {f}: {p['marca']} · {p['producto']} · textos: {', '.join(p['texto_leido'])} · {p['color_dominante']}, "
               f"{p['empaque']} · certeza {p['certeza']}. {p['nota']}" for f, p in nuevos] or ["- ninguno"]

    lineas += ["", "## Parecidos de la competencia (por producto Haleon)", ""]
    for codigo, lista in sorted(parecidos.items()):
        marcas = Counter(f"{q['marca']} {q['producto']}".strip() for _, q in lista)
        razones = {q["por_que"] for _, q in lista}
        lineas.append(f"- **{codigo}**: {top(marcas, 10)}. Por qué: {' | '.join(list(razones)[:4])}")

    lineas += ["", "## Material visto", "", "| Haleon | tipo | texto | veces |", "|---|---|---|---|"]
    for (es_haleon, tipo, texto), n in material.most_common():
        lineas.append(f"| {'sí' if es_haleon else 'no'} | {tipo} | {texto} | {n} |")

    lineas += ["", "## Evidencia para las preguntas abiertas", ""]
    for pregunta, lista in sorted(evidencia.items()):
        lineas.append(f"### {pregunta}")
        lineas += [f"- {f}: {e}" for f, e in lista]
        lineas.append("")

    (SALIDAS / "evidencia.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
    print("\n".join(lineas))


if __name__ == "__main__":
    main()
