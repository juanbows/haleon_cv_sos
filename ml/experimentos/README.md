# ml/experimentos/ — banco de pruebas del planteamiento

Comprueba con fotos reales si la solución de `docs/INVESTIGACION_MODELO.md` §5 funciona.
- **Protocolo, criterios y resultados:** `docs/PRUEBAS_MODELO.md`.
- **Regla:** los criterios se escriben antes de correr y no se mueven después.

## Flujo

```bash
# desde la raíz del repositorio
ml/.venv/bin/python ml/experimentos/visitas.py                 # agrupa las fotos por visita → datos/etiquetas/visitas.json
ml/.venv/bin/python ml/experimentos/candidatos.py --grupo programa   # cajas, texto y hojas para etiquetar
ml/.venv/bin/python ml/experimentos/etiquetar.py FOTO "1-3 NH; 4 GX; + x1,y1,x2,y2 RA (nota)" --estado
ml/.venv/bin/python ml/experimentos/e1_identidad.py           # E1 (identidad) y E2 (texto), ~10 min en CPU
ml/.venv/bin/python ml/experimentos/e6_conteo.py              # E6a (conteo con la cadena), ~2 min
ml/.venv/bin/python ml/experimentos/zonas.py                  # zonas de verdad → datos/etiquetas/zonas.json
ml/.venv/bin/python ml/experimentos/e6b_zona.py               # E6b (conteo dentro de la zona), ~2 min
ml/.venv/bin/python ml/experimentos/ficha.py                  # ficha por foto: la cadena como la vería el auditor
ml/.venv/bin/python ml/experimentos/e7_caras.py               # E7 (caras válidas con el motor de la app; necesita npm install en web/)
```

| Archivo | Qué hace |
|---|---|
| `banco.py` | Rutas, códigos de producto → grupo, etiquetas válidas |
| `visitas.py` | Agrupa fotos en visitas (mismo día, < 15 min). La visita es la unidad de partición |
| `reglas_texto.py` | Propone el producto a partir del texto leído en la caja (siempre exige la marca) |
| `candidatos.py` | Detector en modo combinado + OCR + propuesta; mapa numerado y hojas de recortes en `ml/.salidas/experimentos/candidatos/` |
| `etiquetar.py` | Guarda las etiquetas verificadas en `datos/etiquetas/cajas/<foto>.json`; admite cajas omitidas por el detector |
| `zonas.py` | Zonas Haleon marcadas a mano (verdad de E6b) → `datos/etiquetas/zonas.json` |
| `e6b_zona.py` | E6b: conteo e intrusos dentro de la zona; E6b-1 con zona a mano, E6b-2 con zona automática (OCR del riel + cajas). Intruso = competencia **al frente**; regla exploratoria `al_frente` |
| `e7_caras.py` | E7: estructura por geometría (nivel, fondo, parado) y caras válidas con `evaluarCaja` del motor (`web/scripts/evaluar-cajas.ts`); Cuidado Oral desde el banco. Guarda la corrida registrada y la exploratoria con base inclinada |
| `ficha.py` | Ficha por foto con la zona confirmada: cajas en colores (Haleon, por revisar, intruso, fondo) y tabla por grupo con la verdad y los mínimos. Duda por grupo, 10 % (exploratorio, PRUEBAS_MODELO §8.10) |
| `revision_claude.py` | Opción (MODELO §13.1): Claude Code en consola (`claude -p`, suscripción) revisa las cajas en duda de una foto; prueba de humo de E8 (PRUEBAS_MODELO §10) |
| `e6_conteo.py` | E6a: cadena completa sin zona (detector → SigLIP2 → rechazo y duda calibrados en validación anidada); conteo por foto y grupo frente a la verdad |
| `e1_identidad.py` | E1 y E2: embeddings congelados (SigLIP2, DINOv2), 1-NN y prototipo, una visita afuera, galerías de k = 1/3/5, abstención, rechazo de `NH`, fusión con texto |

## Etiquetas

- **Código de producto** de `docs/CATALOGO_PRODUCTOS.md`.
- **`G:<grupo>`**, si no se distingue el producto.
- **`NH`**: no Haleon.
- **`UNK`**: no identificable.
- **`X`**: no es producto o la caja está mal hecha.
- Estructura, opcional: **`fondo`** (detrás de la primera fila: no es cara ni intruso) o **`frente`**; **`n1`, `n2`…** (nivel de apilado); **`parado`**. Con `etiquetar.py`: `"36-45 NH fondo"`, o para conservar la etiqueta `"12 = n1 parado"`. `--estructura` deja constancia de que se revisó toda la foto.

Las etiquetas viven en `datos/etiquetas/` (versionado: el repositorio es privado). Las salidas viven en `ml/.salidas/experimentos/` y también se versionan desde el 2026-10-26; el índice está en `ml/.salidas/LEEME.md`. La hoja de ruta de mejoras está en `docs/PRUEBAS_MODELO.md` §7.
