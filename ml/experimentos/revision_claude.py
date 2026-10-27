"""Opción: Claude como revisor de dudas, con Claude Code en consola (MODELO §13.1).

Prueba de humo de E8 (PRUEBAS_MODELO §10): para una foto, toma las cajas que la cadena de E6a deja en
duda o rechaza cerca del umbral dentro de la zona, escribe un recorte con contexto por caja en una
carpeta FUERA del repositorio, y llama una vez a `claude -p` con la suscripción del equipo (sin clave
de API), solo con la herramienta Read y un esquema JSON. Guarda la respuesta completa y la compara, como
información, con las etiquetas del banco (que también son de Claude: no es una medida de error).

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/revision_claude.py FOTO [FOTO ...]
Escribe ml/.salidas/experimentos/e8_humo/<foto>/{recortes/, instrucciones.md, esquema.json,
respuesta.json, comparacion.json}.
"""
import argparse
import glob
import json
import os
import shutil
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageDraw

import e6_conteo as e6
import e6b_zona as e6b
from banco import ETIQUETAS, GRUPO, RAIZ, SALIDAS, escribir_json, grupo_de, leer_json
from comun import abrir, listar_fotos, nombre

SALIDA = SALIDAS / "e8_humo"
TRABAJO = Path("/tmp/riel-revision")  # fuera del repositorio: no carga CLAUDE.md ni la memoria del proyecto
CONTEXTO = 0.6      # margen alrededor de la caja, en fracción de su tamaño
LADO = 1000         # lado mayor del recorte enviado
LIMITE_S = 900
ESQUEMA = {
    "type": "object",
    "properties": {"revisiones": {"type": "array", "items": {
        "type": "object",
        "properties": {
            "recorte": {"type": "string", "description": "nombre del archivo, p. ej. r01.jpg"},
            "es_haleon": {"type": "boolean"},
            "codigo": {"type": "string", "description": "código de la lista de productos; NH si no es Haleon; UNK si no se puede saber; X si la caja roja no encierra un producto"},
            "texto_leido": {"type": "array", "items": {"type": "string"}},
            "posicion": {"type": "string", "enum": ["frente", "fondo", "no_claro"]},
            "apilada": {"type": "boolean", "description": "la caja está encima de otra caja, no apoyada en la repisa"},
            "parada": {"type": "boolean", "description": "el producto está de pie cuando normalmente va acostado o de frente"},
            "confianza": {"type": "string", "enum": ["alta", "media", "baja"]},
            "razon": {"type": "string"},
        },
        "required": ["recorte", "es_haleon", "codigo", "texto_leido", "posicion", "apilada", "parada", "confianza", "razon"],
    }}},
    "required": ["revisiones"],
}


def claude_binario() -> str:
    en_path = shutil.which("claude")
    if en_path:
        return en_path
    candidatos = sorted(glob.glob(os.path.expanduser(
        "~/.vscode-server/extensions/anthropic.claude-code-*/resources/native-binary/claude")))
    if not candidatos:
        raise SystemExit("No se encontró Claude Code (claude). Instálalo o agrégalo al PATH.")
    return candidatos[-1]


def instrucciones() -> str:
    catalogo = (RAIZ / "docs" / "CATALOGO_PRODUCTOS.md").read_text(encoding="utf-8")
    return f"""Eres revisor de exhibición de productos Haleon en droguerías de Colombia (programa Plan Victoria).
Un sistema automático ya detectó y clasificó las cajas de una góndola; te llegan solo las cajas en las que dudó.

En la carpeta de trabajo hay recortes r01.jpg, r02.jpg, … Cada uno muestra una caja marcada con un
RECTÁNGULO ROJO, con algo de contexto alrededor. Lee cada recorte con la herramienta Read y responde
SOLO por la caja del rectángulo rojo:
- codigo: el código de la lista de productos de abajo. NH si es de otra marca. UNK si no se puede saber
  (muy pequeña, tapada o borrosa). X si el rectángulo no encierra un producto (aviso, etiqueta de precio,
  reflejo, media caja).
- texto_leido: los textos que lees en esa caja, tal como aparecen. No inventes.
- posicion: frente si está en la primera fila de la repisa; fondo si está detrás de otros productos.
- apilada: si está encima de otra caja en lugar de apoyada en la repisa.
- parada: si el producto está de pie cuando normalmente va acostado o de frente.
- confianza y una razón corta.
Una palabra de variante (MAX, FEM, FORTE, AVANZADO, PUNTO G…) nunca basta: exige la marca.
No cuentes cajas ni des dictámenes. Responde una revisión por recorte, en orden.

=== LISTA DE PRODUCTOS ===
{catalogo}
"""


