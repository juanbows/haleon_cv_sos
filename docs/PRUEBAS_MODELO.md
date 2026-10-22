# Pruebas del planteamiento — Riel · Plan Victoria

**Qué es.** El registro de las pruebas que comprueban si la solución de [INVESTIGACION_MODELO.md](INVESTIGACION_MODELO.md) §5 funciona con nuestras fotos.

**Reglas:**
- Cada prueba tiene una pregunta, datos, procedimiento y **criterios de aprobación escritos antes de correrla**. Los resultados no mueven los criterios.
- Nada se entrena con las fotos de prueba.

**Código:**
- [ml/experimentos/](../ml/experimentos/): banco de pruebas.
- [datos/etiquetas/](../datos/etiquetas/): etiquetas verificadas.
- `ml/.salidas/experimentos/`: salidas regenerables.

---

## 1. Banco de pruebas

### 1.1 Datos

| Elemento | Detalle |
|---|---|
| Fotos | Las 16 fotos de `mock de fotos/programa/` (octubre de 2026, Samsung A05, 9–12 MP). Son ilustrativas, no el lote definitivo |
| Visitas | 12 visitas a droguerías, en `datos/etiquetas/visitas.json`. Regla: mismo día y menos de 15 minutos entre fotos consecutivas. **La visita es la unidad de partición**: una droguería nunca queda a la vez en la galería y en la prueba |
| Cajas candidatas | Detector YOLO11s SKU-110K en modo combinado (pasada completa + cajas pequeñas que solo salen por mosaicos), `ml/experimentos/candidatos.py` |
| Etiquetas | `datos/etiquetas/cajas/<foto>.json`. El detector propuso las cajas y el texto propuso una etiqueta; **Claude revisó cada recorte en el chat** y fijó la etiqueta final con `etiquetar.py`. Las cajas que el detector no encontró se agregaron a mano (`origen: manual`) |

**Etiquetas posibles:**
- un código de producto de [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md);
- `G:<grupo>`, cuando no se distingue el producto;
- `NH`: no Haleon;
- `UNK`: no identificable (lejos, tapado);
- `X`: no es un producto o la caja está mal hecha (mitad de una caja, reflejo, aviso, persona).

**Conteo del banco (2026-10-22):**

| | Cajas |
|---|---|
| Total | 1.551 (9 agregadas a mano) |
| Productos Haleon | **341**, de 30 productos más 3 cajas con solo el grupo, en 12 visitas |
| No Haleon (`NH`) | 1.069 |
| No identificables (`UNK`) | 90 |
| Mal detectadas o no producto (`X`) | 51 |

**Cajas Haleon por producto (y en cuántas visitas aparecen):**

| Producto | Cajas | Visitas | Producto | Cajas | Visitas |
|---|---|---|---|---|---|
| SC | 37 | 8 | GR | 10 | 6 |
| CE | 31 | 6 | GM | 9 | 7 |
| N2 | 20 | 10 | SD_RA | 8 | 4 |
| GX | 19 | 8 | SD_RP | 7 | 4 |
| CH | 18 | 9 | VO | 6 | 4 |
| EC | 16 | 8 | SD_PC | 6 | 3 |
| CG_CR | 16 | 4 | CA | 5 | 3 |
| RA | 15 | 8 | AV, N2C, FE | 4 c/u | 4 c/u |
| UL | 15 | 8 | CG_TB | 3 | 3 |
| BB | 14 | 10 | SD_SE, DG, TD_TP, TD_PG | 2 c/u | 2 c/u |
| FO | 13 | 7 | TD_LU, TD_LA, TD_RS | 1 c/u | 1 c/u |
| N7, AG, MX | 12 c/u | 9, 7, 8 | AT | 11 | 5 |

**Límites del banco:**
- **Son pocas fotos.** Los productos con 1–2 visitas no se pueden evaluar sin galería externa; se reportan aparte.
- **Un solo etiquetador.** No hay medida de acuerdo entre anotadores.
- **Solo están las omisiones que se notaron.** Las cajas agregadas a mano son las que se vieron faltar al revisar, así que el recall del detector que sale de aquí es un **techo**, no la cifra real.
- **Los Today son casi todos de una visita.** No hay datos para evaluar Today.

---

## 2. E1 · Identidad sin entrenar (y E2 · fusión con el texto)

**Pregunta.** ¿Una galería de embeddings congelados, sin entrenar nada, identifica bien el producto y el grupo de cada caja Haleon? ¿Rechaza lo que no es Haleon? ¿Cuánto ayuda el texto en los pares casi duplicados?

