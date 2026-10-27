"""Esquema de etiquetas de la anotación: una sola fuente para Label Studio, la preanotación y la exportación.

Sale de docs/CATALOGO_PRODUCTOS.md (lista cerrada de productos, versión 2) y de docs/MODELO.md §5.3.
Los códigos de OTC, cubos y conjunto abierto (NH, UNK) son los de la app (web/src/domain/catalogo.ts);
los grupos usan sus mismos identificadores.

En Label Studio cada etiqueta se muestra como "CÓDIGO nombre" (por ejemplo "GX Advil Gripa Max");
el código es lo que vale y se recupera con codigo().

Uso (desde la raíz del repositorio), para regenerar la configuración tras cambiar este archivo:
    ml/.venv/bin/python ml/anotacion/etiquetas.py
"""
from pathlib import Path
from xml.sax.saxutils import quoteattr

CONFIG = Path(__file__).with_name("config_label_studio.xml")
VERSION = "1"  # sube cuando cambia una etiqueta; queda en cada exportación

# Código, nombre, grupo de medición (None si no suma a ninguno), color aproximado del empaque.
PRODUCTOS = {
    "OTC": [
        ("RA", "Dolex Rápida Acción", "dolex-verdes", "#0E7A3B"),
        ("AV", "Dolex Avanzado x10", "dolex-verdes", "#13924A"),
        ("AG", "Dolex ActivGel", "dolex-verdes", "#1B9E4B"),
        ("FO", "Dolex Forte", "dolex-rojos", "#C8202F"),
        ("GM", "Dolex Gripa Multi Síntomas grande", "antigripales", "#1D3E8F"),
        ("DG", "Dolex Gripa pequeña", "antigripales", "#2D55B0"),
        ("BB", "Dolex Bebés 1-24", "ninos", "#2E9F5A"),
        ("N2", "Dolex Niños 2+ jarabe", "ninos", "#3AAE64"),
        ("N2C", "Dolex Niños 2+ masticables", "ninos", "#28934F"),
        ("N7", "Dolex Niños 7+", "ninos", "#45B36D"),
        ("UL", "Advil Ultra", "advil-adultos", "#E8761E"),
        ("MX", "Advil Max", "advil-adultos", "#C4122F"),
        ("FE", "Advil Fem", "advil-adultos", "#D4487E"),
        ("EC", "Advil Espalda y Cuello", "advil-eyc", "#6A2C8E"),
        ("GR", "Advil Gripa", "antigripales", "#8FB8DE"),
        ("GX", "Advil Gripa Max", "gripa-max", "#14295C"),
        ("CH", "Advil Children", "ninos", "#3EA6EE"),
        ("AT", "AdviTabs Garganta", "advitabs", "#8ED0C6"),
        ("VO", "Voltaren Emulgel", "voltaren", "#D9541E"),
        ("SC", "Scott emulsión", "scott", "#A85B1C"),
        ("CE", "Centrum", "centrum", "#9A9A94"),
    ],
    "Cuidado Oral": [
        ("SD_PC", "Sensodyne Protección Completa", "sensodyne", "#1F6FB2"),
        ("SD_RP", "Sensodyne Repara y Protege", "sensodyne", "#4A90C8"),
        ("SD_RA", "Sensodyne Rápido Alivio", "sensodyne", "#7B4FA0"),
        ("SD_SE", "Sensodyne Sensibilidad y Encías", "sensodyne", "#C0392B"),
        ("CG_TB", "Corega Tabs", "corega", "#2D6CB5"),
        ("CG_CR", "Corega crema", "corega", "#5DAE5B"),
    ],
    "Today": [
        ("TD_LU", "Today Lubricado", "today", "#1E3A8A"),
        ("TD_TP", "Today Triple Pleasure", "today", "#B8B8B8"),
        ("TD_PG", "Today Punto G", "today", "#D4A017"),
        ("TD_LA", "Today Long Action", "today", "#1F2A55"),
        ("TD_HS", "Today Hot Sensation", "today", "#B03A2E"),
        ("TD_RS", "Today Real Sensation", "today", "#8E1B1B"),
    ],
    # Cubos y exhibidores cuentan como caras de su grupo (CATALOGO §5; EXH_EC según el supuesto D4).
    "Cubos y exhibidores": [
        ("CUBO_AT", "Cubo AdviTabs", "advitabs", "#6FBFB3"),
        ("CUBO_GX", "Cubo Advil Gripa Max", "gripa-max", "#0F2250"),
        ("EXH_EC", "Exhibidor Advil Espalda y Cuello", "advil-eyc", "#55217A"),
    ],
    # Conjunto abierto: no suman a ningún grupo.
    "Otros": [
        ("TE", "Advil Teens (otro Haleon)", None, "#7BC043"),
        ("CA", "Caltrate (otro Haleon)", None, "#C2185B"),
        ("OH", "Otro Haleon no listado", None, "#8BC34A"),
        ("NH", "No Haleon", None, "#5C625C"),
        ("UNK", "No identificable", None, "#3A3F3A"),
        ("CARA", "Cara sin clasificar (preanotación)", None, "#FFEB3B"),
    ],
}

