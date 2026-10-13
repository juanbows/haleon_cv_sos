"""Análisis de las fotos de ejemplo con la API de Claude, para ir cerrando la lista de productos.

Por cada foto envía una vista completa reducida y 4 mosaicos a resolución completa, junto con la
lista vigente de productos (docs/CATALOGO_PRODUCTOS.md), y recibe un inventario validado:
productos Haleon con el texto leído, color, empaque y apariencia; productos de la competencia que
se les parecen; material del plan (rieles, cubos, exhibidores); y evidencia para las preguntas
abiertas de la lista.

No cuenta caras: un modelo de lenguaje con visión no es el contador (PLANTEAMIENTO §4.1.2).
El análisis es una propuesta; las decisiones se registran en docs/CATALOGO_PRODUCTOS.md.

Credenciales: ANTHROPIC_API_KEY en el entorno o en ml/.env (no se versiona).

Uso (desde la raíz del repositorio):
    ml/.venv/bin/python ml/analisis_claude/analizar.py [--limite N] [--solo FOTO] [--rehacer]

Escribe en ml/.salidas/analisis_claude/ un JSON por foto; ya analizadas se saltan (no se paga dos veces).
"""
import argparse
import base64
import io
import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import anthropic
from PIL import Image
from pydantic import BaseModel, Field

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "prueba_cpu"))
from comun import RAIZ, abrir, grupo, listar_fotos, nombre  # noqa: E402

MODELO = "claude-opus-5-5"
ESFUERZO = "high"
SALIDAS = RAIZ / "ml" / ".salidas" / "analisis_claude"
CATALOGO = RAIZ / "docs" / "CATALOGO_PRODUCTOS.md"
LADO_VISTA = 1600       # vista completa, solo para contexto
LADO_MAXIMO = 2576      # límite de la API en el lado mayor
TRASLAPE = 0.08
# Precios por millón de tokens de Claude Opus 5.5 (para estimar el costo; la factura manda)
PRECIO = {"entrada": 4.0, "salida": 20.0, "escritura_cache": 5.0, "lectura_cache": 0.20}


# ---------- Esquema de la respuesta ----------

class ProductoHaleon(BaseModel):
    codigo: str = Field(description="Código de la lista de productos (p. ej. RA, GX, SD_RA, TD_LU). 'NUEVO' si es Haleon y no está en la lista")
    marca: str
    producto: str = Field(description="Nombre del producto tal como se identifica en el empaque")
    texto_leido: list[str] = Field(description="Textos exactos legibles en el empaque que lo identifican (variante, sabor, edad)")
    color_dominante: str
    empaque: Literal["caja", "frasco", "tubo", "blister", "sobre", "otro"]
    apariencia: str = Field(description="Sabor, edición, empaque nuevo o viejo, tamaño de caja; vacío si no aplica")
    orientacion: Literal["de_frente", "parado", "acostado", "apilado", "no_claro"]
    certeza: Literal["alta", "media", "baja"]
    nota: str = Field(description="Por qué la certeza no es alta, o algo que el catálogo deba saber; vacío si nada")


class ParecidoNoHaleon(BaseModel):
    marca: str
    producto: str
    texto_leido: list[str]
    se_parece_a: str = Field(description="Código del producto Haleon al que se parece")
    por_que: str = Field(description="Qué lo hace parecido: color, forma, palabras compartidas")


class Material(BaseModel):
    tipo: Literal["riel", "cubo", "exhibidor", "base_today", "tira_today", "cabezote", "aviso_mostrador", "senalizacion_drogueria", "otro"]
    marca: str
    texto: str = Field(description="Texto legible del material")
    es_haleon: bool


class Evidencia(BaseModel):
    pregunta: Literal["N2_N2C", "avanzado_vs_rapida_accion", "sensodyne", "corega", "today_empaques",
                      "otro_haleon", "voltaren", "exhibidor_piso", "otra"]
    evidencia: str = Field(description="Lo que esta foto muestra sobre la pregunta, concreto y verificable")