### 2.1 Procedimiento (fijado antes de correr)

1. **Recortes:** cada caja verificada se recorta de la foto original, **se rellena a cuadrado** con gris neutro (conserva la forma, que distingue tamaños) y se reduce a 224 × 224.
2. **Modelos** (congelados, sin ajuste):

   | Modelo | Licencia |
   |---|---|
   | DINOv2 ViT-S/14 (`facebook/dinov2-small`), token CLS | Apache-2.0 |
   | SigLIP2 base (`google/siglip2-base-patch16-224`), embedding de imagen | Apache-2.0 |

   DINOv3 queda **pendiente**: Hugging Face exige aceptar sus términos (acceso restringido).
3. **Partición: una visita afuera.** Para cada visita V:
   - la **galería** son las cajas Haleon etiquetadas con producto de las **otras** visitas;
   - las **consultas** son las cajas Haleon y `NH` de V.
4. **Clasificación:** vecino más cercano por coseno (1-NN) y prototipo por producto (promedio).
   - El grupo sale del producto predicho.
   - Las consultas cuyo producto no tiene galería fuera de su visita se cuentan aparte como **"sin galería"**.
5. **Tamaño de galería:** todas las cajas disponibles, y además **k = 1, 3 y 5 por producto** (5 sorteos), para simular una galería pequeña.
6. **Abstención:** margen entre la similitud al mejor producto y al segundo. Se reporta la exactitud cuando se responde el 80 % más seguro (cobertura 80 %).
7. **Rechazo de no Haleon:** puntaje = similitud máxima a la galería.
   - AUROC Haleon frente a `NH`.
   - Fracción de `NH` aceptadas como Haleon con el umbral que conserva el 95 % de las Haleon.
8. **E2, fusión con el texto (OCR):** a cada consulta se le aplica `reglas_texto.py` sobre las líneas leídas dentro de la caja.
   - Si el texto da un **producto**, decide el texto.
   - Si da un **grupo** (`G:x`), el 1-NN se restringe a los productos de x.
   - Si da **`NH`**, la caja se rechaza.
   - **Sin texto**, decide el 1-NN.

   Se reporta también **"solo texto"**: su cobertura y exactitud.

### 2.2 Criterios de aprobación (fijados antes de correr)

| Criterio | Umbral |
|---|---|
| **E1 · grupo** | Con galería de todas las otras visitas: exactitud de **grupo ≥ 90 %** sin abstención, **o ≥ 95 % con cobertura 80 %** |
| E1 · producto | Se reporta; no tiene umbral (lo pide el apilado, no el mínimo) |
| E1 · galería pequeña | Se reporta k = 5; debe quedar a ≤ 5 puntos de la galería completa para que una galería de ~5 fotos por apariencia sea viable |
| **E2 · fusión** | Corrige **al menos la mitad** de los errores de E1 en los pares casi duplicados (CATALOGO §6), sin aumentar los errores fuera de esos pares |
| Rechazo | Informativo: AUROC y `NH` aceptadas al 95 % de recall. El rechazo dentro del riel se mide en otra prueba |
| Elección de modelo | El de mejor exactitud de grupo con abstención ≤ 20 % (decisión de INVESTIGACION §6) |

### 2.3 Resultados (corrida del 2026-10-22)

**Comando:** `ml/.venv/bin/python ml/experimentos/e1_identidad.py`. Toma 10,5 minutos en CPU (12 núcleos), con un pico de 1,7 GB de RAM. Los resultados completos quedan en `ml/.salidas/experimentos/e1/resultados.json`.

**Consultas:** 338 cajas Haleon evaluables (3 no tenían su producto en ninguna otra visita) y 1.069 `NH`.

**E1 · identidad sin entrenar (1-NN, galería con todas las otras visitas):**

| Modelo | Grupo | Producto | Grupo con cobertura 80 % | AUROC Haleon/NH | NH aceptadas al 95 % de recall |
|---|---|---|---|---|---|
| **SigLIP2 base** | **98,5 %** | **95,2 %** | **99,6 %** | **0,992** | **2,3 %** |
| DINOv2 ViT-S | 92,3 % | 87,5 % | 97,0 % | 0,963 | 22,5 % |

El prototipo por producto (promedio) da casi lo mismo que 1-NN: SigLIP2, grupo 98,5 % y producto 94,9 %; DINOv2, 91,7 % y 85,7 %.

**Galería pequeña (1-NN, promedio de 5 sorteos):**

