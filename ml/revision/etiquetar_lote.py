"""Etiquetas de una tanda de la campaña: correcciones de Claude sobre las propuestas de la cadena.

Las etiquetas viven en datos/etiquetas/campana/<lote>/cajas/<foto>.json (versionado). Cada caja guarda
su `propuesta` (la de la máquina), su `etiqueta` y su `fuente`:
  - "claude": Claude la miró y la fijó (corrección o aceptación tras revisar su hoja);
  - "maquina": rechazo lejano aceptado sin mirar uno por uno (se estima su error con la muestra);
  - "persona": validada por una persona (más adelante, MODELO §16.3).

Uso (desde la raíz):
    # correcciones de una foto, con la sintaxis de ml/experimentos/etiquetar.py ("12-15 GX; 20 NH; + x1,y1,x2,y2 RA")
    ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 F06 "12 RA; 14-15 X"
    # todas las correcciones de una tanda desde un archivo versionado {"F06": "12 RA; 14-15 X", …}
    ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 --archivo datos/etiquetas/campana/lote-01/correcciones/tanda-2.json
    # al terminar de revisar las hojas de una tanda: lo no corregido toma la propuesta
    ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 --aceptar tanda-1
    ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 --estado tanda-1

Al aceptar: las aceptadas y en duda toman su producto propuesto (fuente "claude": se revisaron en las
hojas de identidad); los rechazos lejanos toman "NH" (fuente "maquina"). Los rechazos cercanos deben
quedar con una etiqueta explícita: si falta alguna, no se acepta la tanda.
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / "ml" / "experimentos"))
from etiquetar import aplicar  # noqa: E402


def rutas(carpeta: Path):
    base = RAIZ / "ml" / ".salidas" / "revision" / carpeta.name / "propuestas"
    destino = RAIZ / "datos" / "etiquetas" / "campana" / carpeta.name / "cajas"
    return base, destino


def cargar(carpeta: Path, foto: str) -> dict:
    base, destino = rutas(carpeta)
    ruta = destino / f"{foto}.json"
    if ruta.exists():
        return json.loads(ruta.read_text())
    p = json.loads((base / f"{foto}.json").read_text())
    cajas = []
    for c in p["cajas"]:
        propuesta = c["propuesta_imagen"] if c["estado"] in ("haleon", "duda") else (
            None if c["estado"] == "cerca" else "NH")
        cajas.append({"n": c["n"], "caja": c["caja"], "estado": c["estado"], "propuesta": propuesta,
                      "etiqueta": None, "fuente": None, "nota": ""})
    return {"foto": foto, "archivo": p["archivo"], "lote": carpeta.name, "visita": p["visita"],
            "ancho": p["ancho"], "alto": p["alto"], "cajas": cajas}


def guardar(carpeta: Path, datos: dict) -> None:
    _, destino = rutas(carpeta)
    destino.mkdir(parents=True, exist_ok=True)
    (destino / f"{datos['foto']}.json").write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n",
                                                   encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("lote", type=Path)
    parser.add_argument("codigo", nargs="?", help="código de la foto en el lote (F01…)")
    parser.add_argument("asignaciones", nargs="?", default="")
    parser.add_argument("--archivo", type=Path,
                        help="JSON {código: asignaciones} con las correcciones de una tanda (queda como registro)")
    parser.add_argument("--aceptar", help="tanda a cerrar: lo no corregido toma la propuesta")
    parser.add_argument("--estado", help="tanda de la que se muestra el avance")
    args = parser.parse_args()
    carpeta = args.lote.resolve()
    tandas = json.loads((carpeta / "tandas.json").read_text())
    por_codigo = {c: f for f, c in tandas["codigos"].items()}
    hoy = date.today().isoformat()

    def corregir(codigo: str, asignaciones: str) -> None:
        datos = cargar(carpeta, por_codigo[codigo])
        antes = {c["n"]: (c["etiqueta"], c.get("fondo"), c.get("nivel"), c.get("parado"), c.get("nota"))
                 for c in datos["cajas"]}
        errores = aplicar(datos, asignaciones)
        if errores:
            raise SystemExit(f"{codigo}: nada se guardó:\n  " + "\n  ".join(errores))
        for c in datos["cajas"]:
            if c["n"] not in antes or antes[c["n"]] != (c["etiqueta"], c.get("fondo"), c.get("nivel"), c.get("parado"),
                                                         c.get("nota")):
                c.update(fuente="claude", fecha=hoy)
        guardar(carpeta, datos)
        print(f"{codigo}: {sum(c['fuente'] == 'claude' for c in datos['cajas'])} cajas fijadas por Claude")

    if args.codigo:
        corregir(args.codigo, args.asignaciones)
    if args.archivo:
        for codigo, asignaciones in json.loads(args.archivo.read_text()).items():
            corregir(codigo, asignaciones)

    for tanda in filter(None, (args.aceptar, args.estado)):
        pendientes, total = [], 0
        for foto in tandas["tandas"][tanda]:
            datos = cargar(carpeta, foto)
            for c in datos["cajas"]:
                total += 1
                if c["etiqueta"] is None and c["estado"] == "cerca":
                    pendientes.append(f"{tandas['codigos'][foto]}#{c['n']}")
            if args.aceptar == tanda and not pendientes:
                for c in datos["cajas"]:
                    if c["etiqueta"] is None:
                        c.update(etiqueta=c["propuesta"], fecha=hoy,
                                 fuente="maquina" if c["estado"] == "no-haleon" else "claude")
                guardar(carpeta, datos)
        if pendientes:
            print(f"{tanda}: {len(pendientes)} rechazos cercanos sin etiqueta: {', '.join(pendientes[:30])}")
            if args.aceptar == tanda:
                raise SystemExit("No se aceptó la tanda: faltan los rechazos cercanos de arriba")
        else:
            print(f"{tanda}: {total} cajas; {'aceptada' if args.aceptar == tanda else 'lista para aceptar'}")


if __name__ == "__main__":
    main()