class AnalisisFoto(BaseModel):
    seccion: Literal["otc", "cuidado_oral", "today", "mixta", "otra"]
    mueble: Literal["gondola_pared", "exhibidor_piso", "vitrina_mostrador", "estante", "otro"]
    productos_haleon: list[ProductoHaleon] = Field(description="Una entrada por producto y apariencia distintos, no por cara")
    parecidos_no_haleon: list[ParecidoNoHaleon]
    material: list[Material]
    evidencia_preguntas: list[Evidencia] = Field(description="Solo las preguntas de la lista (§9) sobre las que esta foto aporta algo")
    observaciones: str


# ---------- Instrucciones ----------

SISTEMA = f"""Eres analista de exhibición de productos Haleon en droguerías de Colombia (programa Plan Victoria).
Tu trabajo es ayudar a cerrar la lista de productos que usará un sistema de visión. Analizas una foto real
de una droguería y devuelves un inventario fiel de lo que se ve.

Reglas:
- Usa los códigos de la lista de productos que va abajo. Si un producto es de Haleon y no está en la lista, usa "NUEVO".
- Una entrada por producto y apariencia distintos que se vean en la foto. No cuentes caras ni unidades.
- Copia los textos tal como se leen en el empaque. Si no se lee, no lo inventes: baja la certeza y dilo en la nota.
- Separa con cuidado los pares que cambian de grupo (§6 de la lista): por ejemplo, Advil Max y Advil Gripa Max dicen "MAX".
- Productos de otras marcas: inclúyelos solo si se parecen a un producto Haleon (color, forma o palabras compartidas).
- Material: rieles, cubos, exhibidores, bases o tiras de Today, cabezotes, avisos de mostrador y señalización de la droguería, con su texto.
- Evidencia para las preguntas abiertas (§9 de la lista): solo si la foto muestra algo concreto sobre ellas.
- No incluyas nombres de droguerías, direcciones, teléfonos ni personas.
- Escribe en español.

La primera imagen es la foto completa reducida, para contexto. Las siguientes son mosaicos de la misma foto
a resolución completa (se traslapan un poco en los bordes); úsalos para leer los textos pequeños.

=== LISTA DE PRODUCTOS VIGENTE ===
{CATALOGO.read_text(encoding="utf-8")}
"""


# ---------- Imágenes ----------