| Fotos por producto en la galería | SigLIP2 grupo | SigLIP2 producto | DINOv2 grupo | DINOv2 producto |
|---|---|---|---|---|
| 1 | 94,8 % | 83,9 % | 75,5 % | 60,8 % |
| 3 | 98,0 % | 91,5 % | 85,1 % | 75,3 % |
| **5** | **98,4 %** | **93,3 %** | 87,3 % | 79,6 % |
| Todas | 98,5 % | 95,2 % | 92,3 % | 87,5 % |

**E2 · fusión con el texto (política fijada: si el texto da un producto, decide el texto):**

| Modelo | Grupo | Producto | Errores en pares casi duplicados | Otros errores |
|---|---|---|---|---|
| SigLIP2 solo | 98,5 % | 95,2 % | 10 | 6 |
| SigLIP2 + texto | 97,9 % | 94,6 % | 12 | 6 |
| DINOv2 solo | 92,3 % | 87,5 % | 17 | 25 |
| DINOv2 + texto | 96,2 % | 91,3 % | 19 | 10 |

**Solo texto (reglas sobre el OCR):**
- da un producto en **164 de 341** cajas Haleon y acierta **160 (97,6 %)**;
- da al menos el grupo correcto en 187;
- no tomó ninguna `NH` por Haleon;
- sus 4 errores son 2 × GX→GR y 2 × N2C→N2.

**Tiempo en CPU:** SigLIP2 tarda **~216 ms por recorte**. Con ~80 cajas por foto son unos 17 s, más ~7 s de OCR y detector: **~25 s por foto** y ~15 minutos para las 36 fotos de un mes.

### 2.4 Veredicto contra los criterios

| Criterio | Resultado | Veredicto |
|---|---|---|
| **E1 · grupo ≥ 90 %, o ≥ 95 % con cobertura 80 %** | SigLIP2: 98,5 % y 99,6 % · DINOv2: 92,3 % y 97,0 % | **Pasa** (los dos) |
| E1 · galería de 5 a ≤ 5 puntos de la completa | SigLIP2: 98,4 frente a 98,5 (−0,1) · DINOv2: 87,3 frente a 92,3 (−5,0) | **Pasa SigLIP2**; DINOv2 queda justo en el borde |
| **E2 · la fusión corrige ≥ la mitad de los errores en pares, sin aumentar los otros** | SigLIP2: pares 10 → 12 · DINOv2: pares 17 → 19 | **No pasa** |
| Rechazo (informativo) | SigLIP2: AUROC 0,992, 2,3 % de `NH` aceptadas | Muy bueno; falta medirlo dentro del riel |
| Elección de modelo | Mejor grupo con abstención ≤ 20 % | **SigLIP2 base (Apache-2.0)** |

### 2.5 Análisis de los errores (SigLIP2, 16 errores de producto)

Se revisaron uno por uno en una hoja de recortes (`ml/.salidas/experimentos/e1/errores_siglip2.jpg`).

| Tipo | Casos | ¿Cambia el grupo? | Causa |
|---|---|---|---|
| N2 ↔ N2C (jarabe frente a masticables) | 5 | No | Mismo frente; solo cambia la franja de abajo y el texto "100 tabletas masticables" |
| DG → GM (Dolex Gripa pequeña frente a grande) | 2 | No | Mismo empaque, distinto tamaño (DC-7) |
| Variantes de Sensodyne (PC, RP, RA) | 3 | No | Tubos blancos casi iguales; decide la palabra de variante |
| TD_TP → TD_LU (Today) | 1 | No | Una sola foto de cada referencia |
| CE → GX (Centrum Women y Men) | 2 | **Sí** | **Foto movida** (`20261006_082435`) |
| GX → UL, EC → GX | 2 | **Sí** | **Cajas lejanas tras el vidrio**, en la repisa de atrás |
| GX → CE | 1 | **Sí** | **Caja de la fila de atrás**: solo se ve el borde superior |

**Conclusiones:**
1. **Los 5 errores de grupo vienen de recortes de mala calidad** (movidos, lejanos o parciales), y todos tienen margen bajo. El paso de calidad y la abstención los atrapan: con cobertura 80 %, el grupo sube a 99,6 %.
2. **Los errores de producto restantes no cambian el grupo.** Solo importan para las reglas de apilado. Rápida Acción frente a Avanzado x10, el par que más preocupaba por esas reglas, **no tuvo ningún error**.
3. **El texto no hace falta para la identidad cuando el embedding es bueno**, y la política "el texto manda" empeora.
   - Las reglas de texto fallaron en dos lecturas: el OCR lee "GRIPA MAX" como "GRIPAMRX" y no lee "masticables".
   - Una política más prudente, probada de forma **exploratoria** (el texto decide solo si coincide con el grupo del embedding o si el embedding duda), dejó el resultado igual: 95,2 % y 5 errores de grupo.
   - El texto conserva su papel en la **lectura de rieles** y queda como candidato para separar N2/N2C y las variantes de Sensodyne, a probar en E2b.
