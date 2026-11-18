# ml/revision/ — revisión de lotes de la campaña con Claude en el chat

Herramientas del ciclo de MODELO §16: la máquina propone y Claude revisa en el chat, con la fuente registrada.

```bash
# desde la raíz; el lote es la exportación del grupo de WhatsApp descomprimida en datos/campana/<lote>/
ml/.venv/bin/python ml/revision/inventario.py datos/campana/lote-01    # metadatos, calidad, duplicados, visitas
ml/.venv/bin/python ml/revision/rieles_lote.py datos/campana/lote-01   # OCR de rieles (~10 min en CPU; se puede retomar)
ml/.venv/bin/python ml/revision/clasificar.py datos/campana/lote-01    # propuesta: zona Haleon y sección por foto
# Claude revisa clasificacion.json en el chat (campo "revision"); luego, sobre las fotos con zona Haleon:
ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01   # cadena sin entrenar (~1 min en GPU)
ml/.venv/bin/python ml/revision/paquetes.py datos/campana/lote-01 --tandas 2   # tandas por fecha y códigos F01…
ml/.venv/bin/python ml/revision/paquetes.py datos/campana/lote-01 --tanda 1    # hojas de revisión de la tanda
ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 contexto F06#120 # dudas a resolución completa
ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 F06 "12 RA; 14-15 X; + x1,y1,x2,y2 CE"
ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 --aceptar tanda-1
# tanda siguiente con la galería ampliada (y curada, por defecto) con lo ya revisado
ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01 --fotos tanda-2 --galeria tanda-1 --reusar-cajas
ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 --archivo datos/etiquetas/campana/lote-01/correcciones/tanda-2.json
ml/.venv/bin/python ml/revision/medir_tanda.py datos/campana/lote-01 tanda-2     # qué tan bien propuso la cadena
```

| Archivo | Qué hace | Escribe |
|---|---|---|
| `inventario.py` | Formato, resolución, EXIF (fecha, GPS), nitidez, si llegó comprimida, duplicados con el banco, capturador con código anónimo y visita | `<lote>/inventario.json` |
| `rieles_lote.py` | OCR de cada foto nueva (lado mayor ≤ 4080 px): frases de riel Haleon, Today y competencia | `ml/.salidas/revision/<lote>/ocr.json` |
| `clasificar.py` | Propuesta por foto (zona Haleon, secciones, rieles). Conserva la revisión de Claude (`revision`, con `fuente` y `fecha`) | `<lote>/clasificacion.json` |
| `cadena_lote.py` | Detector SKU-110K combinado, texto del OCR por caja, SigLIP2 contra la galería del banco (o ampliada con `--galeria` y curada con `--curar`) con rechazo y duda por grupo, zonas automáticas. Estado por caja: `haleon`, `duda`, `cerca`, `no-haleon` | `ml/.salidas/revision/<lote>/propuestas/<foto>.json`, `_mapa.jpg` (2000 px, numerado), `_emb.npy` |
| `paquetes.py` | Define las tandas (`--tandas N`) y arma las hojas de una tanda: identidad por producto propuesto (del menor margen al mayor), rechazos cercanos y una muestra de 48 rechazos lejanos | `<lote>/tandas.json`, `ml/.salidas/revision/<lote>/tanda-N/` |
| `medir_tanda.py` | Compara las propuestas de una corrida con las etiquetas finales de una tanda: Haleon aceptadas, precisión por estado y carga de revisión (`--propuestas` elige la corrida) | pantalla |
| `lupa.py` | Vistas para resolver dudas: `contexto`, `caja` y `abajo` (pie de la caja, para leer "100 tabletas masticables" o "& GUM"), `region` (zona del mapa con cajas numeradas y regla) y `nuevas` (comprueba cajas antes de agregarlas) | `ml/.salidas/revision/<lote>/lupa/` |
| `etiquetar_lote.py` | Guarda las correcciones de Claude por foto (sintaxis de `ml/experimentos/etiquetar.py`, coordenadas del mapa de 2000 px para las cajas nuevas, nota entre paréntesis sin punto y coma). `--archivo` aplica un JSON {código: correcciones}, que queda versionado en `datos/etiquetas/campana/<lote>/correcciones/`. `--aceptar` llena lo no corregido con la propuesta y exige etiqueta explícita en los rechazos cercanos | `datos/etiquetas/campana/<lote>/cajas/<foto>.json` |

**Ciclo de revisión de una tanda en el chat** (MODELO §16.2; resultados de la tanda 1 en PRUEBAS_MODELO §11.4):
1. Hojas de identidad: lo que no encaja en su grupo salta a la vista. Las dudas se miran con `lupa.py`.
2. Rechazos cercanos: cada uno lleva etiqueta explícita (ahí se esconden los Haleon rechazados).
3. Muestra de rechazos lejanos: estima cuántos Haleon se pierden sin mirarlos uno por uno.
4. Mapas de cada foto, y `lupa.py region` en las zonas densas: cajas omitidas, pilas unidas, zonas.
5. Correcciones con `etiquetar_lote.py`, comprobando antes las cajas nuevas con `lupa.py nuevas`, y `--aceptar`.

Las notas de las cajas registran lo que el motor necesitará después: "parada" (Corega), "al revés", "girada", "tras el vidrio".

- Los nombres de las personas del chat no salen de `_chat.txt`: el inventario usa "capturador 1, 2…".
- Las exportaciones en zip no se versionan (superan 100 MB); su contenido sí.