def recorte(rgb, caja) -> Image.Image:
    x1, y1, x2, y2 = caja
    w, h = x2 - x1, y2 - y1
    alto, ancho = rgb.shape[:2]
    cx1, cy1 = max(0, int(x1 - CONTEXTO * w)), max(0, int(y1 - CONTEXTO * h))
    cx2, cy2 = min(ancho, int(x2 + CONTEXTO * w)), min(alto, int(y2 + CONTEXTO * h))
    im = Image.fromarray(rgb[cy1:cy2, cx1:cx2]).copy()
    d = ImageDraw.Draw(im)
    grosor = max(3, int(0.012 * max(im.size)))
    d.rectangle((x1 - cx1, y1 - cy1, x2 - cx1, y2 - cy1), outline=(255, 0, 0), width=grosor)
    im.thumbnail((LADO, LADO), Image.LANCZOS)
    return im


def dudosas(foto: str) -> list[dict]:
    cajas = e6.cargar_todas()
    decisiones = {d["id"]: d for d in e6.correr(cajas, e6.embeddings(cajas))}
    zonas = [z["caja"] for z in leer_json(ETIQUETAS / "zonas.json")["fotos"][foto]]
    salida = []
    for c in cajas:
        if c["foto"] != foto or c["manual"] or not e6b.en_alguna(c["caja"], zonas):
            continue
        d = decisiones[c["id"]]
        cerca = not d["aceptada"] and d["similitud"] >= d["umbral_sim"] - e6b.CERCA_DEL_UMBRAL
        if d["duda"] or cerca:
            salida.append({**c, "cadena": d["pred"], "motivo": "duda" if d["duda"] else "rechazo cercano"})
    return salida


def revisar(foto: str) -> dict:
    trabajo, destino = TRABAJO / foto, SALIDA / foto
    shutil.rmtree(trabajo, ignore_errors=True)
    trabajo.mkdir(parents=True)
    (destino / "recortes").mkdir(parents=True, exist_ok=True)
    rgb, _ = abrir({nombre(f): f for f in listar_fotos()}[foto])
    lista = dudosas(foto)
    indice = []
    for i, c in enumerate(lista, 1):
        archivo = f"r{i:02d}.jpg"
        im = recorte(rgb, c["caja"])
        im.save(trabajo / archivo, quality=90)
        im.save(destino / "recortes" / archivo, quality=90)
        indice.append({"recorte": archivo, "id": c["id"], "cadena": c["cadena"], "motivo": c["motivo"]})
    texto = instrucciones()
    (destino / "instrucciones.md").write_text(texto, encoding="utf-8")
    escribir_json(destino / "esquema.json", ESQUEMA)
    escribir_json(destino / "indice.json", indice)

    comando = [claude_binario(), "-p",
               f"Revisa los {len(indice)} recortes de esta carpeta (r01.jpg a r{len(indice):02d}.jpg) según las instrucciones.",
               "--model", "opus", "--effort", "high",
               "--tools", "Read", "--allowedTools", "Read",
               "--append-system-prompt", texto,
               "--json-schema", json.dumps(ESQUEMA),
               "--output-format", "json", "--no-session-persistence"]
    entorno = {"HOME": os.environ["HOME"], "PATH": os.environ["PATH"], "LANG": "C.UTF-8", "TERM": "dumb"}
    inicio = time.time()
    r = subprocess.run(comando, cwd=trabajo, env=entorno, capture_output=True, text=True, timeout=LIMITE_S)
    duracion = round(time.time() - inicio, 1)
    try:
        respuesta = json.loads(r.stdout)
    except json.JSONDecodeError:
        respuesta = {"stdout": r.stdout[-4000:]}
    escribir_json(destino / "respuesta.json", {"codigo_salida": r.returncode, "duracion_s": duracion,
                                               "stderr": r.stderr[-4000:], "respuesta": respuesta})
    return comparar(foto, indice, respuesta, duracion, r.returncode)