4. **DINOv2 no sirve como base de identidad** frente a SigLIP2: acepta el 22,5 % de las `NH` y cae mucho con galerías pequeñas.

### 2.6 Decisiones que salen de E1 y E2

| Decisión | Detalle |
|---|---|
| Base de identidad | **SigLIP2 base (`google/siglip2-base-patch16-224`), Apache-2.0**, congelado, con galería y 1-NN |
| Galería | **≥ 5 recortes por apariencia** de producto, de visitas distintas |
| Abstención | Por margen entre el mejor y el segundo producto, más el paso de calidad (nitidez, tamaño de la caja, caja parcial). Se calibra con las fotos de campaña |
| Texto | **No pisa al embedding.** Se queda para los rieles y, a prueba, para variantes dentro de un grupo |
| DINOv3 | Pendiente: aceptar sus términos en Hugging Face y revisar la licencia. Solo vale la pena si supera a SigLIP2 en E1 |

### 2.7 Lo que queda pendiente de esta prueba

- **E2b · texto para variantes dentro del grupo** (N2/N2C, variantes de Sensodyne). Reglas corregidas (lectura "GRIPAMRX" y "100 tabletas" para N2C). Política: el texto solo decide entre productos del mismo grupo. **Se evalúa con las fotos de la campaña**, no con estas, porque las reglas se corrigieron mirando estos errores.
- **Today:** con 1–2 cajas por referencia no hay evaluación. Hace falta una galería de las 6 referencias en sus dos empaques.
- **Repetir E1 con las fotos de la campaña** (droguerías y teléfonos nuevos), que es la prueba que cuenta.

---

## 3. E3 preliminar · cuántas cajas encuentra el detector

**Sin entrenar, con las etiquetas del banco.** No es la prueba E3 completa, que pide anotar todas las cajas de forma exhaustiva.

| Medida | Resultado |
|---|---|
| Cajas Haleon encontradas por el detector (modo combinado) | **332 de 341 = 97,4 %**. Es un **techo**: solo se cuentan las omisiones que se notaron al revisar |
| Omisiones | 9, en 7 fotos: cajas de lado (Voltaren, Corega), una caja partida en dos, cajas tapadas tras el vidrio, el Econo Pack de Sensodyne y una tarjeta Today detrás de otra |
| Cajas que no son producto o están mal hechas (`X`) | **51 de 1.551 (3,3 %)**: avisos de repisa (9), etiquetas y franjas (11), reflejos en el vidrio (6), afiches (2), mitades de caja (4) y una persona reflejada |

**Implicaciones:**
- Filtrar las cajas por la **zona del riel** elimina la mayoría de los `X`, que caen fuera de la zona.
- Las cajas partidas en dos y las de lado son los casos que el ajuste fino del detector (E3 completa) debe corregir.

---

## 4. Siguientes pruebas

| Prueba | Qué falta para correrla |
|---|---|
| E2b · texto para variantes | Fotos de campaña |
| E1 en campaña | Fotos de campaña etiquetadas |
| E3 completa · detector ajustado | ~50 fotos anotadas con todas sus cajas; equipo con GPU |
| E4 · rieles frente a avisos | ~100 fotos con rieles y avisos anotados |
| E5 · dictamen de punta a punta | Fotos del programa con el conteo del auditor |
| E6a · cadena sin zona | **Corrida** (§5): pasa 3 de 4 criterios |
| E6b · cadena con zona del riel | **Corrida** (§6): con zona a mano pasa todo; con zona automática pasa 2 de 4 |
| **E4 · detector de rieles** | Prioridad: anotar los rieles (polígono y tipo) y entrenar en el equipo con GPU |

---

## 5. E6a · Conteo por grupo con la cadena completa (sin zona)

**Pregunta.** Si la cadena trabaja sola, sin etiquetas, ¿cuántas cajas cuenta por grupo en cada foto y cuánto se parece eso al conteo verificado?

La cadena es:
1. el detector;
2. la identidad con SigLIP2;
3. el rechazo de lo que no es Haleon;
4. la duda por margen.

