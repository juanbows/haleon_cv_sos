"""Revisión de una foto de la campaña con Claude Code en consola (MODELO §13.1): corrige lo que la cadena
deja en duda y busca lo que se le escapó.

Una sola llamada a `claude -p` por foto, con la suscripción del equipo (sin clave de API), desde una carpeta
FUERA del repositorio (no carga CLAUDE.md, la memoria ni las etiquetas), solo con la herramienta Read y un
esquema JSON. Dos tareas:
  1. dudas: un recorte con contexto por cada caja que la cadena deja en duda o rechaza cerca del umbral,
     como en la prueba de humo de E8 (PRUEBAS_MODELO §10);
  2. región Haleon: la parte de la góndola donde la cadena aceptó cajas Haleon, con esas cajas numeradas en
     verde, las de los recortes en morado con su rNN (para que no se repitan) y una cuadrícula en píxeles de
     la foto original, completa y en partes ampliadas; una región pequeña (foto comprimida) se amplía hasta
     3 veces con cuadrícula cada 50 px. Claude señala los productos Haleon sin caja (con su rectángulo y su
     posición), las cajas que encierran dos productos o solo una parte, y las cajas que no son Haleon.

Claude no cuenta ni dictamina: propone correcciones caja por caja, y ficha_lote.py --claude las aplica.
Las etiquetas de la campaña también son de Claude (en el chat): comparar con ellas es informativo, no mide
el error. Para medirlo hace falta la validación humana (E8).

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 F20
    ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20 --claude
    # toda una tanda, en orden; salta las ya revisadas (--rehacer: también las de una versión anterior) y se
    # detiene limpio si la suscripción agota su límite de uso (se retoma corriendo lo mismo después)
    ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 --tanda tanda-1 --propuestas propuestas

Versiones (campo "version" de correcciones.json): 1, región sin ampliar; 2, región ampliada en fotos comprimidas
y cajas de los recortes en morado; 3, cada recorte dice cuántos productos encierra (0 = media caja, 2+ = caja
doble), pista para productos de pie y de borde, cuadrícula legible en los cuatro bordes y conversión de
coordenadas si Claude lee los píxeles de la imagen. Una revisión nueva solo reemplaza a la anterior si termina.
Escribe ml/.salidas/revision/<lote>/claude/<código>/: imágenes enviadas, instrucciones, esquema, índice,
respuesta completa y correcciones.json.
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))
from banco import GRUPO  # noqa: E402  (agrega ml/prueba_cpu a la ruta)
from comun import abrir  # noqa: E402
from revision_claude import ESQUEMA as ESQUEMA_DUDAS, claude_binario, recorte  # noqa: E402

TRABAJO = Path("/tmp/riel-revision-lote")  # fuera del repositorio
LIMITE_S = 1200
LADO_VISTA = 1568     # lado mayor de la vista completa de la región
LADO_PARTE = 1000     # lado de cada parte ampliada, en píxeles de la foto original
DEJAVU = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
VERDE, MORADO, GRIS, AZUL = (40, 200, 70), (170, 60, 255), (170, 170, 170), (0, 140, 255)
AMPLIAR = 3.0        # aumento máximo de una región pequeña (fotos comprimidas), para que Claude ubique bien
VERSION = 3          # 1: región sin ampliar; 2: región ampliada y recortes en morado; 3: cuántos productos encierra
                     # cada recorte, pista de productos de pie y de borde

REVISION = json.loads(json.dumps(ESQUEMA_DUDAS["properties"]["revisiones"]))
REVISION["items"]["properties"]["productos_en_rectangulo"] = {
    "type": "integer",
    "description": "productos completos dentro del rectángulo rojo: 1 lo normal; 2 o más si encierra varios; "
                   "0 si encierra solo una parte de un producto (media caja)"}
REVISION["items"]["required"].append("productos_en_rectangulo")

ESQUEMA = {
    "type": "object",
    "properties": {
        "revisiones": REVISION,
        "faltantes": {"type": "array", "items": {
            "type": "object",
            "properties": {
                "x1": {"type": "integer"}, "y1": {"type": "integer"},
                "x2": {"type": "integer"}, "y2": {"type": "integer"},
                "codigo": {"type": "string", "description": "código de la lista de productos"},
                "posicion": {"type": "string", "enum": ["frente", "apilada", "fondo"]},
                "confianza": {"type": "string", "enum": ["alta", "media", "baja"]},
                "razon": {"type": "string"},
            },
            "required": ["x1", "y1", "x2", "y2", "codigo", "posicion", "confianza", "razon"]}},
        "mal_cortadas": {"type": "array", "items": {
            "type": "object",
            "properties": {
                "caja": {"type": "integer", "description": "número de la caja en la región"},
                "productos": {"type": "integer", "description": "cuántos productos completos encierra (0 si es una parte)"},
                "codigos": {"type": "array", "items": {"type": "string"}},
                "razon": {"type": "string"},
            },
            "required": ["caja", "productos", "codigos", "razon"]}},
        "no_haleon": {"type": "array", "items": {
            "type": "object",
            "properties": {
                "caja": {"type": "integer"},
                "codigo": {"type": "string", "description": "NH, X o UNK"},
                "razon": {"type": "string"},
            },
            "required": ["caja", "codigo", "razon"]}},
    },
    "required": ["revisiones", "faltantes", "mal_cortadas", "no_haleon"],
}


def instrucciones(n_recortes: int, partes: list[str]) -> str:
    catalogo = (RAIZ / "docs" / "CATALOGO_PRODUCTOS.md").read_text(encoding="utf-8")
    return f"""Eres revisor de exhibición de productos Haleon en droguerías de Colombia (programa Plan Victoria).
