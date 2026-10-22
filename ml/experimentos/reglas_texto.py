"""Propone el producto a partir del texto leído dentro de una caja (OCR).

Aplica la regla de lectura de la lista de productos (CATALOGO_PRODUCTOS.md, DC-6): una palabra de
variante nunca basta, siempre se exige la marca. Se compara sin espacios porque el OCR pega o parte
las palabras ("5XMASRAPIDO", "ALIVIOALINSTANTE"). Es una regla, no un modelo: lo que no se puede
decidir con certeza queda como grupo ("G:...") o sin propuesta.

La usa el banco de pruebas para proponer etiquetas (que luego se verifican a mano) y la prueba E2
para medir cuánto ayuda el texto a separar los productos casi duplicados.
"""
import re
import unicodedata

# Marcas de la competencia vistas en las fotos (CATALOGO_PRODUCTOS.md §7). Si aparecen sin una marca
# Haleon en la misma caja, la caja es "NH".
COMPETENCIA = ["DOLIVIUM", "DEXEX", "COLGATE", "GENFAR", "ADOREM", "NORAVER", "APRONAX", "IBUFLASH",
               "ASPIRINA", "ALKASELTZER", "CAFIASPIRINA", "WHOLEFRESH", "PROQUIDENT", "LISTERINE",
               "SEVEDOL", "LUMBAL", "BONFIEST", "CALCIBON", "BIOCALCIUM", "OROCAL", "NOXPIRIN",
               "TARRITOROJO", "ELECTROLIT", "PEDIALYTE", "KOTEX", "NOSOTRAS", "PIEL", "XRAY", "DOLIVIUM"]


def normalizar(texto: str) -> str:
    """Mayúsculas, sin tildes ni signos, sin espacios: 'Rápida acción' → 'RAPIDAACCION'."""
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9+]", "", texto)


def proponer(textos: list[str]) -> tuple[str | None, str]:
    """Devuelve (etiqueta propuesta o None, razón). Los textos son las líneas leídas en la caja."""
    # Las líneas se juntan sin separador: el OCR parte "Rápida" / "acción" en dos líneas.
    t = "".join(normalizar(x) for x in textos)
    tiene = lambda *palabras: any(p in t for p in palabras)  # noqa: E731

    if tiene("DOLEX"):
        if tiene("GRIPA"):
            return "G:antigripales", "Dolex Gripa: GM o DG según el tamaño"
        if tiene("BEBES", "124MESES"):
            return "BB", "Dolex + Bebés"
        if tiene("NINOS", "NIOS"):
            if tiene("7+"):
                return "N7", "Dolex Niños + 7+"
            if tiene("MASTICABLE"):
                return "N2C", "Dolex Niños + masticables"
            if tiene("2+", "JARABE"):
                return "N2", "Dolex Niños + 2+ o jarabe"
            return "G:ninos", "Dolex Niños sin edad legible"
        if tiene("FORTE"):
            return "FO", "Dolex + Forte"
        if tiene("ACTIVGEL", "ACTIVEGEL"):
            return "AG", "Dolex + ActivGel"
        if tiene("RAPIDAACCION", "RAPIDAACCI"):
            return "RA", "Dolex + Rápida acción (también puede decir Avanzado)"
        if tiene("AVANZADO"):
            return "AV", "Dolex + Avanzado sin Rápida acción"
        return None, "Dolex sin variante legible"
    if tiene("ADVITABS", "ADVITAB"):
        return "AT", "AdviTabs"
    if tiene("ADVIL"):
        if tiene("GRIPAMAX"):
            return "GX", "Advil + Gripa Max"
        if tiene("GRIPA"):
            return "GR", "Advil + Gripa sin Max"
        if tiene("ESPALDA", "CUELLO"):
            return "EC", "Advil + Espalda y Cuello"
        if tiene("CHILDREN", "CHILDR"):
            return "CH", "Advil + Children"
        if tiene("TEENS"):
            return "TE", "Advil + Teens"
        if tiene("FEM"):
            return "FE", "Advil + Fem"
        if tiene("ULTRA"):
            return "UL", "Advil + Ultra"
        if tiene("MAX"):
            return "MX", "Advil + Max sin Gripa"
        return None, "Advil sin variante legible"
    if tiene("SENSODYNE", "SODYNE"):
        if tiene("PROTECCIONCOMPLETA", "ECONOPACK"):
            return "SD_PC", "Sensodyne + Protección completa o Econo Pack"
        if tiene("REPARA", "REPAIR"):
            return "SD_RP", "Sensodyne + Repara / Repair"
        if tiene("RAPIDO", "RAPID"):
            return "SD_RA", "Sensodyne + Rápido / Rapid"
        if tiene("ENCIAS", "GUM"):
            return "SD_SE", "Sensodyne + Encías / Gum"
        return "G:sensodyne", "Sensodyne sin variante legible"
    if tiene("COREGA"):
        if tiene("TABS", "3MINUTOS", "MINUTOS"):
            return "CG_TB", "Corega + Tabs"
        if tiene("SABORMENTA", "SINSABOR", "CREMA", "ULTRA"):
            return "CG_CR", "Corega + crema"
        return "G:corega", "Corega sin variante legible"
    if tiene("TODAY"):
        for clave, codigo in [("LUBRICADO", "TD_LU"), ("TRIPLE", "TD_TP"), ("PUNTOG", "TD_PG"),
                              ("LONGACTION", "TD_LA"), ("HOTSENSATION", "TD_HS"), ("REALSENSATION", "TD_RS")]:
            if clave in t:
                return codigo, f"Today + {clave.lower()}"
        return "G:today", "Today sin referencia legible"
    for marca, codigo in [("CENTRUM", "CE"), ("SCOTT", "SC"), ("CALTRATE", "CA"), ("VOLTAREN", "VO")]:
        if marca in t:
            return codigo, marca.capitalize()
    for marca in COMPETENCIA:
        if marca in t:
            return "NH", f"marca de la competencia: {marca}"
    return None, "sin texto de marca"