**Qué no mide:**
- la **zona del riel**: cuenta en toda la foto (eso es E6b);
- las **reglas de caras válidas** (apilados, parados).

Por eso el dictamen que sale de aquí es un **indicador aproximado** y no el dictamen real.

### 5.1 Procedimiento (fijado antes de correr)

1. **Cajas de entrada:** solo las que encontró el detector. Las agregadas a mano son omisiones del detector y cuentan en la verdad.
2. **Identidad:** SigLIP2 congelado con 1-NN. La partición es por visita: la galería son las cajas Haleon de las otras visitas.
3. **Umbrales, calibrados sin mirar la visita de prueba** (validación anidada): para la visita de prueba V, con cada otra visita W se puntúan sus cajas contra una galería que excluye V y W.
   - **Rechazo:** el umbral de similitud conserva el 95 % de las cajas Haleon de esas visitas. Por debajo, la caja es "no Haleon" y no cuenta.
   - **Duda:** las cajas cuyo margen (mejor producto menos el segundo) cae en el 20 % más bajo de esas visitas se marcan para el auditor.
4. **Verdad por foto y grupo:** cajas verificadas con producto o grupo Haleon, incluidas las omitidas por el detector.
   - Las cajas `UNK` son **indiferentes**: no cuentan en la verdad ni en la predicción, y se reporta cuántas aceptó la cadena.
   - Today se reporta aparte y no entra en los mínimos.
5. **Dos lecturas:**
   - **automática:** todo lo que la cadena acepta;
   - **con revisión:** las cajas en duda las corrige el auditor; se supone que bien, y se mide su carga.
6. **Indicador del dictamen:** por foto y grupo se compara "cumple / no cumple" con los mínimos de las 4 categorías (resto del país; Sensodyne y Corega según PLANTEAMIENTO §2.8.10). Se excluyen las celdas donde verdad y predicción son 0.

### 5.2 Criterios de aprobación (fijados antes de correr)

| Criterio | Umbral |
|---|---|
| Conteo exacto por foto y grupo (automático) | ≥ 70 % de las celdas |
| Conteo exacto por foto y grupo (con revisión) | ≥ 85 % de las celdas, con carga de revisión ≤ 25 % de las cajas aceptadas como Haleon |
| Error absoluto medio por celda (automático) | ≤ 1 caja |
| Indicador del dictamen (con revisión) | ≥ 90 % de coincidencia (la meta del MVP en MODELO §7.2) |
| Desglose de errores | Informativo: omisiones del detector, identidad equivocada, `NH` o `X` aceptadas como Haleon |

### 5.3 Resultados (corrida del 2026-10-22)

**Comando:** `ml/.venv/bin/python ml/experimentos/e6_conteo.py`. Toma unos 2 minutos, porque reusa los embeddings de E1 y calcula solo 141 nuevos (`X` y `UNK`). Los resultados quedan en `ml/.salidas/experimentos/e6/`.

**Umbrales calibrados en validación anidada:**
- similitud para aceptar como Haleon: 0,79–0,81 según la visita;
- margen para marcar duda: 0,053–0,058.

**Conteo por foto y grupo (98 celdas, sin Today):**

| Lectura | Celdas exactas | Error absoluto medio | Indicador del dictamen | Carga de revisión |
|---|---|---|---|---|
| Automática | **70 / 98 = 71,4 %** | **0,50 cajas** | 93,8 % | — |
| Con revisión de las cajas en duda | 74 / 93 = 79,6 % | 0,24 cajas | **96,0 %** | 94 de 362 cajas aceptadas = **26,0 %** |

**Desglose de las cajas (lectura automática):**

| Qué pasó | Cajas |
|---|---|
| Haleon omitidas por el detector | 9 |
| Haleon rechazadas (similitud bajo el umbral) | 10 |
| Haleon aceptadas con el grupo equivocado | 2 |
| **No Haleon (`NH`) aceptadas como Haleon** | **37** |
| Cajas mal hechas (`X`) aceptadas | 3 |
| Cajas en duda | 94, que atrapan **34** de los 42 errores de identidad o rechazo |
| Errores que pasan sin marca de duda | 8 |

**Today** (aparte): 2 fotos, verdad 3 y 5 caras, la cadena cuenta 2 y 4. Las omisiones son una tarjeta tapada detrás de otra y una referencia rechazada.

### 5.4 Veredicto contra los criterios

