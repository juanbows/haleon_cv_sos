"""Inventario de un lote de fotos de la campaña: metadatos, calidad, duplicados y visitas.

Lee la carpeta del lote (exportación del grupo de WhatsApp: fotos y _chat.txt) y escribe
<lote>/inventario.json. Por foto:
  - nombre original de la cámara, formato, resolución y megapíxeles;
  - EXIF: fecha de toma y si trae GPS; orientación;
  - nitidez (varianza del laplaciano a 1600 px de lado mayor);
  - si parece comprimida o reenviada (sin EXIF, nombre que no es de cámara, lado mayor ≤ 1600 px);
  - si ya estaba en el banco (`mock de fotos/`), por sha256 o por nombre de cámara;
  - quién la envió, con un código anónimo (capturador 1, 2…): los nombres no salen del chat;
  - la visita: mismo capturador, mismo día y menos de 15 minutos entre fotos consecutivas.

Uso (desde la raíz):  ml/.venv/bin/python ml/revision/inventario.py datos/campana/lote-01
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

import cv2
import numpy as np
import pillow_heif
from PIL import Image, ImageOps

pillow_heif.register_heif_opener()
RAIZ = Path(__file__).resolve().parents[2]
BANCO = RAIZ / "mock de fotos"
EXTENSIONES = {".jpg", ".jpeg", ".heic", ".png"}
UMBRAL_VISITA = timedelta(minutes=15)
LINEA_CHAT = re.compile(r"^\[(\d+)/(\d+)/(\d+), ([\d:]+ [AP]M)\] ~ ?(.*?): (.*?) <attached: (.+)>")
CAMARA = re.compile(r"(\d{8}_\d{6})")


def sha256(ruta: Path) -> str:
    return hashlib.sha256(ruta.read_bytes()).hexdigest()


def leer_chat(carpeta: Path) -> dict[str, dict]:
    """Archivo adjunto → remitente (código anónimo) y fecha de envío."""
    chat = carpeta / "_chat.txt"
    if not chat.exists():
        return {}
    codigos, salida = {}, {}
    texto = chat.read_text(encoding="utf-8")
    # WhatsApp usa espacios finos (U+202F, U+00A0), marcas de dirección (U+200E) y fines de línea de Windows
    for raro in ("\u202f", "\u00a0"):
        texto = texto.replace(raro, " ")
    texto = texto.replace("\u200e", "").replace("\r", "")
    for linea in texto.splitlines():
        m = LINEA_CHAT.match(linea.strip())
        if not m:
            continue
        d, mes, a, hora, remitente, _, adjunto = m.groups()
        codigo = codigos.setdefault(remitente.strip(), f"capturador {len(codigos) + 1}")
        enviado = datetime.strptime(f"{d}/{mes}/{a} {hora}", "%d/%m/%y %I:%M:%S %p")
        salida[adjunto.strip()] = {"capturador": codigo, "enviado": enviado.isoformat(timespec="minutes")}
    return salida


def metadatos(ruta: Path) -> dict:
    imagen = Image.open(ruta)
    exif = imagen.getexif()
    sub = exif.get_ifd(0x8769) if exif else {}
    gps = exif.get_ifd(0x8825) if exif else {}
    tomada = sub.get(0x9003) or exif.get(0x0132)
    orientacion = exif.get(274)
    imagen = ImageOps.exif_transpose(imagen).convert("RGB")
    ancho, alto = imagen.size
    escala = 1600 / max(ancho, alto)
    gris = cv2.cvtColor(np.asarray(imagen.resize((round(ancho * min(1, escala)), round(alto * min(1, escala))))),
                        cv2.COLOR_RGB2GRAY)
    return {
        "formato": ruta.suffix.lower().lstrip("."), "ancho": ancho, "alto": alto,
        "megapixeles": round(ancho * alto / 1e6, 1), "con_exif": bool(exif),
        "tomada_exif": str(tomada) if tomada else None, "con_gps": bool(gps), "orientacion_exif": orientacion,
        "nitidez": round(float(cv2.Laplacian(gris, cv2.CV_64F).var()), 1),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    chat = leer_chat(carpeta)
    banco = {}
    for r in BANCO.rglob("*"):
        if r.suffix.lower() in EXTENSIONES:
            banco[sha256(r)] = r.relative_to(RAIZ).as_posix()
            banco[r.name.split(".")[0]] = r.relative_to(RAIZ).as_posix()

    fotos = []
    for ruta in sorted(p for p in carpeta.iterdir() if p.suffix.lower() in EXTENSIONES):
        original = ruta.name.split("-", 1)[1] if re.match(r"^\d{8}-", ruta.name) else ruta.name
        camara = CAMARA.search(original)
        m = metadatos(ruta)
        hora = (datetime.strptime(m["tomada_exif"], "%Y:%m:%d %H:%M:%S") if m["tomada_exif"]
                else datetime.strptime(camara[1], "%Y%m%d_%H%M%S") if camara else None)
        huella = sha256(ruta)
        en_banco = banco.get(huella) or (banco.get(original.split(".")[0]) if camara else None)
        dudas = []
        if not m["con_exif"]:
            dudas.append("sin EXIF")
        if not camara:
            dudas.append("nombre que no es de cámara")
        if max(m["ancho"], m["alto"]) <= 1600:
            dudas.append("lado mayor ≤ 1600 px")
        fotos.append({
            "archivo": ruta.name, "original": original, "sha256": huella, **m,
            "tomada": hora.isoformat(timespec="seconds") if hora else None,
            **chat.get(ruta.name, {"capturador": None, "enviado": None}),
            "en_banco": en_banco, "comprimida_o_reenviada": dudas,
        })

    # Visitas: mismo capturador, mismo día, < 15 minutos entre fotos consecutivas
    numero, anterior = 0, None
    for f in sorted(fotos, key=lambda f: (f["capturador"] or "", f["tomada"] or f["enviado"] or "")):
        hora = datetime.fromisoformat(f["tomada"] or f["enviado"])
        if (anterior is None or f["capturador"] != anterior[0] or hora.date() != anterior[1].date()
                or hora - anterior[1] > UMBRAL_VISITA):
            numero += 1
        f["visita"] = f"L1-V{numero:02d}"
        anterior = (f["capturador"], hora)

    (carpeta / "inventario.json").write_text(json.dumps({
        "lote": carpeta.name, "generado": datetime.now().isoformat(timespec="minutes"),
        "regla_visita": "mismo capturador, mismo día y menos de 15 minutos entre fotos consecutivas",
        "fotos": sorted(fotos, key=lambda f: f["archivo"])}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    nuevas = [f for f in fotos if not f["en_banco"]]
    print(f"{len(fotos)} fotos · {len(fotos) - len(nuevas)} ya estaban en el banco · {len(nuevas)} nuevas · "
          f"{numero} visitas")


if __name__ == "__main__":
    sys.exit(main())