GRUPOS = {
    "dolex-verdes": "Dolex Verdes",
    "dolex-rojos": "Dolex Rojos",
    "voltaren": "Total Voltaren",
    "advil-adultos": "Total Advil Adultos",
    "advil-eyc": "Advil Espalda y Cuello",
    "ninos": "Total Niños",
    "antigripales": "Total Antigripales",
    "gripa-max": "Advil Gripa Max",
    "advitabs": "Total AdviTabs",
    "scott": "Total Scott",
    "centrum": "Total Centrum",
    "sensodyne": "Sensodyne",
    "corega": "Corega",
    "today": "Today",
}

# Estructura de la escena, en polígono (los rieles se ven en perspectiva).
ESTRUCTURA = [
    ("RIEL_HALEON", "Riel Haleon", "#E91E63"),
    ("RIEL_COMPETENCIA", "Riel de la competencia", "#FF9800"),
    ("SENALIZACION", "Señalización de la droguería", "#795548"),
    ("ZONA", "Zona Haleon (tramo del riel × alto del entrepaño)", "#00BCD4"),
    ("BASE_TODAY", "Base exhibidora de Today", "#673AB7"),
    ("TIRA_TODAY", "Tira Today Nueva imagen", "#9C27B0"),
    ("EXH_PISO", "Exhibidor Haleon de piso o cabezote", "#3F51B5"),
    ("AVISO_MOSTRADOR", "Aviso de mostrador (no marca zona)", "#607D8B"),
    ("MARCA_AGUA", "Marca de agua de la cámara", "#9E9E9E"),
    ("ROSTRO", "Rostro de una persona", "#F44336"),
]

# Tipos de entrepaño que marca un riel: los de la app más sensodyne y gripa-max (CATALOGO §5).
TIPOS_RIEL = ["dolex-5x", "espalda-cuello", "fiebre-dolor", "garganta", "multivitaminico",
              "sensodyne", "gripa-max", "otro"]

# Atributos por caja (MODELO §5.3).
POSICIONES = ["frontal", "apilada", "parada", "fondo"]
TAPADAS = ["precio", "gancho", "reflejo", "otro"]
SECCIONES = ["OTC", "Cuidado Oral", "Today"]

# Atributos de la foto completa.
ZONA_FOTO = ["Zona Haleon con riel", "Zona de Today", "Zona no encontrada"]
CALIDAD_FOTO = ["movida", "reflejos fuertes", "de cabeza", "captura de pantalla", "marca de agua",
                "personas", "rejas"]


def etiqueta(codigo: str, nombre: str) -> str:
    return f"{codigo} {nombre}"


def codigo(valor: str) -> str:
    """Código a partir del texto de la etiqueta ("GX Advil Gripa Max" → "GX"; "G:ninos …" → "G:ninos")."""
    return valor.split(" ", 1)[0]


def etiqueta_grupo(grupo: str) -> str:
    return etiqueta(f"G:{grupo}", f"Grupo {GRUPOS[grupo]} (sin SKU seguro)")


def todas_las_caras() -> dict[str, dict]:
    """Código → nombre, grupo, sección y texto de la etiqueta, incluidas las etiquetas de grupo."""
    caras = {}
    for seccion, productos in PRODUCTOS.items():
        for cod, nombre, grupo, _ in productos:
            caras[cod] = {"nombre": nombre, "grupo": grupo, "seccion": seccion, "valor": etiqueta(cod, nombre)}
    for grupo in GRUPOS:
        caras[f"G:{grupo}"] = {"nombre": GRUPOS[grupo], "grupo": grupo, "seccion": "Grupo",
                               "valor": etiqueta_grupo(grupo)}
    return caras