| Criterio | Resultado | Veredicto |
|---|---|---|
| Conteo exacto automático ≥ 70 % | 71,4 % | **Pasa** (justo) |
| Error absoluto medio automático ≤ 1 caja | 0,50 | **Pasa** |
| Conteo exacto con revisión ≥ 85 % y carga ≤ 25 % | 79,6 % y 26,0 % | **No pasa** |
| Indicador del dictamen con revisión ≥ 90 % | 96,0 % (93,8 % automático) | **Pasa** |

### 5.5 Análisis (hoja de errores en `ml/.salidas/experimentos/e6/nh_aceptadas.jpg`)

1. **La mayor fuente de error son las cajas de la competencia aceptadas como Haleon (37).**
   - Casi todas son **cajas pequeñas, lejanas o borrosas de otras repisas**: vitaminas, antibióticos, jarabes y cremas Colgate.
   - Se las llevan las clases de "caja blanca" (**Centrum, 21**) y de frasco (**Scott, 6**).
   - **33 de las 40 quedaron en duda**, así que el auditor las vería.
   - Las que pasan sin duda son 7:
     - Dolicox Forte, rojo y verde como Dolex Forte;
     - unas cajas blancas;
     - **dos mitades de cajas Dolex** que el detector partió y que contarían doble.
2. **Casi todas esas cajas están fuera de la zona del riel.** Filtrar por la zona (E6b) es la palanca más grande. Esa es la razón de que el plan cuente solo dentro del tramo del riel.
3. **Lo que la revisión no arregla son las omisiones (9) y los rechazos (10)**: la revisión solo mira cajas aceptadas. Por eso falla el criterio con revisión.
   - Ejemplo: en `20261005_130337`, las 2 antigripales se perdieron porque el detector no las encontró.
   - Hace falta que el auditor vea también los **rechazos cercanos al umbral** y que el detector ajustado (E3) reduzca las omisiones.
4. **La foto movida** (`20261006_082435`) concentra un error de Centrum, 3 contados como 0 o 1. El paso de calidad debe pedir otra toma.
5. **Lo que sí funciona: el indicador del dictamen llega a 96 % con revisión** sin entrenar nada y sin filtrar por zona. La identidad (E1) ya no es el cuello de botella; ahora lo son la zona, el detector y el rechazo de cajas lejanas.

### 5.6 Qué cambia

| Cambio | Por qué |
|---|---|
| **E6b · filtro por zona del riel** antes de contar | Elimina la mayoría de las `NH` aceptadas, que están en otras repisas |
| La revisión del auditor incluye los **rechazos cercanos al umbral**, no solo las cajas aceptadas en duda | 10 cajas Haleon rechazadas no se recuperan hoy |
| El detector debe evitar **partir cajas** (doble conteo) y encontrar **cajas de lado** | Lo atiende E3, con ajuste fino en el equipo con GPU |
| **Tamaño mínimo de caja** para identificar (por debajo, `UNK`) | Las cajas muy pequeñas se confunden con Centrum y Scott |

---

## 6. E6b · Conteo dentro de la zona del riel

**Pregunta.** Si solo se cuenta dentro del tramo del riel, como manda el plan, ¿cuánto se acerca el conteo de la cadena al conteo verificado, y cuántos intrusos detecta?

Dos partes:
- **E6b-1**, con la zona marcada a mano: mide la cadena cuando la zona es correcta;
- **E6b-2**, con la zona encontrada por la cadena: mide la cadena completa.

### 6.1 Zonas de verdad

- **Archivo:** `datos/etiquetas/zonas.json`, generado por `ml/experimentos/zonas.py`.
- **Cantidad:** **27 zonas** en 13 fotos. Las 3 fotos sin riel Haleon no tienen zona.
- **Criterio de marcado:**
  - hacia los lados, hasta donde llega el riel;
  - hacia arriba, hasta la zona de encima o el tope de los productos del frente;
  - lo que se ve al fondo, detrás del entrepaño, queda fuera.

  Today se marca por su exhibición.
- **Cómo se marcaron:** a mano, sobre los mapas, y se verificaron dibujándolas encima.

**Asignación:** una caja pertenece a una zona si su centro cae dentro de ella.

### 6.2 E6b-1 · Procedimiento (fijado antes de correr)

1. Se usa la misma cadena y los mismos umbrales calibrados de E6a: detector, SigLIP2 y validación anidada.
2. **Verdad por foto y grupo:** cajas verificadas Haleon (incluidas las omitidas por el detector) cuyo centro cae en una zona. `UNK` es indiferente.
3. **Predicción:** cajas del detector dentro de la zona, aceptadas como Haleon, con su grupo predicho.
4. **Revisión (nueva respecto de E6a):** el auditor ve las cajas aceptadas en duda **y los rechazos cercanos al umbral**, es decir, los que tienen una similitud a menos de 0,03 del umbral de rechazo.
5. **Intrusos:**
   - **verdad:** cajas `NH` del detector dentro de la zona;
   - **alerta:** cajas del detector dentro de la zona rechazadas como no Haleon.

   Las `X` rechazadas dentro de la zona (avisos, reflejos) cuentan como **falsas alertas**.
