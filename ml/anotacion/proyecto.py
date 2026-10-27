"""Proyecto de anotación en Label Studio: montarlo y exportar lo anotado a datos/etiquetas/.

Uso (desde la raíz del repositorio, con Label Studio iniciado por ml/anotacion/label_studio.sh):
    ml/.venv/bin/python ml/anotacion/proyecto.py montar     # crea o actualiza el proyecto e importa las tareas nuevas
    ml/.venv/bin/python ml/anotacion/proyecto.py exportar   # guarda las anotaciones en datos/etiquetas/

montar:
  - crea el proyecto (o actualiza su configuración si cambió etiquetas.py);
  - conecta la carpeta de imágenes, que Label Studio exige para servir archivos locales;
  - importa de ml/.salidas/anotacion/tareas.json las fotos que el proyecto todavía no tiene;
  - reemplaza la predicción de las fotos que nadie ha empezado a anotar, si cambió (por ejemplo, tras
    propagar.py). Una foto con anotación o borrador no se toca.

exportar escribe dos archivos, versionados (el repositorio es privado):
  - datos/etiquetas/label-studio.json: la exportación completa de Label Studio, para poder reimportarla;
  - datos/etiquetas/anotaciones.json: formato propio, en píxeles de la foto orientada, con el sha256 del
    archivo original. Es lo que leerán el entrenamiento y la evaluación.
Solo exporta las fotos con al menos una anotación enviada; las predicciones no aceptadas no se exportan.
"""
import argparse
import hashlib
import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import etiquetas

RAIZ = Path(__file__).resolve().parents[2]
BASE = RAIZ / "ml" / ".label-studio"
TAREAS = RAIZ / "ml" / ".salidas" / "anotacion" / "tareas.json"
ETIQUETAS = RAIZ / "datos" / "etiquetas"
URL = "http://localhost:8080"
TITULO = "Riel · anotación de fotos"
CARPETA_IMAGENES = "/label-studio/files/imagenes"