def valor_estructura(cod: str) -> str:
    return etiqueta(cod, dict((c, n) for c, n, _ in ESTRUCTURA)[cod])


def _opciones(nombre: str, valores: list[str], encabezado: str, **extra: str) -> str:
    atributos = " ".join(f"{k}={quoteattr(v)}" for k, v in extra.items())
    lineas = [f'    <Header value={quoteattr(encabezado)} size="6"/>',
              f'    <Choices name="{nombre}" toName="foto" {atributos}>']
    lineas += [f"      <Choice value={quoteattr(v)}/>" for v in valores]
    lineas.append("    </Choices>")
    return "\n".join(lineas)


def generar_config() -> str:
    caras = []
    for seccion, productos in PRODUCTOS.items():
        for cod, nombre, _, color in productos:
            caras.append(f"      <Label value={quoteattr(etiqueta(cod, nombre))} background={quoteattr(color)}/>")
    for grupo in GRUPOS:
        caras.append(f"      <Label value={quoteattr(etiqueta_grupo(grupo))} background=\"#BDBDBD\"/>")
    estructura = [f"      <Label value={quoteattr(etiqueta(c, n))} background={quoteattr(col)}/>"
                  for c, n, col in ESTRUCTURA]
    por_cara = {"perRegion": "true", "visibleWhen": "region-selected", "whenTagName": "cara"}
    return "\n".join([
        "<!-- Generado por ml/anotacion/etiquetas.py: no editar a mano. -->",
        "<View>",
        '  <View style="display: flex; gap: 12px;">',
        '    <View style="flex: 4;">',
        '      <Image name="foto" value="$imagen" zoom="true" zoomControl="true" rotateControl="false"/>',
        "    </View>",
        '    <View style="flex: 1; min-width: 260px;">',
        '    <Header value="$foto" size="5"/>',
        '    <Header value="Caras (rectángulo)" size="6"/>',
        '    <RectangleLabels name="cara" toName="foto" strokeWidth="2" opacity="0.1" showInline="false">',
        *caras,
        "    </RectangleLabels>",
        '    <Header value="Estructura (polígono)" size="6"/>',
        '    <PolygonLabels name="estructura" toName="foto" strokeWidth="3" opacity="0.15" showInline="false">',
        *estructura,
        "    </PolygonLabels>",
        _opciones("posicion", POSICIONES, "Posición de la caja", choice="single-radio", **por_cara),
        _opciones("tapada", TAPADAS, "Tapada por", choice="multiple", **por_cara),
        _opciones("tipo_riel", TIPOS_RIEL, "Tipo de entrepaño del riel", choice="single-radio", perRegion="true",
                  visibleWhen="region-selected", whenTagName="estructura",
                  whenLabelValue=valor_estructura("RIEL_HALEON")),
        _opciones("seccion", SECCIONES, "Sección de la zona", choice="single-radio", perRegion="true",
                  visibleWhen="region-selected", whenTagName="estructura", whenLabelValue=valor_estructura("ZONA")),
        '    <Header value="Texto leído en el riel" size="6"/>',
        '    <TextArea name="texto" toName="foto" perRegion="true" editable="true" rows="2" '
        'visibleWhen="region-selected" whenTagName="estructura"/>',
        _opciones("zona_foto", ZONA_FOTO, "Foto completa: zona", choice="single-radio"),
        _opciones("calidad", CALIDAD_FOTO, "Foto completa: problemas", choice="multiple"),
        '    <Header value="Notas" size="6"/>',
        '    <TextArea name="notas" toName="foto" rows="2" editable="true"/>',
        "    </View>",
        "  </View>",
        "</View>",
        "",
    ])


if __name__ == "__main__":
    CONFIG.write_text(generar_config(), encoding="utf-8")
    caras = todas_las_caras()
    productos = sum(1 for c in caras.values() if c["seccion"] in ("OTC", "Cuidado Oral", "Today"))
    print(f"{CONFIG.relative_to(CONFIG.parents[2])}: {productos} productos, {len(caras)} etiquetas de cara, "
          f"{len(ESTRUCTURA)} de estructura")
