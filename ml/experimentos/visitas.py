"""Agrupa las fotos por visita a una droguería y escribe datos/etiquetas/visitas.json.

Una visita es la base de la partición de las pruebas: nunca se mezcla una misma droguería en la
galería y en la prueba. Regla: fotos del mismo día con menos de 15 minutos entre una y la siguiente
son de la misma visita (el equipo de campo fotografía una droguería y sigue a la otra). Las fotos sin
hora en el nombre se asignan a mano, con su razón.

Uso (desde la raíz):  ml/.venv/bin/python ml/experimentos/visitas.py
"""
from datetime import datetime, timedelta

from banco import ETIQUETAS, escribir_json
from comun import grupo, listar_fotos, nombre

UMBRAL = timedelta(minutes=15)
MANUALES = {
    "43f9d41a-e89f-460a-bd41-c37bd89f332f": ("2026-10-09 11:01", "hora leída del sello impreso en la foto"),
    "Screenshot_20261005_130110_Gallery": ("2026-10-05 11:56", "captura de pantalla de una foto tomada a las 11:56"),
}


def hora_de(n: str) -> tuple[datetime, str]:
    if n in MANUALES:
        texto, razon = MANUALES[n]
        return datetime.strptime(texto, "%Y-%m-%d %H:%M"), razon
    return datetime.strptime(n[:15], "%Y%m%d_%H%M%S"), "hora del nombre del archivo"


def main() -> None:
    fotos = sorted(listar_fotos(), key=lambda f: hora_de(nombre(f))[0])
    visitas, anterior, numero = {}, None, 0
    for foto in fotos:
        hora, razon = hora_de(nombre(foto))
        if anterior is None or hora.date() != anterior.date() or hora - anterior > UMBRAL:
            numero += 1
        anterior = hora
        visitas[nombre(foto)] = {"visita": f"V{numero:02d}", "hora": hora.isoformat(timespec="minutes"),
                                 "grupo": grupo(foto), "fuente_hora": razon}
    escribir_json(ETIQUETAS / "visitas.json", {
        "regla": "mismo día y menos de 15 minutos entre fotos consecutivas = misma visita",
        "fotos": visitas,
    })
    for v in sorted({d["visita"] for d in visitas.values()}):
        miembros = [f"{k} ({d['grupo'][:4]})" for k, d in visitas.items() if d["visita"] == v]
        print(v, ", ".join(miembros))


if __name__ == "__main__":
    main()
