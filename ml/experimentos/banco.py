"""Piezas compartidas del banco de pruebas: rutas, códigos de producto y etiquetas.

Los códigos y grupos siguen docs/CATALOGO_PRODUCTOS.md. Las etiquetas verificadas viven en
datos/etiquetas/ (versionado); lo regenerable (candidatos, hojas, embeddings) en ml/.salidas/.
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "prueba_cpu"))  # comun, detector y lector de la prueba en CPU

ETIQUETAS = RAIZ / "datos" / "etiquetas"
SALIDAS = RAIZ / "ml" / ".salidas" / "experimentos"

# Producto → grupo de medición. "otro-haleon", "no-haleon" y "excluido" no suman a ningún grupo.
GRUPO = {
    "RA": "dolex-verdes", "AV": "dolex-verdes", "AG": "dolex-verdes",
    "FO": "dolex-rojos",
    "GM": "antigripales", "DG": "antigripales", "GR": "antigripales",
    "BB": "ninos", "N2": "ninos", "N2C": "ninos", "N7": "ninos", "CH": "ninos",
    "UL": "advil-adultos", "MX": "advil-adultos", "FE": "advil-adultos",
    "EC": "advil-eyc", "EXH_EC": "advil-eyc",
    "GX": "gripa-max", "CUBO_GX": "gripa-max",
    "AT": "advitabs", "CUBO_AT": "advitabs",
    "VO": "voltaren", "SC": "scott", "CE": "centrum",
    "SD_PC": "sensodyne", "SD_RP": "sensodyne", "SD_RA": "sensodyne", "SD_SE": "sensodyne",
    "CG_TB": "corega", "CG_CR": "corega",
    "TD_LU": "today", "TD_TP": "today", "TD_PG": "today", "TD_LA": "today", "TD_HS": "today", "TD_RS": "today",
    "TE": "otro-haleon", "CA": "otro-haleon", "OH": "otro-haleon",
    "NH": "no-haleon",
}
# Etiquetas que no entran a la evaluación de identidad
EXCLUIDAS = {
    "UNK": "no identificable (tapado, borroso, muy pequeño)",
    "X": "no es un producto o la caja está mal hecha (corta dos productos, medio producto, reflejo)",
}
GRUPOS = sorted(set(GRUPO.values()))


def grupo_de(etiqueta: str) -> str | None:
    """Grupo de una etiqueta: producto ("GX"), grupo explícito ("G:ninos") o None si se excluye."""
    if etiqueta.startswith("G:"):
        return etiqueta[2:]
    return GRUPO.get(etiqueta)


def es_valida(etiqueta: str) -> bool:
    return etiqueta in GRUPO or etiqueta in EXCLUIDAS or (etiqueta.startswith("G:") and etiqueta[2:] in GRUPOS)


def leer_json(ruta: Path, defecto=None):
    return json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else defecto


def escribir_json(ruta: Path, datos) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