def api(metodo: str, ruta: str, datos=None):
    token = (BASE / "token").read_text().strip()
    cuerpo = json.dumps(datos).encode() if datos is not None else None
    peticion = urllib.request.Request(f"{URL}{ruta}", data=cuerpo, method=metodo, headers={
        "Authorization": f"Token {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(peticion, timeout=300) as respuesta:
            contenido = respuesta.read()
    except urllib.error.HTTPError as error:
        sys.exit(f"Label Studio respondió {error.code} a {metodo} {ruta}: {error.read().decode()[:500]}")
    except urllib.error.URLError:
        sys.exit("Label Studio no responde: inícielo con ml/anotacion/label_studio.sh")
    return json.loads(contenido) if contenido else None


def buscar_proyecto() -> dict | None:
    respuesta = api("GET", "/api/projects?page_size=100")
    proyectos = respuesta["results"] if isinstance(respuesta, dict) else respuesta
    return next((p for p in proyectos if p["title"] == TITULO), None)


def tareas_del_proyecto(proyecto: int) -> dict[str, dict]:
    """Tareas ya importadas, por ruta del original (el nombre solo puede repetirse entre teléfonos)."""
    fotos, pagina = {}, 1
    while True:
        respuesta = api("GET", f"/api/tasks?project={proyecto}&page={pagina}&page_size=100&fields=all")
        tareas = respuesta["tasks"] if isinstance(respuesta, dict) else respuesta
        fotos |= {t["data"]["original"]: t for t in tareas}
        if len(tareas) < 100:
            return fotos
        pagina += 1


def reemplazar_prediccion(actual: dict, nueva: dict) -> bool:
    """Cambia la predicción de una tarea que nadie ha empezado a anotar. Devuelve si la cambió."""
    if actual["total_annotations"] or actual["draft_exists"] or actual["drafts"]:
        return False
    if [p["model_version"] for p in actual["predictions"]] == [nueva["model_version"]]:
        return False
    for p in actual["predictions"]:
        api("DELETE", f"/api/predictions/{p['id']}")
    api("POST", "/api/predictions", {"task": actual["id"], **nueva})
    return True


def montar() -> None:
    config = etiquetas.CONFIG.read_text(encoding="utf-8")
    if etiquetas.generar_config() != config:
        sys.exit("config_label_studio.xml no coincide con etiquetas.py: regenérelo con ml/anotacion/etiquetas.py")
    proyecto = buscar_proyecto()
    descripcion = (f"Esquema de etiquetas {etiquetas.VERSION} (ml/anotacion/etiquetas.py). "
                   "Lista de productos: docs/CATALOGO_PRODUCTOS.md. Guía: ml/anotacion/GUIA.md")
    if proyecto is None:
        proyecto = api("POST", "/api/projects", {
            "title": TITULO, "description": descripcion, "label_config": config,
            "show_collab_predictions": True, "evaluate_predictions_automatically": False})
        print(f"Proyecto creado: {URL}/projects/{proyecto['id']}")
    elif proyecto["label_config"].strip() != config.strip():  # Label Studio quita el salto de línea final
        api("PATCH", f"/api/projects/{proyecto['id']}", {"label_config": config, "description": descripcion})
        print("Configuración de etiquetas actualizada")

    almacenes = api("GET", f"/api/storages/localfiles?project={proyecto['id']}")
    if not any(a["path"] == CARPETA_IMAGENES for a in almacenes):
        # Solo autoriza servir la carpeta; no se sincroniza (las tareas se importan con sus predicciones).
        api("POST", "/api/storages/localfiles", {
            "project": proyecto["id"], "path": CARPETA_IMAGENES, "title": "Fotos orientadas",
            "use_blob_urls": False, "regex_filter": ""})

    if not TAREAS.exists():
        sys.exit("Falta ml/.salidas/anotacion/tareas.json: corra antes ml/anotacion/preanotar.py")
    tareas = json.loads(TAREAS.read_text())
    existentes = tareas_del_proyecto(proyecto["id"])
    nuevas = [t for t in tareas if t["data"]["original"] not in existentes]
    if nuevas:
        api("POST", f"/api/projects/{proyecto['id']}/import", nuevas)
    reemplazadas = sum(reemplazar_prediccion(existentes[t["data"]["original"]], t["predictions"][0])
                       for t in tareas if t["data"]["original"] in existentes)
    print(f"Tareas importadas: {len(nuevas)} nuevas, {len(existentes)} ya estaban; "
          f"predicciones reemplazadas: {reemplazadas}")
    print(f"Abrir: {URL}/projects/{proyecto['id']}/data")


def _px(valor: float, total: int) -> float:
    return round(valor * total / 100, 1)


def convertir(tarea: dict) -> dict | None:
    """Una tarea de Label Studio → anotación propia, en píxeles de la foto orientada."""
    enviadas = [a for a in tarea["annotations"] if not a.get("was_cancelled")]
    if not enviadas:
        return None
    anotacion = max(enviadas, key=lambda a: a["updated_at"])
    regiones: dict[str, dict] = {}
    foto: dict = {"zona_foto": None, "calidad": [], "notas": ""}
    ancho = alto = None
    for r in anotacion["result"]:
        valor = r["value"]
        ancho, alto = r.get("original_width", ancho), r.get("original_height", alto)
        if r["from_name"] == "zona_foto":
            foto["zona_foto"] = valor["choices"][0]
        elif r["from_name"] == "calidad":
            foto["calidad"] = valor["choices"]
        elif r["from_name"] == "notas":
            foto["notas"] = " ".join(valor["text"])
        else:
            region = regiones.setdefault(r["id"], {})
            if r["type"] == "rectanglelabels":
                region.update(tipo="cara", codigo=etiquetas.codigo(valor["rectanglelabels"][0]),
                              caja=[valor["x"], valor["y"], valor["width"], valor["height"]],
                              rotacion=valor.get("rotation", 0))
            elif r["type"] == "polygonlabels":
                region.update(tipo="estructura", codigo=etiquetas.codigo(valor["polygonlabels"][0]),
                              puntos=valor["points"])
            elif r["type"] == "choices":
                region[r["from_name"]] = valor["choices"] if r["from_name"] == "tapada" else valor["choices"][0]
            elif r["type"] == "textarea":
                region[r["from_name"]] = " ".join(valor["text"])

    caras_catalogo = etiquetas.todas_las_caras()
    caras, estructura = [], []
    for region in regiones.values():
        if region.get("tipo") == "cara":
            x, y, w, h = region["caja"]
            caras.append({
                "codigo": region["codigo"], "grupo": caras_catalogo[region["codigo"]]["grupo"],
                "caja": [_px(x, ancho), _px(y, alto), _px(x + w, ancho), _px(y + h, alto)],
                "rotacion": region["rotacion"], "posicion": region.get("posicion", "frontal"),
                "tapada": region.get("tapada", [])})
        elif region.get("tipo") == "estructura":
            estructura.append({
                "codigo": region["codigo"], "puntos": [[_px(x, ancho), _px(y, alto)] for x, y in region["puntos"]],
                "tipo_riel": region.get("tipo_riel"), "seccion": region.get("seccion"),
                "texto": region.get("texto", "")})

    original = RAIZ / tarea["data"]["original"]
    return {
        "foto": tarea["data"]["foto"], "grupo": tarea["data"]["grupo"], "original": tarea["data"]["original"],
        "sha256": hashlib.sha256(original.read_bytes()).hexdigest() if original.exists() else None,
        "ancho": ancho, "alto": alto, **foto,
        "caras": sorted(caras, key=lambda c: (c["caja"][1], c["caja"][0])),
        "estructura": estructura,
        "anotador": anotacion.get("completed_by"), "actualizada": anotacion["updated_at"],
        "sin_clasificar": sum(1 for c in caras if c["codigo"] == "CARA"),
    }


def exportar() -> None:
    proyecto = buscar_proyecto()
    if proyecto is None:
        sys.exit("No existe el proyecto: corra antes 'proyecto.py montar'")
    exportacion = api("GET", f"/api/projects/{proyecto['id']}/export?exportType=JSON")
    anotaciones = [a for a in (convertir(t) for t in exportacion) if a]
    ETIQUETAS.mkdir(parents=True, exist_ok=True)
    (ETIQUETAS / "label-studio.json").write_text(json.dumps(exportacion, ensure_ascii=False, indent=1))
    (ETIQUETAS / "anotaciones.json").write_text(json.dumps({
        "esquema": etiquetas.VERSION,
        "exportada": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "fotos": sorted(anotaciones, key=lambda a: (a["grupo"], a["foto"])),
    }, ensure_ascii=False, indent=1))
    caras = sum(len(a["caras"]) for a in anotaciones)
    pendientes = sum(a["sin_clasificar"] for a in anotaciones)
    print(f"Exportadas {len(anotaciones)} fotos anotadas: {caras} caras "
          f"({pendientes} todavía como CARA sin clasificar) → {ETIQUETAS.relative_to(RAIZ)}/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("accion", choices=["montar", "exportar"])
    {"montar": montar, "exportar": exportar}[parser.parse_args().accion]()