6. El indicador del dictamen se calcula como en E6a. Today se reporta aparte.

### 6.3 E6b-1 · Criterios (fijados antes de correr)

| Criterio | Umbral |
|---|---|
| Conteo exacto por foto y grupo dentro de la zona (automático) | ≥ 80 % |
| Conteo exacto con revisión | ≥ 90 %, con carga ≤ 25 % de las cajas de la zona |
| Error absoluto medio (automático) | ≤ 0,5 cajas |
| Indicador del dictamen con revisión | ≥ 95 % |
| Intrusos | Recall ≥ 80 % y precisión ≥ 60 % (MODELO §7.1) |

### 6.4 E6b-2 · Zona automática: método (fijado antes de correr)

1. **Rieles:** las líneas del OCR (prueba en CPU, foto original) que coinciden con una frase de riel Haleon del catálogo. Today cuenta por "Siente la seguridad" o "Nueva imagen".
2. **Fila de riel:** líneas del mismo tipo cuyos centros verticales distan menos de 2 alturas de línea. La fila tiene un borde superior y uno inferior, y un tramo horizontal de texto [xa, xb].
3. **Cajas de base:** cajas del detector cuyo borde inferior cae entre (arriba − 0,5·Hm) y (abajo + 0,2·Hm). Hm es la altura mediana de las cajas de la foto.
4. **Tramo horizontal:**
   - se parte de las cajas de base cuyo centro está dentro de [xa, xb];
   - se extiende a izquierda y derecha con cajas de base que quedan a menos de 0,5·Wm del tramo (Wm, ancho mediano);
   - la zona es la unión de esas cajas con [xa, xb].
5. **Alto:**
   - arriba, hasta el borde inferior de la fila de riel de encima que se cruce con el tramo;
   - si no hay, 2,5 veces la altura mediana de las cajas de base;
   - abajo, el borde inferior de la fila de riel.
6. Se cuenta igual que en E6b-1, pero con las zonas automáticas. La verdad sigue siendo la de las zonas marcadas a mano.

### 6.5 E6b-2 · Criterios (fijados antes de correr)

| Criterio | Umbral |
|---|---|
| Zonas encontradas | ≥ 80 % de las zonas de verdad con una zona automática de IoU ≥ 0,5 |
| Zonas falsas | ≤ 2 en total (sin zona de verdad con IoU ≥ 0,3) |
| Conteo exacto automático | A lo más 10 puntos por debajo de E6b-1 |
| Indicador del dictamen con revisión | ≥ 90 % |

### 6.6 Resultados (corrida del 2026-10-22)

**Comando:** `ml/.venv/bin/python ml/experimentos/e6b_zona.py`. Toma unos 2 minutos. Los resultados quedan en `ml/.salidas/experimentos/e6b/`, con un dibujo de las zonas por foto (`zonas_auto_<foto>.jpg`: magenta = verdad, celeste = automática).

**Dos correcciones de implementación antes de la corrida válida.** Ninguna cambia el protocolo; las dos hacen que el código lo cumpla.
1. En la primera versión, E6b-2 contaba la **verdad dentro de las zonas automáticas**. El protocolo dice que la verdad se cuenta siempre en las zonas marcadas a mano. Se corrigió. Esa primera versión daba cifras más altas, que se descartan.
2. Al extender el tramo hacia los lados, el código **ignoraba las cajas que se superponen con el tramo**. El protocolo dice "a menos de 0,5·Wm", y una caja superpuesta está a distancia cero. Se corrigió.

**E6b-1 · zona marcada a mano:**

| Lectura | Celdas exactas | Error absoluto medio | Indicador del dictamen | Carga de revisión |
|---|---|---|---|---|
| Automática | **69 / 80 = 86,2 %** | **0,19 cajas** | 97,1 % | — |
| Con revisión (dudas + rechazos cercanos) | **72 / 80 = 90,0 %** | 0,13 cajas | **96,7 %** | **20,0 %** de las 350 cajas de la zona |

**Intrusos dentro de la zona:** 56 cajas de la competencia. La cadena levanta 60 alertas, 51 correctas.
- **Recall 91,1 %, precisión 85,0 %.**
- 4 alertas falsas vienen de cajas `X` (avisos y reflejos dentro de la zona).

