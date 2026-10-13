"""Lo que la prueba busca en el texto leído: frases de los rieles y palabras de marca y variante.

Las frases de riel son las observadas en las fotos de octubre (docs/MODELO.md §2.4). Se usan
fragmentos propios del riel: frases como "Potente acción" o "Espalda y cuello" también aparecen
impresas en las cajas y darían falsos rieles.

REFERENCIA es lo que se vio a ojo al revisar el lote: qué rieles Haleon hay en cada foto.
No es verdad de campo; sirve para medir esta prueba.
"""
import re
import unicodedata
from collections import Counter

from rapidfuzz import fuzz

RIELES_HALEON = {
    "dolex": ["SE DESINTEGRA", "5X MAS RAPIDO", "ALIVIO EFECTIVO DEL DOLOR"],
    "dolex_ninos": ["ALIVIA LA FIEBRE", "EN 15 MINUTOS"],
    "espalda_cuello": ["ALIVIA DOLORES", "FUERTES DE ESPALDA"],
    "advitabs": ["ALIVIO AL INSTANTE", "DEL DOLOR DE GARGANTA"],
    "gripa_max": ["ACCION CONTRA FUERTES", "FUERTES SINTOMAS DE GRIPA"],
    "advil_max_cabezote": ["POTENTE Y EFECTIVO ALIVIO", "CONTRA EL DOLOR FUERTE"],
    "centrum": ["22 VITAMINAS", "EN 1 SOLA TABLETA"],
    "sensodyne": ["LA MEJOR TECNOLOGIA", "TECNOLOGIA PARA LA SENSIBILIDAD"],
    "today": ["SIENTE LA SEGURIDAD", "NUEVA IMAGEN"],
}

RIELES_COMPETENCIA = {
    "bayer": ["TE DA MAS"],
    "colgate_sensibilidad": ["SENSIBILIDAD 2X", "2X MAS RAPIDO", "ALIVIO INMEDIATO Y PROLONGADO"],
}

# Lo que distingue el SKU o el grupo en la caja. Las de varias palabras se buscan como frase.
PALABRAS = {
    "marca": ["DOLEX", "ADVIL", "ADVITABS", "CENTRUM", "SCOTT", "CALTRATE", "VOLTAREN",
              "SENSODYNE", "COREGA", "TODAY"],
    "variante": ["ULTRA", "MAX", "GRIPA", "ESPALDA", "CUELLO", "CHILDREN", "FEM", "NINOS", "BEBES",
                 "FORTE", "ACTIVGEL", "AVANZADO", "RAPIDA ACCION", "MULTI SINTOMAS", "GARGANTA",
                 "RAPIDO", "REPARA", "ENCIAS", "PROTECCION COMPLETA", "ECONO PACK", "SILVER",
                 "WOMEN", "MEN", "ADVANCE", "LUBRICADO", "PUNTO G", "TRIPLE PLEASURE",
                 "LONG ACTION", "HOT SENSATION", "REAL SENSATION"],
}

REFERENCIA = {
    "20261002_123940": {"sensodyne"},
    "20261005_113054": {"dolex", "advitabs"},
    "20261005_121353": {"advil_max_cabezote", "advitabs", "dolex", "espalda_cuello"},
    "20261005_130337": {"dolex"},
    "20261006_082335": {"sensodyne"},
    "20261006_082435": set(),
    "20261006_091239": {"dolex", "espalda_cuello"},
    "20261006_091249": set(),
    "20261006_144514": {"dolex", "espalda_cuello", "gripa_max", "dolex_ninos"},
    "20261006_144844": {"today"},
    "20261006_145815": {"sensodyne"},
    "20261008_092038": {"advitabs", "dolex", "espalda_cuello"},
    "20261008_144049": {"dolex_ninos", "dolex", "espalda_cuello", "advitabs", "centrum"},
    "20261010_083519": {"centrum", "gripa_max", "dolex"},
    "20261010_092330": set(),
    "20261010_092351": {"today"},
}

def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().upper()
    return re.sub(r"\s+", " ", re.sub(r"[^A-Z0-9&#+ ]", " ", texto)).strip()


def coincide(fragmento: str, linea: str) -> bool:
    """Coincidencia aproximada que exige la línea casi completa y los mismos números.

    Se compara sin espacios: el OCR suele leer los rieles pegados ("5XMASRAPIDO").
    """
    fragmento, linea = fragmento.replace(" ", ""), linea.replace(" ", "")
    if len(linea) < 0.8 * len(fragmento):
        return False
    if not set(re.findall(r"\d+", fragmento)) <= set(re.findall(r"\d+", linea)):
        return False
    return fuzz.partial_ratio(fragmento, linea) >= 90


def rieles_en(lineas: list[dict], ancho_foto: int, catalogo: dict) -> dict[str, list[dict]]:
    """Frases de riel encontradas, con el ancho relativo de la línea de texto que las contiene."""
    hallados: dict[str, list[dict]] = {}
    for linea in lineas:
        texto = normalizar(linea["texto"])
        for tipo, fragmentos in catalogo.items():
            if any(coincide(f, texto) for f in fragmentos):
                x1, _, x2, _ = linea["caja"]
                hallados.setdefault(tipo, []).append({
                    "texto": linea["texto"],
                    "ancho_relativo": round((x2 - x1) / ancho_foto, 3),
                    "caja": linea["caja"],
                })
    return hallados


def _esta(palabra: str, texto: str) -> bool:
    if re.search(rf"\b{re.escape(palabra)}\b", texto):
        return True
    if " " in palabra or len(palabra) < 6:
        return False
    return any(fuzz.ratio(palabra, p) >= 88 for p in texto.split())


def palabras_en(lineas: list[dict]) -> Counter:
    """Cuántas veces se leyó cada palabra de marca o variante."""
    cuenta: Counter = Counter()
    for linea in lineas:
        texto = normalizar(linea["texto"])
        for lista in PALABRAS.values():
            for palabra in lista:
                if _esta(palabra, texto):
                    cuenta[palabra] += 1
    return cuenta


def linea_con_palabra(linea: dict) -> bool:
    texto = normalizar(linea["texto"])
    return any(_esta(p, texto) for lista in PALABRAS.values() for p in lista)