Un sistema automático ya detectó y clasificó las cajas de una góndola. Tu trabajo es corregirlo, no contar.
Lee cada imagen de la carpeta de trabajo con la herramienta Read.

TAREA 1 · DUDAS ({n_recortes} recortes r01.jpg, r02.jpg, …). Cada recorte muestra una caja en la que el sistema
dudó, marcada con un RECTÁNGULO ROJO y algo de contexto. Responde SOLO por la caja del rectángulo rojo, una
revisión por recorte y en orden:
- codigo: el código de la lista de productos de abajo. NH si es de otra marca. UNK si no se puede saber
  (muy pequeña, tapada o borrosa). X si el rectángulo no encierra un producto (aviso, etiqueta de precio,
  reflejo, media caja, imagen impresa de un producto en un riel o aviso).
- texto_leido: los textos que lees en esa caja, tal como aparecen. No inventes.
- posicion: frente si está en la primera fila de la repisa; fondo si está detrás de otros productos.
- apilada: si está encima de otra caja en lugar de apoyada en la repisa.
- parada: si el producto está de pie cuando normalmente va acostado o de frente.
- productos_en_rectangulo: cuántos productos COMPLETOS encierra el rectángulo rojo. 1 lo normal; 2 o más si
  encierra varias cajas (por ejemplo dos cajas apiladas o una al lado de otra); 0 si encierra solo una parte
  de un producto (media caja, la mitad de una caja puesta de lado). Mira los bordes de la caja con cuidado.
- confianza y una razón corta.
Si no hay recortes, devuelve "revisiones" vacío.

TAREA 2 · REGIÓN HALEON ({', '.join(partes)}). region.jpg es la parte de la góndola donde el sistema encontró
productos Haleon; region_a.jpg, region_b.jpg, … son la misma región en partes ampliadas. Todas tienen una
CUADRÍCULA AZUL con números en píxeles de la foto original: arriba y abajo la coordenada x, a la izquierda y a
la derecha la y. Son las mismas coordenadas en todas las imágenes. Las imágenes están ampliadas o reducidas: NUNCA
uses los píxeles de la imagen que ves; lee los números de la cuadrícula e interpola entre dos líneas. Las cajas VERDES, con su número, son las que el sistema contó como
Haleon. Las MORADAS, marcadas r01, r02…, son las de los recortes de la tarea 1: ya las revisas allí, NO las
repitas en ninguna lista de esta tarea. Las GRISES finas son cajas que el sistema descartó. Responde:
- faltantes: cada producto Haleon de la lista que se vea y NO tenga caja verde ni morada propia (aunque tenga
  caja gris o ninguna). Antes de darlo, comprueba con la cuadrícula que el rectángulo cae sobre el producto. Da su rectángulo con las coordenadas de la cuadrícula (x1,y1 arriba a la izquierda;
  x2,y2 abajo a la derecha) y su código. Incluye productos acostados, de lado, de pie o cortados por el borde
  de la foto si se reconocen. Un producto por rectángulo. No incluyas avisos, rieles, cabezotes ni imágenes
  impresas de productos. Di su posicion: frente (primera fila de la repisa), apilada (encima de otro
  producto) o fondo (detrás de otro producto). Revisa las partes ampliadas una por una. Fíjate en especial
  en los productos de pie (Voltaren, Corega, Sensodyne), en las cajas puestas de lado y en las cajas grandes
  junto a los bordes de la región: son las que el sistema suele no ver.
