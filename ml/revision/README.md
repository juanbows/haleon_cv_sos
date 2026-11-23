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
ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20         # ficha de una foto: lo que vería el auditor y los errores
ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 F20   # revisión con Claude Code en consola (suscripción)
ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 --tanda tanda-1 --propuestas propuestas   # toda la tanda; se detiene si se agota el límite
ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20 --claude    # la ficha con esa revisión aplicada
ml/.venv/bin/python ml/revision/medir_claude.py datos/campana/lote-01 tanda-2        # cadena sola frente a cadena + Claude en la tanda
ml/.venv/bin/python ml/revision/validacion_claude.py datos/campana/lote-01 tanda-2   # hojas para que una persona valide los cambios de Claude
ml/.venv/bin/python ml/revision/presentacion.py datos/campana/lote-01 F11 --propuestas propuestas  # láminas 16:9 de un caso para presentar
```

| Archivo | Qué hace | Escribe |
|---|---|---|
| `inventario.py` | Formato, resolución, EXIF (fecha, GPS), nitidez, si llegó comprimida, duplicados con el banco, capturador con código anónimo y visita | `<lote>/inventario.json` |
| `rieles_lote.py` | OCR de cada foto nueva (lado mayor ≤ 4080 px): frases de riel Haleon, Today y competencia | `ml/.salidas/revision/<lote>/ocr.json` |
| `clasificar.py` | Propuesta por foto (zona Haleon, secciones, rieles). Conserva la revisión de Claude (`revision`, con `fuente` y `fecha`) | `<lote>/clasificacion.json` |
| `cadena_lote.py` | Detector SKU-110K combinado, texto del OCR por caja, SigLIP2 contra la galería del banco (o ampliada con `--galeria` y curada con `--curar`) con rechazo y duda por grupo, zonas automáticas. Estado por caja: `haleon`, `duda`, `cerca`, `no-haleon` | `ml/.salidas/revision/<lote>/propuestas/<foto>.json`, `_mapa.jpg` (2000 px, numerado), `_emb.npy` |
| `paquetes.py` | Define las tandas (`--tandas N`) y arma las hojas de una tanda: identidad por producto propuesto (del menor margen al mayor), rechazos cercanos y una muestra de 48 rechazos lejanos | `<lote>/tandas.json`, `ml/.salidas/revision/<lote>/tanda-N/` |
| `medir_tanda.py` | Compara las propuestas de una corrida con las etiquetas finales de una tanda: Haleon aceptadas, precisión por estado y carga de revisión (`--propuestas` elige la corrida) | pantalla |
| `ficha_lote.py` | Ficha de una foto: las cajas de la cadena como las vería el auditor, la tabla por grupo con la verdad y los mínimos, y una segunda imagen con los errores (falsos, otro grupo, variante, Haleon perdidas). Usar una corrida cuya galería no tenga la tanda de la foto. Con `--claude` aplica la revisión de `revision_claude_lote.py` con sus reglas: solo cuentan las cajas nuevas al frente o apiladas; Claude identifica y el detector ubica (una caja de Claude que es el mismo objeto que una del detector toma la caja del detector); un `UNK` sobre un rechazo queda rechazado; las medias cajas vecinas del mismo producto cuentan como uno | `fichas/<código>_ficha.jpg`, `_errores.jpg` |
| `revision_claude_lote.py` | Una llamada a `claude -p` por foto (suscripción, carpeta fuera del repositorio, solo Read, esquema JSON): revisa con recortes las cajas en duda o cercanas al umbral y, en la región Haleon con cuadrícula, señala productos sin caja, cajas dobles y cajas no Haleon (PRUEBAS_MODELO §11.6). Las cajas de los recortes van en morado con su `rNN` para que no se repitan, y en fotos comprimidas la región se amplía hasta 3 veces con cuadrícula cada 50 px. Cada recorte dice cuántos productos encierra (medias cajas vecinas cuentan como uno; cajas dobles, como dos). `--tanda` corre una tanda completa y se detiene limpio si se agota el límite de uso. Versión en `correcciones.json`. `--solo-imagenes` prepara sin llamar; `--renormalizar` rehace las correcciones desde la respuesta guardada | `ml/.salidas/revision/<lote>/claude/<código>/` |
| `medir_claude.py` | Por foto y en total: grupos exactos, dictamen igual a la verdad, Haleon encontradas y cajas por revisar, con y sin la revisión de Claude; cambios por tipo, tiempo y uso | `claude/resumen-<tanda>.md` y `.json` |
| `validacion_claude.py` | Muestra estratificada (semilla fija) de los cambios de Claude que mueven el conteo, en hojas numeradas con el recorte, lo que proponía la cadena y lo que dice Claude, para que una persona responda por número | `claude/validacion-<tanda>/hoja_NN.jpg`, `items.json` |
| `presentacion.py` | Tres láminas de 16:9 con la identidad del Plan Victoria para mostrar un caso: la foto como llega, la foto en penumbra con cada cara Haleon contada en corchetes verdes y las cifras, y el dictamen por grupo y categoría. Usa las fuentes de la web (`web/.next`, tras `npm run build`) | `presentacion/<código>_1_foto.jpg`, `_2_vision.jpg`, `_3_dictamen.jpg`, `_foto_original.jpg` |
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