**E6b-2 · zona automática:**

| Medida | Resultado |
|---|---|
| Zonas de verdad encontradas (IoU ≥ 0,5) | **20 / 27 = 74,1 %** |
| Zonas automáticas falsas | **3**: el cabezote de Advil Max, el aviso "22 vitaminas" en el borde superior de una foto y una de Today |
| Conteo exacto automático | **80,7 %** (−5,5 puntos frente a E6b-1), error medio 0,27 |
| Conteo exacto con revisión | 85,2 %, con carga del 20,0 % |
| Indicador del dictamen con revisión | **96,5 %** |
| Intrusos | Recall 91,1 %, pero **precisión 35,4 %**: las zonas automáticas son más altas o más anchas y meten cajas de la competencia que no están en el tramo |

**IoU por zona:**
- Las zonas de **OTC** salen bien: 0,62–0,97, salvo dos garganta de 0,44 y 0,49.
- Las débiles son **Sensodyne** (0,36, 0,46 y 0,48) y **Today** (0,25 y 0,34).

**Today** (aparte, zona a mano): la cadena cuenta 2 de 3 y 4 de 5. Pierde una tarjeta tapada y una referencia rechazada.

### 6.7 Veredicto contra los criterios

| Prueba | Criterio | Resultado | Veredicto |
|---|---|---|---|
| **E6b-1** | Exacto automático ≥ 80 % | 86,2 % | **Pasa** |
| | Exacto con revisión ≥ 90 % y carga ≤ 25 % | 90,0 % y 20,0 % | **Pasa** (justo) |
| | Error medio ≤ 0,5 | 0,19 | **Pasa** |
| | Dictamen con revisión ≥ 95 % | 96,7 % | **Pasa** |
| | Intrusos: recall ≥ 80 % y precisión ≥ 60 % | 91,1 % y 85,0 % | **Pasa** |
| **E6b-2** | Zonas encontradas ≥ 80 % | 74,1 % | **No pasa** |
| | Zonas falsas ≤ 2 | 3 | **No pasa** |
| | Exacto automático a ≤ 10 puntos de E6b-1 | −5,5 | **Pasa** |
| | Dictamen con revisión ≥ 90 % | 96,5 % | **Pasa** |

### 6.8 Análisis

1. **Con la zona correcta, la cadena sin entrenar ya cumple todos los criterios.** El dictamen coincide en el 96,7 % de los casos, los intrusos se detectan con recall de 91 % y precisión de 85 %, y la revisión toca el 20 % de las cajas. Es la evidencia más fuerte de que el planteamiento funciona.
2. **Lo que falta es encontrar bien la zona** (E6b-2):
   - **Altura:** "2,5 cajas por encima del riel" sirve en OTC, pero en **Sensodyne** (tubos bajos, a veces parados) y en **Today** (tarjetas colgadas) la zona sale de otro alto.
   - **Encabezados:** el **cabezote** de Advil Max y el aviso "22 vitaminas" del borde superior llevan frases del catálogo, pero no son el borde de un entrepaño. El OCR no los distingue: hace falta el **detector de rieles** (E4), que ve la forma de franja en el borde de la repisa.
   - **Intrusos:** con zonas más grandes de lo debido, la precisión cae a 35 %. La alerta de intruso depende mucho de que la zona sea exacta.
3. **Errores de conteo que quedan con la zona correcta:**
   - omisiones del detector: las 2 antigripales de `20261005_130337`, cajas de lado;
   - cajas de la **fila de atrás** que solo se ven en parte: Gripa Max 7 → 5;
   - doble conteo de Centrum por cajas apiladas en una sola caja detectada o por mitades.

   Todos apuntan al **ajuste fino del detector** (E3) y a reglas de geometría (fondo, apilados).

### 6.9 Qué cambia

| Cambio | Detalle |
|---|---|
| **E4 · detector de rieles** pasa a ser la prioridad del entrenamiento | La zona es el punto débil; el OCR sirve para el tipo de riel, no para su forma |
| Alto de la zona **por tipo de sección** | OTC: entrepaño completo. Sensodyne: altura de un tubo parado. Today: la exhibición |
| El catálogo de frases separa **rieles** de **cabezotes y avisos** | El cabezote de Advil Max y "22 vitaminas" no marcan zona por sí solos |
| Revisión del auditor | Dudas **más** rechazos cercanos al umbral, como en E6b-1 (carga del 20 %) |