def comparar(foto, indice, respuesta, duracion, codigo_salida) -> dict:
    """Informativo: frente a las etiquetas del banco (también de Claude, en el chat). No es una medida de error."""
    revisiones = (respuesta.get("structured_output") or {}).get("revisiones") if isinstance(respuesta, dict) else None
    etiquetas = {f"{foto}:{c['n']}": c for c in leer_json(ETIQUETAS / "cajas" / f"{foto}.json")["cajas"]}
    filas = []
    for item, rev in zip(indice, revisiones or []):
        b = etiquetas[item["id"].split(":")[0] + ":" + item["id"].split(":")[1]]
        filas.append({
            "recorte": item["recorte"], "motivo": item["motivo"], "cadena": item["cadena"],
            "banco": b["etiqueta"], "claude": rev["codigo"],
            "grupo_coincide": grupo_de(rev["codigo"]) == grupo_de(b["etiqueta"]) if rev["codigo"] in GRUPO or rev["codigo"].startswith("G:") else rev["codigo"] == b["etiqueta"],
            "producto_coincide": rev["codigo"] == b["etiqueta"],
            "fondo_banco": bool(b.get("fondo")), "fondo_claude": rev["posicion"] == "fondo",
            "nivel_banco": b.get("nivel") or 0, "apilada_claude": rev["apilada"],
            "parado_banco": bool(b.get("parado")), "parada_claude": rev["parada"],
            "confianza": rev["confianza"], "texto_leido": rev["texto_leido"], "razon": rev["razon"],
        })
    resumen = {
        "foto": foto, "codigo_salida": codigo_salida, "duracion_s": duracion, "recortes": len(indice),
        "revisiones": len(revisiones or []),
        "una_por_recorte": revisiones is not None and [x["recorte"] for x in revisiones] == [x["recorte"] for x in indice],
        "modelo": list((respuesta.get("modelUsage") or {}).keys()) if isinstance(respuesta, dict) else None,
        "costo_equivalente_usd": respuesta.get("total_cost_usd") if isinstance(respuesta, dict) else None,
        "uso": respuesta.get("usage") if isinstance(respuesta, dict) else None,
        "es_error": respuesta.get("is_error") if isinstance(respuesta, dict) else None,
        "acuerdo_grupo_con_banco": sum(f["grupo_coincide"] for f in filas),
        "acuerdo_producto_con_banco": sum(f["producto_coincide"] for f in filas),
        "acuerdo_fondo_con_banco": sum(f["fondo_banco"] == f["fondo_claude"] for f in filas),
        "acuerdo_apilada_con_banco": sum((f["nivel_banco"] > 0) == f["apilada_claude"] for f in filas),
        "acuerdo_parada_con_banco": sum(f["parado_banco"] == f["parada_claude"] for f in filas),
        "cadena_grupo_con_banco": sum(grupo_de(f["cadena"] or "NH") == grupo_de(f["banco"]) for f in filas),
        "filas": filas,
    }
    escribir_json(SALIDA / foto / "comparacion.json", resumen)
    return resumen


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("fotos", nargs="+")
    args = parser.parse_args()
    for foto in args.fotos:
        r = revisar(foto)
        print(json.dumps({k: v for k, v in r.items() if k != "filas"}, ensure_ascii=False, indent=1))
    print("revisión terminada", flush=True)


if __name__ == "__main__":
    main()