- mal_cortadas: cajas verdes que encierran DOS o más productos, o solo una parte de uno. Di cuántos
  productos completos encierra (0 si es una parte de un producto que ya tiene otra caja) y sus códigos.
- no_haleon: cajas verdes que no son un producto Haleon (NH), que no encierran un producto (X) o
  que no se pueden reconocer (UNK).
Si no encuentras nada para una lista, devuélvela vacía. No cuentes por grupo ni des dictámenes.

Una palabra de variante (MAX, FEM, FORTE, AVANZADO, PUNTO G…) nunca basta: exige la marca.

=== LISTA DE PRODUCTOS ===
{catalogo}
"""


def fuente(tamano: int):
    return ImageFont.truetype(DEJAVU, tamano)


def region_haleon(cajas: list[dict], ancho: int, alto: int):
    contadas = [c["caja"] for c in cajas if c["estado"] in ("haleon", "duda")]
    if not contadas:
        return None
    a = np.array(contadas)
    margen = 0.5 * float(np.median(a[:, 3] - a[:, 1]))
    return (max(0, int(a[:, 0].min() - margen)), max(0, int(a[:, 1].min() - margen)),
            min(ancho, int(a[:, 2].max() + margen)), min(alto, int(a[:, 3].max() + margen)))


def paso_de(ventana) -> int:
    lado = max(ventana[2] - ventana[0], ventana[3] - ventana[1])
    return 50 if lado <= 1000 else 100 if lado <= 2200 else 200


def dibujar_region(rgb, cajas, ventana, lado_max, paso, recortes):
    """Recorte de la foto en `ventana` (coordenadas originales), con cajas y cuadrícula en esas coordenadas.

    Verdes con su número: las que la cadena contó. Moradas con su recorte (rNN): las que Claude revisa en los
    recortes (duda y rechazo cercano), para que no las repita como faltantes. Grises: descartadas. Una región
    pequeña (foto comprimida) se amplía hasta AMPLIAR veces.
    """
    x0, y0, x1, y1 = ventana
    im = Image.fromarray(rgb[y0:y1, x0:x1]).copy()
    k = min(AMPLIAR, lado_max / max(im.size))
    if k != 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    a = lambda x, y: ((x - x0) * k, (y - y0) * k)  # noqa: E731
    rotulo = fuente(17)

    def numero(x, y, texto, ancla):
        caja = d.textbbox((x, y), texto, font=rotulo, anchor=ancla)
        d.rectangle([caja[0] - 2, caja[1] - 1, caja[2] + 2, caja[3] + 1], fill="white")
        d.text((x, y), texto, fill=AZUL, font=rotulo, anchor=ancla)
    for xg in range(math.ceil(x0 / paso) * paso, x1, paso):
        d.line([a(xg, y0), a(xg, y1)], fill=AZUL, width=1)
    for yg in range(math.ceil(y0 / paso) * paso, y1, paso):
        d.line([a(x0, yg), a(x1, yg)], fill=AZUL, width=1)
    # Los números van encima de todo, en los cuatro bordes: son coordenadas de la FOTO, no de esta imagen
    for xg in range(math.ceil(x0 / paso) * paso, x1, paso):
        numero(a(xg, y0)[0], 2, str(xg), "mt")
        numero(a(xg, y0)[0], im.height - 2, str(xg), "mb")
    for yg in range(math.ceil(y0 / paso) * paso, y1, paso):
        numero(2, a(x0, yg)[1], str(yg), "lm")
        numero(im.width - 2, a(x0, yg)[1], str(yg), "rm")
    for c in cajas:
        cx1, cy1, cx2, cy2 = c["caja"]
        if cx2 < x0 or cx1 > x1 or cy2 < y0 or cy1 > y1:
            continue
        p1, p2 = a(cx1, cy1), a(cx2, cy2)
        if c["n"] in recortes or c["estado"] == "haleon":
            color, texto = (MORADO, recortes[c["n"]]) if c["n"] in recortes else (VERDE, str(c["n"]))
            d.rectangle([*p1, *p2], outline=color, width=3)
            d.text((p1[0] + 3, p1[1] + 2), texto, fill="white", font=fuente(16), stroke_width=3, stroke_fill=color)
        else:
            d.rectangle([*p1, *p2], outline=GRIS, width=1)
    return im


def partes_de(ventana):
    x0, y0, x1, y1 = ventana
    cols, filas = max(1, math.ceil((x1 - x0) / LADO_PARTE)), max(1, math.ceil((y1 - y0) / LADO_PARTE))
    if cols == filas == 1:
        return []
    w, h, s = (x1 - x0) / cols, (y1 - y0) / filas, 60  # s: solapamiento
    return [(int(max(x0, x0 + i * w - s)), int(max(y0, y0 + j * h - s)),
             int(min(x1, x0 + (i + 1) * w + s)), int(min(y1, y0 + (j + 1) * h + s)))
            for j in range(filas) for i in range(cols)]


def normalizar(revisiones, region, indice, cajas) -> tuple[dict, list, list]:
    """Correcciones por número de caja y cajas nuevas, validadas. Lo del recorte manda sobre la región."""
    por_n = {c["n"]: c for c in cajas}
    contadas = {c["n"] for c in cajas if c["estado"] in ("haleon", "duda")}
    valido = lambda x: GRUPO.get(x) not in (None, "no-haleon")  # noqa: E731  (solo productos Haleon)
    correcciones, nuevas, avisos = {}, [], []
    for item in region.get("no_haleon", []):
        if item["caja"] in contadas:
            correcciones[item["caja"]] = {"productos": [], "codigo": item["codigo"], "revisar": item["codigo"] == "UNK",
                                          "motivo": "región: no Haleon", "razon": item["razon"]}
        else:
            avisos.append(f"no_haleon: la caja {item['caja']} no está entre las contadas")
    for item in region.get("mal_cortadas", []):
        if item["caja"] not in contadas:
            avisos.append(f"mal_cortadas: la caja {item['caja']} no está entre las contadas")
            continue
        codigos = [c for c in item["codigos"] if valido(c)] or [por_n[item["caja"]]["propuesta_imagen"]]
        productos = [codigos[min(i, len(codigos) - 1)] for i in range(max(0, item["productos"]))]
        correcciones[item["caja"]] = {"productos": productos, "codigo": "+".join(productos) or "X", "revisar": False,
                                      "motivo": "región: mal cortada", "razon": item["razon"]}
    for item, rev in zip(indice, revisiones):
        cod = rev["codigo"]
        if item["n"] in correcciones:
            avisos.append(f"caja {item['n']}: el recorte ({cod}) reemplaza a la región "
                          f"({correcciones[item['n']]['codigo']})")
        cuantos = rev.get("productos_en_rectangulo", 1)
        productos = [cod] * max(1, cuantos) if valido(cod) else []
        correcciones[item["n"]] = {"productos": productos, "codigo": cod, "revisar": cod == "UNK",
                                   "parte": bool(productos) and cuantos == 0,
                                   "motivo": f"recorte ({item['motivo']})", "razon": rev["razon"],
                                   "confianza": rev["confianza"], "texto_leido": rev["texto_leido"]}
    for f in region.get("faltantes", []):
        if not valido(f["codigo"]):
            avisos.append(f"faltante con código fuera de la lista: {f['codigo']}")
            continue
        x1, x2 = sorted((f["x1"], f["x2"]))
        y1, y2 = sorted((f["y1"], f["y2"]))
        if x2 - x1 < 5 or y2 - y1 < 5:
            avisos.append(f"faltante sin tamaño: {f}")
            continue
        nuevas.append({"caja": [x1, y1, x2, y2], "codigo": f["codigo"], "posicion": f["posicion"],
                       "confianza": f["confianza"],
                       "razon": f["razon"]})
    return correcciones, nuevas, avisos


def revisar_foto(args) -> None:
    """Revisión de la foto args.codigo (una llamada a claude -p)."""
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    foto = {c: f for f, c in tandas["codigos"].items()}[args.codigo]
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    prop = json.loads((base / args.propuestas / f"{foto}.json").read_text())
    cajas = prop["cajas"]
    rgb, _ = abrir(carpeta / prop["archivo"])
    alto, ancho = rgb.shape[:2]

    final = base / "claude" / args.codigo
    if args.renormalizar:
        guardada = json.loads((final / "respuesta.json").read_text())
        indice = json.loads((final / "indice.json").read_text())
        escribir_correcciones(args, foto, cajas, final, guardada["respuesta"], guardada["duracion_s"],
                              indice["recortes"], indice["imagenes"], indice["ventana"])
        return
    # La revisión nueva se arma aparte y solo reemplaza a la anterior si termina bien; --solo-imagenes nunca
    # toca la revisión existente.
    trabajo = TRABAJO / args.codigo
    destino = base / "claude" / (f"_imagenes-{args.codigo}" if args.solo_imagenes else f"_nueva-{args.codigo}")
    shutil.rmtree(trabajo, ignore_errors=True)
    shutil.rmtree(destino, ignore_errors=True)
    trabajo.mkdir(parents=True)
    destino.mkdir(parents=True)

    def guardar(im, nombre):
        im.save(trabajo / nombre, quality=90)
        im.save(destino / nombre, quality=90)

    indice = []
    for c in cajas:
        if c["estado"] in ("duda", "cerca"):
            nombre = f"r{len(indice) + 1:02d}.jpg"
            guardar(recorte(rgb, c["caja"]), nombre)
            indice.append({"recorte": nombre, "n": c["n"], "cadena": c["propuesta_imagen"],
                           "motivo": "duda" if c["estado"] == "duda" else "rechazo cercano"})
    ventana = region_haleon(cajas, ancho, alto)
    imagenes = []
    if ventana:
        recortes = {x["n"]: x["recorte"].removesuffix(".jpg") for x in indice}
        guardar(dibujar_region(rgb, cajas, ventana, LADO_VISTA, paso_de(ventana), recortes), "region.jpg")
        imagenes.append("region.jpg")
        for i, v in enumerate(partes_de(ventana)):
            nombre = f"region_{chr(97 + i)}.jpg"
            guardar(dibujar_region(rgb, cajas, v, LADO_PARTE, 100, recortes), nombre)
            imagenes.append(nombre)

    texto = instrucciones(len(indice), imagenes or ["sin región"])
    (destino / "instrucciones.md").write_text(texto, encoding="utf-8")
    (destino / "esquema.json").write_text(json.dumps(ESQUEMA, ensure_ascii=False, indent=1) + "\n")
    (destino / "indice.json").write_text(json.dumps({"foto": foto, "ventana": ventana, "imagenes": imagenes,
                                                     "recortes": indice}, ensure_ascii=False, indent=1) + "\n")

    if args.solo_imagenes:
        print(f"{args.codigo}: {len(indice)} recortes, región {ventana}, imágenes {imagenes} en {destino}")
        return
    pedido = (f"Revisa los {len(indice)} recortes (r01.jpg…) y la región ({', '.join(imagenes)}) de esta carpeta "
              "según las instrucciones.")
    comando = [claude_binario(), "-p", pedido, "--model", "opus", "--effort", "high",
               "--tools", "Read", "--allowedTools", "Read", "--disable-slash-commands", "--strict-mcp-config",
               "--append-system-prompt", texto, "--json-schema", json.dumps(ESQUEMA),
               "--output-format", "json", "--no-session-persistence"]
    entorno = {"HOME": os.environ["HOME"], "PATH": os.environ["PATH"], "LANG": "C.UTF-8", "TERM": "dumb"}
    print(f"{args.codigo}: {len(indice)} recortes y {len(imagenes)} imágenes de la región; llamando a claude -p…",
          flush=True)
    inicio = time.time()
    r = subprocess.run(comando, cwd=trabajo, env=entorno, capture_output=True, text=True, timeout=LIMITE_S)
    duracion = round(time.time() - inicio, 1)
    try:
        respuesta = json.loads(r.stdout)
    except json.JSONDecodeError:
        respuesta = {"stdout": r.stdout[-4000:]}
    (destino / "respuesta.json").write_text(json.dumps(
        {"codigo_salida": r.returncode, "duracion_s": duracion, "stderr": r.stderr[-4000:], "respuesta": respuesta},
        ensure_ascii=False, indent=1) + "\n")
    if isinstance(respuesta, dict) and respuesta.get("api_error") == "usage_limit_reached":
        shutil.rmtree(destino, ignore_errors=True)  # la revisión anterior, si había, queda intacta
        raise LimiteDeUso(respuesta.get("result", "límite de uso de la suscripción"))
    if r.returncode != 0 or not (respuesta.get("structured_output") if isinstance(respuesta, dict) else None):
        raise SystemExit(f"La revisión falló (código {r.returncode}); ver {destino / 'respuesta.json'}")
    escribir_correcciones(args, foto, cajas, destino, respuesta, duracion, indice, imagenes, ventana)
    shutil.rmtree(final, ignore_errors=True)
    destino.rename(final)


def escribir_correcciones(args, foto, cajas, destino, respuesta, duracion, indice, imagenes, ventana) -> None:
    salida = respuesta["structured_output"]
    revisiones = salida.get("revisiones", [])
    avisos = []
    if [x["recorte"] for x in revisiones] != [x["recorte"] for x in indice]:
        avisos.append("las revisiones no vienen una por recorte y en orden: se emparejan por posición")
    region = dict(salida)
    if ventana and region.get("faltantes") and (destino / "region.jpg").exists():
        # Si alguna caja nueva cae fuera de la región, Claude leyó los píxeles de region.jpg y no la cuadrícula:
        # se convierten todas las de esta respuesta con la escala de esa imagen.
        x0, y0, x1, y1 = ventana
        k = Image.open(destino / "region.jpg").width / (x1 - x0)
        margen = 0.05 * max(x1 - x0, y1 - y0)
        fuera = any(f["x2"] > x1 + margen or f["y2"] > y1 + margen or f["x1"] < x0 - margen or f["y1"] < y0 - margen
                    for f in region["faltantes"])
        if fuera and abs(k - 1) > 0.05:
            region["faltantes"] = [{**f, "x1": round(x0 + f["x1"] / k), "y1": round(y0 + f["y1"] / k),
                                    "x2": round(x0 + f["x2"] / k), "y2": round(y0 + f["y2"] / k)}
                                   for f in region["faltantes"]]
            avisos.append(f"coordenadas en píxeles de region.jpg: convertidas con la escala {k:.2f}")
    correcciones, nuevas, mas = normalizar(revisiones, region, indice, cajas)
    resumen = {
        "foto": foto, "codigo": args.codigo, "propuestas": args.propuestas, "version": VERSION,
        "duracion_s": duracion,
        "modelo": list((respuesta.get("modelUsage") or {}).keys()),
        "costo_equivalente_usd": respuesta.get("total_cost_usd"), "turnos": respuesta.get("num_turns"),
        "recortes": len(indice), "imagenes_region": imagenes, "ventana": ventana,
        "cajas": {str(n): v for n, v in sorted(correcciones.items())}, "nuevas": nuevas, "avisos": avisos + mas,
    }
    (destino / "correcciones.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({k: v for k, v in resumen.items() if k not in ("cajas", "nuevas")}, ensure_ascii=False))
    print(f"correcciones por caja: {len(correcciones)} · cajas nuevas: {len(nuevas)}")
    for n, v in sorted(correcciones.items()):
        print(f"  #{n}: {v['codigo']} ({v['motivo']}) · {v['razon']}")
    for v in nuevas:
        print(f"  nueva {v['codigo']} {v['caja']} ({v['posicion']}, {v['confianza']}) · {v['razon']}")


class LimiteDeUso(Exception):
    """La suscripción agotó su límite de uso: hay que esperar al reinicio."""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("codigo", nargs="?", help="código de la foto en el lote (F20…)")
    parser.add_argument("--tanda", help="revisa todas las fotos de la tanda, en orden, saltando las ya revisadas")
    parser.add_argument("--rehacer", action="store_true", help="con --tanda, revisa de nuevo las de otra versión")
    parser.add_argument("--propuestas", default="propuestas-curada")
    parser.add_argument("--solo-imagenes", action="store_true", help="prepara las imágenes sin llamar a Claude")
    parser.add_argument("--renormalizar", action="store_true",
                        help="rehace correcciones.json desde la respuesta guardada, sin llamar a Claude")
    args = parser.parse_args()
    if not args.tanda:
        revisar_foto(args)
        return
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "claude"
    for foto in tandas["tandas"][args.tanda]:
        codigo = tandas["codigos"][foto]
        hecha = base / codigo / "correcciones.json"
        if hecha.exists() and not args.renormalizar:
            version = json.loads(hecha.read_text()).get("version", 1)
            if version >= VERSION or not args.rehacer:
                print(f"{codigo}: ya revisada (versión {version}), se salta", flush=True)
                continue
        print(f"--- {codigo} {time.strftime('%H:%M:%S')}", flush=True)
        try:
            revisar_foto(argparse.Namespace(**{**vars(args), "codigo": codigo}))
        except LimiteDeUso as e:
            print(f"{codigo}: se detiene la tanda. {e}", flush=True)
            raise SystemExit(2)
        except SystemExit as e:
            print(f"{codigo}: FALLÓ ({e})", flush=True)


if __name__ == "__main__":
    main()