def _jpeg(imagen: Image.Image) -> dict:
    buffer = io.BytesIO()
    imagen.save(buffer, format="JPEG", quality=90)
    datos = base64.standard_b64encode(buffer.getvalue()).decode("utf-8")
    return {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": datos}}


def _reducida(imagen: Image.Image, lado: int) -> Image.Image:
    escala = lado / max(imagen.size)
    if escala >= 1:
        return imagen
    return imagen.resize((round(imagen.width * escala), round(imagen.height * escala)), Image.LANCZOS)


def contenido_de(foto: Path) -> list[dict]:
    rgb, _ = abrir(foto)
    imagen = Image.fromarray(rgb)
    ancho, alto = imagen.size
    bloques = [{"type": "text", "text": "Foto completa (reducida):"}, _jpeg(_reducida(imagen, LADO_VISTA))]
    if max(ancho, alto) > LADO_MAXIMO:
        mosaico_ancho, mosaico_alto = round(ancho * (0.5 + TRASLAPE / 2)), round(alto * (0.5 + TRASLAPE / 2))
        nombres = ["arriba a la izquierda", "arriba a la derecha", "abajo a la izquierda", "abajo a la derecha"]
        for i, (x0, y0) in enumerate([(0, 0), (ancho - mosaico_ancho, 0), (0, alto - mosaico_alto),
                                      (ancho - mosaico_ancho, alto - mosaico_alto)]):
            mosaico = _reducida(imagen.crop((x0, y0, x0 + mosaico_ancho, y0 + mosaico_alto)), LADO_MAXIMO)
            bloques += [{"type": "text", "text": f"Mosaico {i + 1}, {nombres[i]}, resolución completa:"}, _jpeg(mosaico)]
    bloques.append({"type": "text", "text": "Analiza esta foto y devuelve el inventario."})
    return bloques


# ---------- Llamada ----------

def cargar_credenciales() -> None:
    archivo = RAIZ / "ml" / ".env"
    if "ANTHROPIC_API_KEY" in os.environ or not archivo.exists():
        return
    for linea in archivo.read_text(encoding="utf-8").splitlines():
        clave, _, valor = linea.strip().partition("=")
        if clave == "ANTHROPIC_API_KEY" and valor:
            os.environ["ANTHROPIC_API_KEY"] = valor.strip().strip('"').strip("'")


def costo(uso) -> float:
    return round((uso.input_tokens * PRECIO["entrada"] + uso.output_tokens * PRECIO["salida"]
                  + (uso.cache_creation_input_tokens or 0) * PRECIO["escritura_cache"]
                  + (uso.cache_read_input_tokens or 0) * PRECIO["lectura_cache"]) / 1e6, 4)


def analizar(cliente: anthropic.Anthropic, foto: Path) -> dict:
    inicio = time.perf_counter()
    respuesta = cliente.beta.messages.parse(
        model=MODELO,
        max_tokens=16000,
        system=[{"type": "text", "text": SISTEMA, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": contenido_de(foto)}],
        output_format=AnalisisFoto,
        output_config={"effort": ESFUERZO},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    registro = {
        "foto": nombre(foto),
        "grupo": grupo(foto),
        "modelo": respuesta.model,
        "esfuerzo": ESFUERZO,
        "solicitud": respuesta._request_id,
        "fecha": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "segundos": round(time.perf_counter() - inicio, 1),
        "fin": respuesta.stop_reason,
        "uso": {"entrada": respuesta.usage.input_tokens, "salida": respuesta.usage.output_tokens,
                "escritura_cache": respuesta.usage.cache_creation_input_tokens,
                "lectura_cache": respuesta.usage.cache_read_input_tokens},
        "costo_usd_aprox": costo(respuesta.usage),
    }
    if respuesta.stop_reason == "refusal":
        registro["error"] = f"rechazo: {getattr(respuesta.stop_details, 'category', None)}"
    elif respuesta.stop_reason == "max_tokens" or respuesta.parsed_output is None:
        registro["error"] = "respuesta incompleta (max_tokens o sin JSON válido)"
    else:
        registro["analisis"] = respuesta.parsed_output.model_dump()
    return registro


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limite", type=int, default=None)
    parser.add_argument("--solo", default=None, help="nombre de una foto (p. ej. 20261008_144049)")
    parser.add_argument("--rehacer", action="store_true", help="volver a analizar aunque exista el resultado")
    parser.add_argument("--hilos", type=int, default=3)
    args = parser.parse_args()

    cargar_credenciales()
    if "ANTHROPIC_API_KEY" not in os.environ:
        sys.exit("Falta ANTHROPIC_API_KEY: créala en ml/.env (no se versiona) o expórtala en la terminal.")
    SALIDAS.mkdir(parents=True, exist_ok=True)
    fotos = [f for f in listar_fotos() if args.solo in (None, nombre(f))][: args.limite]
    pendientes = [f for f in fotos if args.rehacer or not (SALIDAS / f"{nombre(f)}.json").exists()]
    print(f"{len(pendientes)} fotos por analizar ({len(fotos) - len(pendientes)} ya estaban)")

    cliente = anthropic.Anthropic()

    def una(foto: Path) -> None:
        try:
            registro = analizar(cliente, foto)
        except anthropic.APIStatusError as e:
            registro = {"foto": nombre(foto), "error": f"API {e.status_code}: {e.message}"}
        except anthropic.APIConnectionError as e:
            registro = {"foto": nombre(foto), "error": f"conexión: {e}"}
        (SALIDAS / f"{nombre(foto)}.json").write_text(json.dumps(registro, ensure_ascii=False, indent=1))
        estado = registro.get("error") or f"{len(registro['analisis']['productos_haleon'])} productos"
        print(f"{registro['foto']}: {estado} · {registro.get('segundos', '-')} s · US$ {registro.get('costo_usd_aprox', 0)}", flush=True)

    with ThreadPoolExecutor(max_workers=args.hilos) as grupo_hilos:
        list(grupo_hilos.map(una, pendientes))


if __name__ == "__main__":
    main()
