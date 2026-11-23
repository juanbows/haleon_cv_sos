"""Láminas para presentar un caso real: la foto, lo que ve la cadena y el dictamen (2026-11-23).

Toma una foto del lote con la revisión de Claude Code aplicada (ficha_lote.decisiones) y arma tres láminas
de 16:9 con la identidad del Plan Victoria (docs/diseno/IDENTIDAD_VISUAL.md). La foto queda en el mismo lugar
en las tres, así que al pasar de una a otra parece que se transforma:
  1. <código>_1_foto.jpg      la foto como llega del campo y la pregunta;
  2. <código>_2_vision.jpg    la foto en penumbra, cada cara Haleon contada iluminada y en corchetes, y las cifras;
  3. <código>_3_dictamen.jpg  caras por grupo y cumple o no cumple frente al mínimo de cada categoría.
Además, <código>_foto_original.jpg: la foto derecha, sin nada encima.

Las cifras se comparan con las etiquetas del lote, que también revisó Claude (en el chat): el pie de las láminas
lo dice. Los mínimos son los del resto del país (e6_conteo.MINIMOS).

Uso (desde la raíz):
    ml/.venv/bin/python ml/revision/presentacion.py datos/campana/lote-01 F11 --propuestas propuestas
Escribe ml/.salidas/revision/<lote>/presentacion/.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "revision"))
from ficha_lote import decisiones, e6, medir  # noqa: E402
from banco import GRUPO  # noqa: E402
from comun import abrir  # noqa: E402
from ficha import NOMBRES  # noqa: E402

S = 2  # se dibuja al doble y se guarda así (3840 × 2160): bordes suaves y nítido en pantallas grandes
W, H = 1920, 1080
TINTA, PANEL, BORDE = (11, 13, 11), (21, 25, 21), (44, 50, 44)
VERDE, ROJO = (48, 234, 3), (255, 84, 64)
CLARO, GRIS, TENUE = (236, 239, 232), (150, 156, 148), (98, 104, 96)
FOTO = (60, 60, 960)  # x, y y alto de la foto en las tres láminas
X0 = 850  # columna del texto
MEDIA = RAIZ / "web" / ".next" / "static" / "media"
DEJAVU = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def fuente(familia: str, peso: str, tam: int):
    """Archivo o JetBrains Mono de la web (next/font las deja en .next al compilar); si no están, DejaVu."""
    for f in sorted(MEDIA.glob("*.p.*.woff2")):  # .p.: el subconjunto latino que la web precarga
        try:
            ft = ImageFont.truetype(str(f), tam * S)
        except OSError:
            continue
        if ft.getname()[0].startswith(familia):
            ft.set_variation_by_name(peso)
            return ft
    return ImageFont.truetype(DEJAVU, tam * S)


def px(*v):
    return tuple(round(x * S) for x in v)


def espaciado(d, xy, texto, ft, color, extra=0.14):
    """Texto con letras separadas (rótulos en mayúscula, como en la web)."""
    x, y = px(*xy)
    for letra in texto:
        d.text((x, y), letra, font=ft, fill=color)
        x += d.textlength(letra, font=ft) + extra * ft.size


def parrafo(d, xy, texto, ft, color, ancho, interlinea=1.35):
    x, y = px(*xy)
    linea = ""
    for palabra in texto.split():
        prueba = (linea + " " + palabra).strip()
        if d.textlength(prueba, font=ft) > ancho * S and linea:
            d.text((x, y), linea, font=ft, fill=color)
            y += ft.size * interlinea
            linea = palabra
        else:
            linea = prueba
    d.text((x, y), linea, font=ft, fill=color)
    return y / S + ft.size * interlinea / S


def logos(lamina):
    """Haleon y Eficacia arriba a la derecha; Eficacia 1,6 veces más alto, como en la web (logo-slot.tsx)."""
    x = W - 60
    for nombre, alto in (("eficacia-negativo", 34), ("haleon-negativo", 21)):
        im = Image.open(RAIZ / "web" / "public" / "brand" / f"{nombre}.png").convert("RGBA")
        k = alto * S / im.height
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x -= im.width / S
        lamina.paste(im, px(x, 64 + (34 - alto) / 2), im)
        x -= 26


def corchetes(d, caja, color, grosor):
    x1, y1, x2, y2 = caja
    largo = max(5 * S, 0.28 * min(x2 - x1, y2 - y1))
    for (ax, ay), (dx, dy) in (((x1, y1), (1, 1)), ((x2, y1), (-1, 1)), ((x1, y2), (1, -1)), ((x2, y2), (-1, -1))):
        d.line([(ax, ay + dy * largo), (ax, ay), (ax + dx * largo, ay)], fill=color, width=grosor, joint="curve")


def vision(foto: Image.Image, cajas, alto: int) -> Image.Image:
    """La foto en penumbra y desaturada; cada cara contada a plena luz, con corchetes verdes."""
    k = alto * S / foto.height
    im = foto.resize((round(foto.width * k), round(foto.height * k)), Image.LANCZOS)
    salida = ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(0.25)).enhance(0.28)
    escaladas = [[round(v * k) for v in c] for c in cajas]
    for c in escaladas:
        salida.paste(im.crop(c), tuple(c[:2]))
    d = ImageDraw.Draw(salida)
    for c in escaladas:
        corchetes(d, c, VERDE, round(1.6 * S))
    return salida


def foto_en(lamina, im):
    x, y, alto = FOTO
    k = alto * S / im.height
    if abs(k - 1) > 1e-6:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    lamina.paste(im, px(x, y))
    ImageDraw.Draw(lamina).rectangle([*px(x, y), px(x)[0] + im.width - 1, px(y)[0] + im.height - 1],
                                     outline=BORDE, width=S)


def encabezado(d, rotulo, titulo, bajada):
    espaciado(d, (X0, 70), rotulo, fuente("JetBrains Mono", "Medium", 17), VERDE)
    y = 118
    for linea in titulo:
        d.text(px(X0, y), linea, font=fuente("Archivo", "Bold", 56), fill=CLARO)
        y += 64
    return parrafo(d, (X0, y + 14), bajada, fuente("Archivo", "Regular", 23), GRIS, W - 60 - X0)


def pie(d, texto):
    parrafo(d, (X0, 978), texto, fuente("JetBrains Mono", "Regular", 14), TENUE, W - 60 - X0, 1.5)


def check(d, x, y, t, color):
    """Marca ✓ dibujada (la fuente de la web no la trae)."""
    d.line([px(x, y + 0.55 * t), px(x + 0.36 * t, y + 0.9 * t), px(x + t, y + 0.12 * t)], fill=color,
           width=round(2.4 * S), joint="curve")


def equis(d, x, y, t, color):
    d.line([px(x, y), px(x + t, y + t)], fill=color, width=round(2.4 * S))
    d.line([px(x, y + t), px(x + t, y)], fill=color, width=round(2.4 * S))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("codigo")
    parser.add_argument("--propuestas", default="propuestas-curada")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    foto = {c: f for f, c in tandas["codigos"].items()}[args.codigo]
    tanda = next(t for t, fotos in tandas["tandas"].items() if foto in fotos)
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name
    prop = json.loads((base / args.propuestas / f"{foto}.json").read_text())
    claude = json.loads((base / "claude" / args.codigo / "correcciones.json").read_text())
    etiq = json.loads((RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas" / f"{foto}.json").read_text())

    antes, decs = decisiones(prop, None), decisiones(prop, claude)
    grupos = {GRUPO[p] for x in antes + decs for p in x["productos"]}
    a, m = medir(etiq, antes, grupos), medir(etiq, decs, grupos)
    caras = Counter(GRUPO[p] for x in decs for p in x["productos"])
    cajas = [x["caja"] for x in decs if x["productos"]]
    orden = [g for g in NOMBRES if caras[g]]
    nombre = dict(NOMBRES, **{"otro-haleon": "Otros Haleon"})
    rgb, _ = abrir(carpeta / prop["archivo"])
    original = Image.fromarray(rgb)
    exif = Image.open(carpeta / prop["archivo"]).getexif()
    telefono = " ".join(v for v in (exif.get(271, "").title(), exif.get(272, "")) if v) or "teléfono"
    fecha = exif.get(306, "")[:10].split(":")
    meses = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
    cuando = f"{int(fecha[2])} de {meses[int(fecha[1]) - 1]} de {fecha[0]}" if len(fecha) == 3 else ""
    mp = original.width * original.height / 1e6

    destino = base / "presentacion"
    destino.mkdir(parents=True, exist_ok=True)
    k = 2400 / max(original.size)
    original.resize((round(original.width * k), round(original.height * k)), Image.LANCZOS).save(
        destino / f"{args.codigo}_foto_original.jpg", quality=92)
    nueva = lambda: Image.new("RGB", (W * S, H * S), TINTA)  # noqa: E731

    # 1. La foto y la pregunta.
    lam = nueva()
    d = ImageDraw.Draw(lam)
    foto_en(lam, original)
    logos(lam)
    y = encabezado(d, "PLAN VICTORIA · CASO REAL", ["Así llega la foto", "del campo."],
                   f"Una góndola de droguería, {cuando}. Foto de {mp:.0f} MP tomada con un {telefono}, "
                   "sin trípode ni luz especial.")
    y += 40
    for t in ("¿Cuántas caras Haleon hay?", "¿De qué grupo es cada una?", "¿Cumple los mínimos del plan?"):
        d.rectangle([*px(X0, y + 12), *px(X0 + 6, y + 18)], fill=VERDE)
        d.text(px(X0 + 24, y), t, font=fuente("Archivo", "Medium", 30), fill=CLARO)
        y += 58
    pie(d, f"Foto {args.codigo} del lote de campo de octubre ({carpeta.name}, {tanda}).")
    lam.save(destino / f"{args.codigo}_1_foto.jpg", quality=92)

    # 2. Lo que ve el modelo.
    lam = nueva()
    d = ImageDraw.Draw(lam)
    vista = vision(original, cajas, FOTO[2])
    foto_en(lam, vista)
    logos(lam)
    y = encabezado(d, "PLAN VICTORIA · LO QUE VE EL MODELO", [f"{m['cuenta']} caras Haleon,", "contadas una a una."],
                   "Cada recuadro verde es una cara que cuenta. La competencia y el resto de la góndola quedan "
                   "en sombra: no se cuentan.")
    y += 26
    ancho = (W - 60 - X0 - 2 * 22) / 3
    for i, (cifra, texto) in enumerate(((f"{m['encontradas']}/{m['haleon']}", "caras Haleon encontradas"),
                                        (f"{m['exactos']}/{m['grupos']}", "grupos con el conteo exacto"),
                                        (f"{m['por_revisar']}", "cajas para revisar a mano"))):
        x = X0 + i * (ancho + 22)
        d.rounded_rectangle([*px(x, y), *px(x + ancho, y + 138)], radius=10 * S, fill=PANEL, outline=BORDE, width=S)
        d.text(px(x + 22, y + 14), cifra, font=fuente("Archivo", "Bold", 60), fill=VERDE)
        parrafo(d, (x + 22, y + 90), texto, fuente("Archivo", "Regular", 19), GRIS, ancho - 40)
    y += 138 + 34
    espaciado(d, (X0, y), "CARAS POR GRUPO", fuente("JetBrains Mono", "Medium", 15), GRIS)
    y += 34
    tope, x_barra, x_fin = max(caras.values()), X0 + 270, W - 60 - 50
    for g in sorted(orden, key=lambda g: -caras[g]):
        d.text(px(X0, y), nombre[g], font=fuente("Archivo", "Regular", 20), fill=CLARO)
        largo = (x_fin - x_barra) * caras[g] / tope
        d.rounded_rectangle([*px(x_barra, y + 7), *px(x_barra + largo, y + 21)], radius=3 * S, fill=VERDE)
        d.text(px(x_barra + largo + 12, y + 1), str(caras[g]), font=fuente("JetBrains Mono", "Medium", 18), fill=CLARO)
        y += 30
    pie(d, f"Sin entrenar: detector y galería de referencia, más la revisión de Claude ({claude['duracion_s']:.0f} s). "
           f"La cadena sola ya encontró {a['encontradas']} y dejó {a['por_revisar']} dudas; Claude las resolvió. "
           "Foto de la prueba ciega: no se usó para ajustar nada.")
    lam.save(destino / f"{args.codigo}_2_vision.jpg", quality=92)

    # 3. El dictamen.
    lam = nueva()
    d = ImageDraw.Draw(lam)
    foto_en(lam, vista)
    logos(lam)
    y = encabezado(d, "PLAN VICTORIA · EL DICTAMEN", ["Cumple o no cumple,", "grupo por grupo."],
                   "El mínimo de caras depende de la categoría de la droguería. "
                   f"{m['dictamen_igual']} de {m['dictamen']} decisiones iguales a las de la verificación.")
    y += 24
    columnas = [X0 + 300 + i * 172 for i in range(4)]
    f_cab, f_txt = fuente("JetBrains Mono", "Medium", 14), fuente("Archivo", "Regular", 20)
    espaciado(d, (X0, y), "GRUPO", f_cab, GRIS)
    espaciado(d, (X0 + 218, y), "CARAS", f_cab, GRIS)
    for x, cat in zip(columnas, e6.CATEGORIAS):
        espaciado(d, (x, y), cat.upper(), f_cab, GRIS)
    y += 30
    alto_fila = min(44, (960 - y) / len(orden))
    for g in orden:
        d.line([*px(X0, y - 6), *px(W - 60, y - 6)], fill=BORDE, width=S)
        d.text(px(X0, y + 4), nombre[g], font=f_txt, fill=CLARO)
        d.text(px(X0 + 230, y + 4), str(caras[g]), font=fuente("JetBrains Mono", "Medium", 20), fill=CLARO)
        for x, minimo in zip(columnas, e6.MINIMOS.get(g, (None,) * 4)):
            if minimo is None:
                d.text(px(x + 8, y + 4), "sin mínimo", font=fuente("Archivo", "Regular", 16), fill=TENUE)
                continue
            cumple = caras[g] >= minimo
            color = VERDE if cumple else ROJO
            fondo = tuple(round(c * 0.16 + t * 0.84) for c, t in zip(color, TINTA))
            d.rounded_rectangle([*px(x, y), *px(x + 150, y + 32)], radius=16 * S, fill=fondo)
            (check if cumple else equis)(d, x + 14, y + 9, 14, color)
            d.text(px(x + 40, y + 5), f"mín. {minimo}", font=fuente("Archivo", "Medium", 18), fill=color)
        y += alto_fila
    pie(d, "Mínimos del Plan Victoria SWAT 3 para el resto del país. Verificación: etiquetas revisadas por Claude; "
           "la validación humana está pendiente.")
    lam.save(destino / f"{args.codigo}_3_dictamen.jpg", quality=92)

    print(f"{args.codigo} ({foto}, {tanda}): {m['cuenta']} caras en {len(orden)} grupos; "
          f"exactos {a['exactos']}→{m['exactos']}/{m['grupos']}; dictamen {m['dictamen_igual']}/{m['dictamen']}; "
          f"encontradas {m['encontradas']}/{m['haleon']}; por revisar {a['por_revisar']}→{m['por_revisar']}")
    print(destino)


if __name__ == "__main__":
    main()
