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
| Visitas | 11 visitas a droguerías *(decía 12; corregido en §8.3)*, en `datos/etiquetas/visitas.json`. Regla: mismo día y menos de 15 minutos entre fotos consecutivas. **La visita es la unidad de partición**: una droguería nunca queda a la vez en la galería y en la prueba |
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
| Productos Haleon | **341**, de 30 productos más 3 cajas con solo el grupo, en 11 visitas |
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

---

## 7. Qué falta para mejorar el modelo (hoja de ruta tras las pruebas)

**Fecha:** 2026-10-26. Es la síntesis de E1, E2, E3 preliminar, E6a y E6b.

### 7.0 Estado actual de la cadena

```
Foto original (9–12 MP)
 → 1. Zona del riel     OCR de la frase del riel + geometría de las cajas      ← PUNTO DÉBIL (74 % de zonas)
 → 2. Detector de cajas YOLO11s SKU-110K, una clase, modo combinado             97,4 % (techo); parte cajas; omite cajas de lado
 → 3. Identidad         SigLIP2 congelado + galería + 1-NN                      grupo 98,5 %, producto 95,2 %
 → 4. Rechazo y duda    umbrales por validación anidada                         AUROC 0,992; carga de revisión 20 %
 → 5. Conteo por grupo  cajas visibles dentro de la zona                        con zona a mano: dictamen 96,7 %
 ✗ 6. Caras válidas     apilados, parados, cubos, fila de atrás                 NO IMPLEMENTADO NI PROBADO
```

**Resumen:**
- **Con la zona correcta**, la cadena sin entrenar acierta el cumple / no cumple en el **96,7 %**:
  - 86,2 % de celdas foto×grupo exactas, 90,0 % con revisión;
  - intrusos con recall de 91 % y precisión de 85 % *(revisado en §8: con la definición "al frente" y la zona corregida, recall 100 % y precisión 31 %, o 76 % con la regla exploratoria de primera fila)*;
  - unos 25 s por foto en CPU.
- **Lo que limita:**
  - encontrar la zona sola;
  - contar caras válidas en vez de cajas visibles;
  - algunos fallos del detector;
  - la validez de la medición: 16 fotos, un teléfono y un solo etiquetador.

### 7.1 Zona del riel (prioridad 1)

**Evidencia** (E6b-2): 74,1 % de zonas encontradas (IoU ≥ 0,5) y 3 zonas falsas.
- OTC sale bien: IoU de 0,62 a 0,97.
- Falla en **Sensodyne** (0,36, 0,46 y 0,48), **Today** (0,25 y 0,34) y en dos garganta (0,44 y 0,49).
- Las falsas son el **cabezote de Advil Max** ("Potente y efectivo alivio"), el aviso **"22 vitaminas"** en el borde superior de una foto y una zona de Today.
- Con zonas automáticas, la **precisión de los intrusos cae de 85 % a 35 %**.

| # | Mejora | Qué resuelve | Cómo se hace | Necesita | Cómo se mide |
|---|---|---|---|---|---|
| Z1 | **Detector de rieles (E4)** con 3 clases: riel Haleon, riel de la competencia, señalización o cabezote | Distingue la franja del borde de la repisa de los cabezotes y avisos con la misma frase | YOLO pequeño o RF-DETR (Apache) con cajas orientadas, entrenado con unas 100 fotos con rieles anotados (polígono y tipo), incluidos los negativos | Fotos de campaña, anotación de rieles, equipo con GPU | Recall de rieles ≥ 95 %; 0 cabezotes o avisos tomados por riel; zonas encontradas ≥ 90 % |
| Z2 | **El catálogo separa rieles de cabezotes y avisos** | Las 2 zonas falsas de cabezote y aviso | En `ml/prueba_cpu/catalogo.py`: tipo `cabezote` (Advil Max, Centrum) y `aviso` (AdviTabs de mostrador, "22 vitaminas" fuera de la repisa), que no generan zona | Nada | E6b-2 sin zonas falsas de ese tipo |
| Z3 | **Alto de la zona por sección** | Sensodyne y Today | OTC: hasta la fila de riel de encima o el tope de los productos. Sensodyne: altura de un tubo parado (≈ 1,2× el alto mediano de las cajas de base). Today: la base o tira más la tarjeta colgada | Nada (exploratorio con estas fotos) | IoU de Sensodyne y Today ≥ 0,6 |
| Z4 | **Bordes del mueble** para el tramo horizontal | Zonas que se cortan o se pasan de los lados | Líneas verticales del mueble (transformada de Hough o el detector de rieles) en vez de "cajas a menos de 0,5·Wm" | Nada | IoU medio de OTC ≥ 0,8 |
| Z5 | **Rectificación por entrepaño** a partir del riel | Perspectiva fuerte y góndolas en esquina | Homografía con las 4 esquinas de la franja del riel | Z1 | Mejora del conteo en fotos con ángulo |

**Advertencia:** Z2, Z3 y Z4 se pueden probar ya, pero **solo de forma exploratoria**. Se diseñarían mirando estas mismas 16 fotos, así que hay que confirmarlas con las fotos de la campaña.

### 7.2 Caras válidas en vez de cajas visibles (prioridad 2, pieza que falta)

**Evidencia:** las pruebas contaron **cajas visibles**, pero el plan cuenta **caras válidas** (PLANTEAMIENTO §2.8.5). En E6b-1 aparecen errores que vienen de aquí:
- la **fila de atrás**: Gripa Max 7 → 5 en `20261006_144514`;
- cajas **apiladas** dentro de una sola caja detectada (Centrum);
- **mitades** de caja que cuentan doble.

| # | Regla del plan | Qué tiene que ver el modelo | Cómo |
|---|---|---|---|
| C1 | **Apilado válido** siempre para Centrum, Dolex ActivGel, Dolex Avanzado x10, Advil Fem y Advil Gripa Max; para Advil Adultos, Gripa Max y AdviTabs solo con cubo; en pediátricos es una regla de criterio | Si una caja está sobre otra en la misma columna | Geometría sobre la zona rectificada: agrupar cajas en **columnas** (solape horizontal) y **niveles** (orden vertical). El nivel 0 apoya en la repisa |
| C2 | **Parados:** solo Sensodyne y Voltaren | Orientación de la caja | Relación alto/ancho frente a la del producto en la galería; el texto girado |
| C3 | **Cubos y exhibidores** valen como caras | Clases estructurales (CUBO_AT, CUBO_GX, EXH_EC) | Agregarlas a la galería y al detector; el motor ya las conoce |
| C4 | **Fila de atrás o fondo** no cuenta | Si la caja está detrás de otra | Una caja cuyo borde inferior queda por encima de la repisa de la zona y que está tapada o es más pequeña de lo esperado → `fondo`. Hoy se pierde y a veces se confunde |
| C5 | **Cajas partidas en dos** | No contar doble | Unir cajas contiguas del mismo producto cuyo ancho sumado ≈ el ancho típico de ese producto; mejor si lo corrige el detector ajustado (E3) |
| C6 | **Conectar el motor de reglas** | Mínimos, apilados, cubos, orden, novedades, accionables | El motor ya existe en TypeScript (`web/src/domain/reglas.ts`). Decidir entre un puerto a Python para el banco o exportar las columnas observadas al formato del motor (`EntrepanoObservado`) y evaluarlas con `npm run verificar` |

**Prueba propuesta: E7 · caras válidas por grupo.**
- **Anotación adicional** sobre las cajas Haleon del banco (341):
  - `columna`;
  - `nivel`;
  - `fondo` (sí o no);
  - `parado` (sí o no).

  Se hace con una herramienta parecida a `etiquetar.py`, unas 2–3 horas.
- **Comparación:** caras válidas por foto y grupo contra el mínimo de cada categoría.
- **Criterio sugerido:** dictamen ≥ 95 % con la zona a mano.

### 7.3 Detector de cajas (prioridad 3)

**Evidencia** (E3 preliminar y E6):
- 9 omisiones de 341 (techo de 97,4 %), sobre todo **cajas de lado** (Voltaren, Corega Tabs), cajas tras el vidrio y una tarjeta Today detrás de otra;
- **cajas partidas** (Dolex Rápida Acción grande, que contó doble);
- 51 cajas `X` (3,3 %): avisos de repisa, etiquetas de precio y reflejos.

| # | Mejora | Cómo | Necesita | Medida |
|---|---|---|---|---|
| D1 | **Ajuste fino con nuestras cajas** (E3 completa) | ~50 fotos con **todas** las cajas anotadas, preanotadas con el detector actual y corregidas | Fotos de campaña, equipo con GPU | Recall con IoU 0,5 ≥ 92 % por tipo de mueble; cajas partidas = 0 |
| D2 | **Detector con licencia comercial** | RF-DETR N–L (Apache-2.0) o un YOLO entrenado por nosotros. Los pesos actuales son de licencia "other" sobre SKU-110K (académico) y Ultralytics es AGPL-3.0 | D1 | El de mejor recall entre los de licencia permitida |
| D3 | **Mosaicos adaptativos** | Ya existe el modo combinado (completa + cajas pequeñas de mosaicos). Ajustar el tamaño del mosaico al alto típico de las cajas | Nada | Recall en fotos de lejos sin perder primeros planos |
| D4 | **Clase "no producto"** en el entrenamiento | Avisos de repisa, etiquetas de precio, reflejos y afiches como negativos | D1 | `X` aceptadas = 0 |

### 7.4 Identidad del producto (prioridad 4, ya está bien)

**Evidencia** (E1): grupo 98,5 % y producto 95,2 % con SigLIP2. Los 5 errores de grupo vienen de **recortes malos**: foto movida, cajas lejanas, fila de atrás. Los 11 errores dentro del grupo son N2↔N2C (5), DG→GM (2), variantes de Sensodyne (3) y Today TP→LU (1).

| # | Mejora | Cómo | Necesita | Medida |
|---|---|---|---|---|
| I1 | **Galería curada** | ≥ 5 recortes por **apariencia** de producto (sabores, tamaños, idiomas de Sensodyne, empaques de Today), de visitas distintas; más fotos de producto limpias (packshots) | Fotos de campaña; opcional, comprar el portafolio para fotografiarlo | E1 con k = 5 ≥ 98 % del grupo en droguerías nuevas |
| I2 | **Galería de Today** | Las 6 referencias en sus 2 empaques (tarjeta negra "Nueva imagen" y tarjeta blanca o anterior) | Fotos de Today o compra | Referencias bien identificadas ≥ 95 %; completitud de Today |
| I3 | **E2b · texto solo dentro del grupo** | Reglas corregidas ("GRIPAMRX", "100" + Niños → N2C) y la política de que el texto solo decide entre productos del mismo grupo | Fotos de campaña (no estas: las reglas se corrigieron mirándolas) | Errores N2↔N2C y de Sensodyne −50 % sin errores nuevos |
| I4 | **Filtro de calidad** | Varianza del laplaciano por foto (pedir otra toma); tamaño mínimo de caja (por debajo → `UNK`); caja cortada en el borde → `UNK` | Calibrar con las fotos de campaña | 0 errores de grupo por recortes malos |
| I5 | **Probar DINOv3** | Aceptar sus términos en Hugging Face y revisar su licencia (propia de Meta) | Decisión del usuario | Solo si supera a SigLIP2 en E1 |
| I6 | **Cabeza lineal sobre SigLIP2** | Cuando haya ~20 recortes por producto: una capa lineal (ICRA 2026: +11 puntos sobre kNN) | Fotos de campaña, equipo con GPU (o CPU: es pequeña) | E1 de producto ≥ 97 % |
| I7 | **Revisión del auditor por riesgo** | Ordenar las dudas por riesgo de confusión (pares de CATALOGO §6) | Pantalla de revisión en la app | Tiempo de revisión por foto |

### 7.5 Rechazo y alertas (prioridad 5)

**Evidencia:**
- E6a: 37 cajas de la competencia aceptadas como Haleon, casi todas fuera del riel. Las clases de "caja blanca" (Centrum) y frasco (Scott) se llevan cosas lejanas.
- E6b-1: intrusos con recall de 91 % y precisión de 85 %; 4 alertas falsas por avisos dentro de la zona.

| # | Mejora | Cómo |
|---|---|---|
| R1 | Calibrar los umbrales con fotos de campaña | Validación anidada por visita, como ahora, con más visitas |
| R2 | **Negativos curados** para el rechazo | Galería de confusores de CATALOGO §7 (Dolivium, Dexex, Colgate Sensitive, Genfar Kids, Whole Fresh…) para medir y ajustar la distancia de rechazo |
| R3 | La revisión incluye **rechazos cercanos al umbral** | Ya se aplica en E6b (similitud a < 0,03 del umbral); llevarlo a la app |
| R4 | Las alertas de intruso **excluyen** avisos de repisa y etiquetas | Depende de D4 (clase "no producto") |

### 7.6 Validez de la medición (transversal, imprescindible)

Las cifras actuales **probablemente son optimistas**:

| Limitación | Efecto | Qué hacer |
|---|---|---|
| Solo **16 fotos del programa** (11 visitas), de octubre | Poca variedad; varios productos con 1–2 visitas | **Campaña de captura con el protocolo** (MODELO §2.5): ~200 fotos de zona en ≥ 20 droguerías |
| **Un solo teléfono** (Samsung A05) | No se sabe cómo rinde con otras cámaras | Pedir fotos de 2–3 teléfonos distintos en la campaña |
| **Un solo etiquetador** (Claude, en el chat) | No se conoce el acuerdo entre humanos, que es el techo realista | Una segunda persona etiqueta el 10–20 % del banco |
| **Zonas marcadas por la misma persona** | Posible sesgo a favor del método | Segunda marcación de zonas en una parte de las fotos |
| No hay **conteo del auditor real** | Se mide contra nuestras etiquetas, no contra el dictamen | La **liquidación llenada** o un auditor que cuente las fotos de prueba a ciegas |
| No hay **línea base de tiempo** | No se puede decir cuánto tiempo ahorra | Medir cuánto tarda hoy liquidar una droguería |
| Today con 2 fotos | No hay evaluación de Today | Fotos de Today en la campaña |

### 7.7 Orden recomendado

| Paso | Qué | Bloqueo | Dónde |
|---|---|---|---|
| 1 | **Campaña de fotos con el protocolo** (programa y fuera de él, 2–3 teléfonos, Today) | Equipo de campo | Campo |
| 2 | Mientras llega: **E7 caras válidas** (anotación de columnas y fondo, geometría, motor) y exploratorios **Z2–Z4** | Ninguno | Este equipo (CPU) |
| 3 | Anotar la campaña: cajas (con preanotación), rieles (polígono y tipo), producto (con la galería), zonas y caras | Paso 1 | Este equipo |
| 4 | **E4 detector de rieles** y **E3 ajuste del detector de cajas** | Paso 3 | Equipo con GPU |
| 5 | Repetir **E1, E6b y E7 con las fotos de la campaña** (las que cuentan) | Pasos 3–4 | CPU |
| 6 | **E5 · dictamen contra el auditor**, con la liquidación llenada o un conteo a ciegas, más la medición de tiempo | Auditor o Haleon | Ambos |
| 7 | Integración en la app: carga de fotos, revisión por riesgo, liquidación prellenada (fase D1 de datos) | Pasos 5–6 | App |

### 7.8 Lo que depende del usuario o de Haleon

- **D4** (¿el exhibidor de Espalda y Cuello cuenta como cara?), **D6** (¿AdviTabs apilado sin cubo cuenta?) y **D7** (Sensodyne en Bronce): cambian el conteo de caras válidas (E7).
- **El exhibidor Haleon de piso**: ¿sus rieles son entrepaños asignados? Una foto del banco (`20261006_144514`) es de ese tipo.
- **La fórmula del puntaje** y si el orden puntúa.
- **La liquidación de agosto llenada**, para medir contra el auditor.
- **La licencia de DINOv3**, si se quiere probar.
- **Cuándo empieza la campaña de fotos**, y con qué teléfonos.

---

## 8. Revisión independiente de las pruebas (2026-10-26)

**Qué es.** Una segunda revisión de E1, E6a y E6b, hecha en otra sesión, para comprobar que las cifras significan lo que dicen. Se reprodujeron los resultados con las salidas versionadas y se buscaron debilidades de medición. Lo encontrado no mueve los criterios de las pruebas anteriores; donde corrige la verdad (zonas, intrusos) se vuelve a correr y se reportan las dos cifras.

### 8.1 Reproducción

Con los embeddings versionados, la cadena de E6a da **las mismas 1.542 decisiones** que las guardadas (0 diferencias). E1 (grupo 98,5 %, producto 95,2 %), E6a y E6b-1 dan exactamente las cifras publicadas.

### 8.2 El indicador del dictamen no está inflado

La duda era si el "no cumple" coincidía por obviedad, porque cada celda se compara contra los mínimos de las 4 categorías y muchas tienen pocas caras. No es así:

| Lectura | Coincidencia | Línea base "nada cumple" (sin mirar la foto) | Solo comparaciones a ±1 del mínimo |
|---|---|---|---|
| E6a automático | 93,8 % | 45,4 % | 91,1 % (190 comparaciones) |
| E6a con revisión | 96,0 % | 42,6 % | 92,6 % |
| E6b-1 automático | 97,1 % | 40,5 % | 94,7 % (169 comparaciones) |
| E6b-1 con revisión | 96,7 % | 40,5 % | 94,1 % |

- En la verdad, el 55–59 % de las comparaciones son "cumple": las dos clases están parejas.
- Por categoría, E6b-1 con revisión da entre 94,9 % (Plata) y 98,7 % (Diamante).

### 8.3 Incertidumbre

Las comparaciones no son independientes: salen de **11 visitas**. Remuestreando por visita (5.000 réplicas), E6b-1 con revisión da:
- dictamen **96,7 %, IC 95 % [94,0 %, 99,0 %]**;
- celdas exactas **90,0 %, IC 95 % [82,8 %, 95,8 %]**.

El límite inferior del dictamen supera la meta del MVP (90 %) pero queda bajo el criterio de E6b-1 (95 %): ese "pasa" es justo.

**Corrección:** el banco tiene **11 visitas** del programa, no 12 (§1.1 y bitácora v9.2). `visitas.json` agrupa las 36 fotos en 25 visitas; las 16 del programa caen en 11.

### 8.4 Etiquetas: un solo etiquetador, anclado a la propuesta del texto

- **Anclaje.** De las 291 cajas que traían propuesta del texto, **262 (90 %) se aceptaron tal cual** y 29 se corrigieron (casi todas de grupo a producto). Por eso el "solo texto acierta 97,6 %" de E2 (§2.3) está medido en parte contra sí mismo y es **optimista**. No cambia la conclusión de E1, que se mide con SigLIP2.
- **Muestra revisada a ojo:** 24 cajas Haleon al azar, todas bien; las 48 `NH` con mayor similitud a la galería Haleon sí son de la competencia (Dolicox Forte, Colgate Sensitive, frascos y cajas de otras marcas). Unas 8 son cajas lejanas y borrosas que podrían haber sido `UNK`.
- **Sin señales de fuga entre visitas:** ninguna caja `NH` tiene un vecino casi idéntico (similitud > 0,97) en otra visita.
- **Sigue faltando una persona.** Las etiquetas, las zonas y esta revisión son de Claude. La validación humana (§7.6) no se puede reemplazar.

### 8.5 Intrusos: la zona de una foto y la definición

**Problema.** De los 56 intrusos de E6b-1, **36 eran de una sola foto** (`20261008_144049`) y casi ninguno era un intruso en el sentido del plan:
- 2 cajas de pañales de la repisa de arriba (su nota dice "fuera de zona"), porque la zona empezaba en el borde de la foto;
- ~30 cajas del **fondo**, de 22 a 186 px de alto contra ~311 px de una caja Haleon, que asoman entre la primera fila y la repisa de encima;
- 4 cajas Genfar de la repisa de abajo, porque el riel de "22 vitaminas" está inclinado y la zona rectangular bajaba de más.

Sin esa foto, la cifra publicada (recall 91 %, precisión 85 %) quedaba en **recall 100 % y precisión 69 %** (20 intrusos, 29 alertas).

**Correcciones (2026-10-26):**
1. **Zona de `20261008_144049`** (`ml/experimentos/zonas.py`): fiebre y dolor desde y 40 (no 0); Dolex hasta y 722 (el borde del riel, no 745); multivitamínico hasta y 1700 (no 1780). Salen 10 cajas `NH` y no entra ninguna. Las otras 12 fotos con zona se revisaron dibujadas y no tienen errores de ese tipo.
2. **Intruso = caja de la competencia dentro del tramo del riel y al frente.** Una caja del fondo (detrás de la primera fila) no es una cara y no puede ser intruso. Se marcó la posición de las 45 `NH` que quedan en zona, mirando cada una con contexto (`etiquetar.py`, marca `fondo` / `frente`): **16 al frente y 29 al fondo**.
   - Al frente: aerosoles Noraver, Bucogingival y Benidetil frente al riel de Gripa Max; Mareol, Oscillococcinum, Robaxin y otra caja junto a Caltrate; Clarityne y Canesten; un Dexex dentro de Today.
   - La caja 44 de `20261005_121353` era la franja superior de la caja 45 detectada dos veces: pasa de `NH` a `X`.
3. **Regla exploratoria de "al frente" para las alertas** (`e6b_zona.py`, `al_frente`): una caja rechazada alerta solo si su base queda a menos de 0,35 veces el alto típico por encima de la base de la repisa, estimada con las cajas Haleon aceptadas en la zona. Se diseñó mirando estas fotos: **solo es exploratoria** y se confirma con las fotos de la campaña. La misma regla sirve para la fila de atrás de E7 (C4).

**Criterios (fijados antes de correr):** los de §6.3 y §6.5 sin cambios, con la zona corregida. Para los intrusos al frente, los de MODELO §7.1: **recall ≥ 80 % y precisión ≥ 60 %**, para la cadena sin filtro y con la regla de "al frente".

### 8.6 Resultados con la zona corregida y la nueva definición (corrida del 2026-10-26)

**Comando:** `ml/.venv/bin/python ml/experimentos/e6b_zona.py`. Las cifras anteriores de §6.6 quedan como registro.

**Conteo de Haleon (E6b-1, zona a mano):** no cambia. Las 10 cajas que salieron de la zona eran `NH`.

| Lectura | Celdas exactas | Error medio | Dictamen | Carga de revisión |
|---|---|---|---|---|
| Automática | 69 / 80 = 86,2 % | 0,18 | 97,1 % | — |
| Con revisión | 72 / 80 = 90,0 % | 0,13 | 96,7 % | 20,3 % de 340 cajas |

**Intrusos (16 al frente dentro de las zonas a mano):**

| Alertas | Recall | Precisión | Alertas | Criterio (≥ 80 % y ≥ 60 %) |
|---|---|---|---|---|
| Definición anterior, zona corregida (todas las `NH` en zona) | 91,1 % | 80,4 % | 51 | — (solo comparación) |
| **Todas las cajas rechazadas en la zona** | **100 %** | **31,4 %** | 51 | **No pasa** |
| **Solo las que la regla considera al frente** (exploratoria) | **100 %** | **76,2 %** | 21 | **Pasa** |

Con la zona automática (E6b-2), la regla sube la precisión de 11,1 % a 33,3 % (recall 100 %). Las zonas encontradas no cambian: 20 de 27, 3 falsas.

**Las 5 alertas falsas que quedan con la regla:**
- 2 productos Haleon rechazados por la identidad: un Advil Children (similitud 0,75 frente a un umbral de 0,81) y un Today Triple Pleasure, justo en el umbral (entra a la revisión por cercanía);
- 1 aviso (`X`);
- 2 cajitas del fondo de ~40 px, contra ~311 px de una caja Haleon. Las elimina el **tamaño mínimo de caja** de I4.

### 8.7 Qué cambia

1. **La cadena encuentra los 16 intrusos reales** sin entrenar nada. El problema de las alertas no es la identidad, es **separar la primera fila del fondo**: sin eso, 2 de cada 3 alertas son falsas aun con la zona correcta.
2. **La regla de "al frente" pasa a ser parte de E7** (C4, fila de atrás), junto con el tamaño mínimo de caja (I4). Se confirma con las fotos de la campaña, con criterios fijados antes.
3. **La precisión en campo será menor que aquí.** En el banco, el 5 % de las cajas de zona son intrusos al frente (16 de 340); en un entrepaño del programa que cumple, cualquier alerta es falsa. Al ser un apoyo, una alerta falsa le cuesta un vistazo al auditor; aun así conviene medirla como **alertas falsas por foto** (aquí: 5 en 13 fotos con zona).
4. **La zona automática (E6b-2) sigue siendo el punto débil**, y además mete fondo y repisas vecinas: con ella la precisión de los intrusos cae a 33 %.

### 8.8 Propuestas para la hoja de ruta (§7)

Se mantienen las prioridades de §7. Esta revisión propone tres ajustes de orden:

| # | Ajuste | Por qué |
|---|---|---|
| 1 | **Validación humana ya, no en el paso 6.** Una persona revisa los conteos por grupo de las 16 fotos (80 celdas, ~1 hora) y se mide cuánto tarda hoy liquidar una droguería | Hoy toda la verdad es de un solo etiquetador (Claude), que además diseñó el método. Es lo único que convierte estas cifras en evidencia |
| 2 | **Zona confirmada por el auditor como primera versión**, antes de entrenar el detector de rieles (E4) | Con la zona correcta, la cadena sin entrenar ya pasa (E6b-1). Las zonas automáticas de OTC salen bien (IoU 0,62–0,97); confirmarlas o ajustarlas toma segundos por foto con ~36 fotos al mes. E4 queda para cuando el volumen lo pida |
| 3 | **Anotar la campaña con una herramienta de anotación**, no revisando recortes en el chat | ~200 fotos son ~20.000 cajas: el flujo de `etiquetar.py` no escala y mantiene un solo etiquetador. Hay una herramienta con Label Studio, preanotación, polígonos de riel y zona, y exportación, en la rama `respaldo/anotacion-label-studio` |

### 8.9 Otros hallazgos

- **Correo personal en el repositorio:** `supabase/.temp/linked-project.json` guarda el nombre por defecto del proyecto de Supabase, que es un correo. Choca con la regla de no escribir correos en el repositorio. Se resuelve renombrando el proyecto (ya pendiente) o dejando ese archivo fuera de git; cualquiera de las dos lo decide el usuario.
- **CLAUDE.md** decía "no se ha escrito código de ML": ya hay banco de pruebas y cadena; lo correcto es "no se ha entrenado nada".

### 8.10 Cómo se vería funcionando: ficha por foto y duda por grupo (exploratorio)

**Ficha por foto** (`ml/experimentos/ficha.py`, salidas en `ml/.salidas/experimentos/fichas/`). Es la cadena sin entrenar como la vería el auditor:
- **zona confirmada:** la marcada a mano, que equivale a la zona propuesta por el sistema y confirmada por el auditor (propuesta 2 de §8.8);
- **identidad honesta:** SigLIP2 con la galería de las *otras* visitas y umbrales en validación anidada, como en E6a;
- **cajas en colores:** Haleon aceptada (con su grupo), por revisar (duda o rechazo cercano al umbral), intruso (rechazada y al frente) y fondo u otra repisa (no cuenta);
- **tabla por grupo:** conteo de la cadena, cajas por revisar, verdad del banco y si cumple el mínimo de Diamante, Oro, Plata y Bronce.

Cuenta **cajas visibles**, no caras válidas (E7). Sirve también para la **validación humana** (§8.8, propuesta 1): quien la revise mira la foto y comprueba la columna "verdad". El índice con todas las tablas está en `fichas/resumen.md`.

**Duda por grupo.** En la ficha se vio que la mayoría de las dudas eran entre productos **del mismo grupo** (Niños 2+ jarabe o masticables, Dolex Bebés): una duda que no cambia el conteo. Se probó medir el margen contra el mejor producto de **otro grupo** (`e6_conteo.py`, `por_grupo=True`), calibrado igual, en validación anidada:

| Política de duda (E6b-1, zona a mano) | Exactas con revisión | Dictamen con revisión | Carga de revisión |
|---|---|---|---|
| Margen de producto, 20 % en duda (la de E6a y E6b) | 90,0 % | 96,7 % | 20,3 % |
| Margen de grupo, 20 % | 90,0 % | 97,1 % | 20,6 % |
| Margen de grupo, 15 % | 91,2 % | 97,1 % | 15,6 % |
| **Margen de grupo, 10 %** | **91,2 %** | **97,1 %** | **11,2 %** |
| Margen de grupo, 5 % | 90,0 % | 96,7 % | 6,5 % |

- **La carga de revisión baja a la mitad sin perder acierto.** La ficha usa margen de grupo con 10 % en duda: 39 de 342 cajas por revisar (11 %).
- **Es exploratorio:** la política se eligió mirando estas fotos. Se adopta solo si en las fotos de la campaña, con criterios fijados antes, la exactitud con revisión no baja y la carga queda en la mitad o menos.
- **La duda de producto sigue importando** para las reglas de apilado (Rápida Acción frente a Avanzado; Fem frente a Ultra y Max sin cubo). Se marca solo en las cajas **apiladas** de esos grupos, cuando exista E7.
- E6a y E6b no cambian: la política por defecto de `e6_conteo.py` sigue siendo la de producto (verificado: resultados idénticos).

**Totales de las 13 fichas:** 69 de 82 grupos con el conteo exacto (cajas visibles); 39 cajas por revisar de 342 (11 %); 19 alertas de intruso para 16 intrusos al frente.

---

## 9. E7 · Caras válidas por grupo

**Pregunta.** Si se aplican las reglas del plan (apilados, parados, fondo) con la estructura que la cadena deduce por geometría, ¿cuánto se acerca el conteo de **caras válidas** por grupo, y el dictamen, al de la verdad? ¿Cuánto se equivocaba contar cajas visibles?

### 9.1 Procedimiento (fijado antes de correr, 2026-10-26)

1. **Datos:** las 25 zonas de OTC y Cuidado Oral de `datos/etiquetas/zonas.json` (corregidas en §8.5). Today queda fuera: se evalúa por completitud, no por mínimos.
2. **Verdad de estructura.** Cada caja Haleon dentro de una zona (287, incluidas las omitidas por el detector) lleva, marcado mirando la foto con `etiquetar.py`:
   - **nivel:** 0 si apoya en la repisa, 1 o más si está apilada sobre otra;
   - **parado:** sí si el producto, que normalmente va acostado o de frente, está de pie;
   - **fondo:** sí si está detrás de la primera fila.

   Lo no marcado es nivel 0, no parado y no fondo. La verdad se marca **antes** de correr la geometría de la cadena.
3. **Reglas de caras válidas:**
   - **OTC:** la función `evaluarCaja` del motor de la app (`web/src/domain/reglas.ts`), sin copiarla, llamada por `web/scripts/evaluar-cajas.ts`. Ficha: categoría (cada una de las 4), resto del país, sin cubo y góndola. En el banco no hay cubos.
   - **Cuidado Oral** (no está en el motor): cada tubo o caja visible de Sensodyne o Corega es una cara, a ras o apilada (PLANTEAMIENTO §2.8.10). Sensodyne puede ir parado. Corega parada se cuenta y se marca (pregunta abierta, CATALOGO §9). El fondo no cuenta.
   - Una etiqueta de grupo (`G:x`) cuenta con la regla del producto más restrictivo de su grupo.
4. **Cadena.** Las cajas del detector dentro de la zona, con la identidad y los umbrales de E6a (validación anidada, política por defecto). La estructura sale por geometría, con umbrales fijados aquí:
   - **Referencia de la zona:** cajas aceptadas como Haleon; H = alto mediano; base = percentil 75 de sus bordes inferiores.
   - **Nivel 0:** borde inferior a menos de 0,35·H por encima de la base (la regla `al_frente` de §8.5).
   - **Apilada:** una caja que no es de nivel 0 está apilada si tiene debajo, en la misma columna (solape horizontal ≥ 50 % del ancho menor), una caja de nivel conocido cuyo borde superior queda a menos de 0,25·H de su borde inferior, **y** su alto es al menos 0,7 veces el alto típico de su producto (mediana de las cajas de nivel 0 de ese producto en la zona; si no hay, H). Su nivel es el de la de abajo más uno. Se resuelve de abajo hacia arriba.
   - **Fondo:** todo lo que no es nivel 0 ni apilada.
   - **Parado:** la relación alto/ancho de la caja es al menos 1,6 veces la mediana de ese producto en la galería (otras visitas).
5. **Revisión:** como en E6b-1, el auditor corrige la identidad de las cajas en duda y de los rechazos cercanos al umbral. La estructura no se revisa: se mide tal como la deduce la geometría.
6. **Medidas:**
   - **celdas** (foto × grupo × categoría): caras válidas exactas y error medio;
   - **dictamen:** cumple o no cumple contra el mínimo de cada categoría, excluyendo las celdas en 0 en verdad y cadena;
   - **estructura por caja** (cajas Haleon del detector en zona): exactitud de la clase nivel 0 / apilada / fondo, y de parado;
   - **línea base:** el dictamen con **cajas visibles** de la cadena (sin E7) frente a la verdad de caras válidas.

### 9.2 Criterios (fijados antes de correr)

| Criterio | Umbral |
|---|---|
| Dictamen de caras válidas, con revisión | ≥ 95 % (sugerido en §7.2) |
| Celdas exactas, automático | ≥ 80 % |
| Estructura: clase nivel 0 / apilada / fondo por caja | ≥ 90 % |
| Cuánto se equivocaba contar cajas visibles | Informativo |

**Límite:** la verdad de estructura y la geometría las hace el mismo etiquetador (Claude). Por eso la verdad se marca antes de correr la geometría, y los umbrales quedan fijados arriba.

### 9.3 Resultados (corrida del 2026-10-26)

**Comando:** `ml/.venv/bin/python ml/experimentos/e7_caras.py` (unos 3 minutos; llama al motor con `npx tsx`, así que necesita `npm install` en `web/`). Resultados en `ml/.salidas/experimentos/e7/resultados.json`.

**Verdad de estructura** (287 cajas Haleon de OTC y Cuidado Oral en 25 zonas de 11 fotos): 42 apiladas (40 de nivel 1 y 2 de nivel 2), 33 paradas y 6 Haleon del fondo.

**Lo que cambian las reglas en la propia verdad** (cajas visibles frente a caras válidas, ambas de la verdad): el 24 % de las celdas cambia de conteo y el 5 % de las comparaciones del dictamen cambia. Con la ficha Oro no cuentan 26 cajas:
- 10 por apilado sin cubo (Advil Ultra y Max);
- 9 por apilado no válido (Rápida Acción, Forte, pediátricos fuera de Diamante);
- 6 del fondo;
- 1 parada sin permiso (AdviTabs de canto).

**Cadena (312 celdas foto × grupo × categoría, 306 comparaciones del dictamen):**

| Lectura | Celdas exactas | Error medio | Dictamen |
|---|---|---|---|
| Caras válidas, automático | **83,3 %** | 0,32 | **93,1 %** |
| Caras válidas, con revisión de identidad | 83,3 % | 0,35 | **92,5 %** |
| Línea base: cajas visibles (sin E7), automático | 66,7 % | 0,44 | 91,8 % |
| Línea base: cajas visibles, con revisión | 70,5 % | 0,39 | 91,5 % |

**Estructura por caja** (278 cajas Haleon del detector en zona): clase exacta **92,1 %**; "parado" exacto 89,2 %.

| Verdad → cadena | Cajas |
|---|---|
| nivel 0 → nivel 0 | 216 |
| apilada → apilada | 34 |
| fondo → fondo | 6 |
| **nivel 0 → fondo** | **14** |
| apilada → fondo | 5 |
| apilada → nivel 0 | 3 |

**Veredicto:**

| Criterio | Resultado | Veredicto |
|---|---|---|
| Dictamen de caras válidas con revisión ≥ 95 % | 92,5 % | **No pasa** |
| Celdas exactas automático ≥ 80 % | 83,3 % | **Pasa** |
| Estructura (nivel 0 / apilada / fondo) ≥ 90 % | 92,1 % | **Pasa** |

### 9.4 Análisis

1. **E7 hace falta.** Contar cajas visibles deja exactas solo el 67 % de las celdas de caras válidas; con la estructura y el motor sube a 83 %.
2. **El error dominante es geométrico, no de identidad: la base de la repisa inclinada.** 13 de los 14 casos "nivel 0 → fondo" son de `20261008_144049`, tomada en ángulo: la repisa queda en diagonal y la regla supone una base horizontal, así que las cajas del extremo alto quedan "lejos de la base".
3. **Base inclinada (exploratorio, elegido después de ver estos errores):** la base se ajusta como una recta por los bordes inferiores de la primera fila (se descartan los puntos muy por encima, tres veces).

   | Variante | Celdas exactas | Dictamen con revisión | Estructura |
   |---|---|---|---|
   | Base horizontal (registrada) | 83,3 % | 92,5 % | 92,1 % |
   | **Base inclinada** | **88,5 %** | **95,1 %** | **97,5 %** |
   | Base horizontal, parado ≥ 2,0 | 82,0 % | 91,8 % | 92,1 % |

   Con la base inclinada se cumplirían los tres criterios. Como se eligió mirando estas fotos, **se confirma con las de la campaña**. Es una forma barata de la rectificación por entrepaño (Z5). La misma base debería usarla la regla de intrusos `al_frente` (§8.5).
4. **"Parado":** casi todos los fallos son Sensodyne, Corega y Voltaren parados que la regla no ve, y ahí no cambian el conteo (pueden ir parados; Corega parada se cuenta y se marca). Lo que sí resta son **2 Centrum tomados por parados** que entonces no cuentan. Subir el umbral a 2,0 no ayuda. Hace falta otra señal (el texto girado, o la orientación esperada por producto en la galería), o marcarlos para el auditor en vez de descontarlos.
5. **La revisión de identidad no mejora el dictamen de caras válidas** (93,1 % → 92,5 %): los errores que quedan son de estructura. La revisión del auditor debe incluir la **estructura** donde decide: apiladas de grupos con reglas mezcladas (Dolex Verdes, Advil Adultos sin cubo), pediátricos apilados (regla de criterio) y paradas.
6. **El motor de la app ya sirve como fuente única de las reglas de OTC** (`web/scripts/evaluar-cajas.ts`). Le faltan Cuidado Oral y Today, que en E7 se aplican desde el banco.

### 9.5 Qué cambia

| Cambio | Detalle |
|---|---|
| **Base de la repisa inclinada** para la estructura y para la regla de intrusos | Exploratorio; se confirma con la campaña (criterios de §9.2) |
| **Revisión del auditor por estructura** donde las reglas deciden | Apiladas de Dolex Verdes y Advil Adultos sin cubo, pediátricos apilados, paradas: se marcan en vez de decidirse en silencio |
| "Parado" no descuenta por sí solo | Si la geometría dice parado en un producto que no puede ir parado, se marca para el auditor |
| **Cuidado Oral y Today en el motor de la app** | Hoy E7 los aplica desde el banco; el motor debe ser la única fuente de reglas |
| **Respuestas de Haleon** que mueven el conteo | D6 (AdviTabs apilado sin cubo), la Corega parada y si Diamante permite pediátricos apilados: E7 muestra que el apilado decide el 7 % de las cajas |

---

## 10. E8 · Prueba de humo: Claude Code en consola como revisor de dudas (2026-10-27)

**Pregunta.** ¿La opción de MODELO §13.1 funciona de punta a punta en este equipo?
- `claude -p` con la suscripción, lanzado por un script;
- lee los recortes;
- devuelve el JSON del esquema;
- deja el registro.

**No es E8:** no mide si Claude reduce el error. Eso exige validación humana (MODELO §13.1).

### 10.1 Procedimiento (fijado antes de correr)

1. **Una foto:** `20261008_144049` (góndola completa, 5 zonas, la de más cajas en duda).
2. **Cajas a revisar:** las del detector dentro de la zona marcada a mano que la cadena de E6a (política por defecto) deja **en duda** o **rechaza cerca del umbral** (similitud a menos de 0,03).
3. **Recortes:** por cada caja, un recorte con contexto (la caja más el 60 % de su tamaño a cada lado) y la caja marcada en rojo, reducido a 1.000 px de lado mayor como máximo.
4. **Llamada:** una sola, con las opciones de MODELO §13.1. Entorno limpio, carpeta fuera del repositorio, solo Read, esquema JSON, Opus con esfuerzo alto, sin guardar sesión. Límite de 15 minutos.
5. **Registro:**
   - la respuesta completa en `ml/.salidas/experimentos/e8_humo/<foto>/respuesta.json`;
   - los recortes enviados y las instrucciones, junto a la respuesta.

### 10.2 Criterios (funcionales, fijados antes de correr)

| Criterio | Umbral |
|---|---|
| La llamada termina sin error, con la suscripción y sin clave de API | Sí |
| Devuelve JSON válido por el esquema, **una revisión por recorte** | Sí |
| Lee los recortes de verdad: el texto leído coincide con lo que se ve | Sí, en una revisión a ojo de todos |
| Queda el registro: modelo, uso y duración | Sí |
| Tiempo por foto | ≤ 5 minutos |

**Informativo, no es criterio:** acuerdo con las etiquetas del banco en producto o grupo, frente o fondo, apilada y parada. Es circular (las dos son de Claude), sirve solo para ver si la salida tiene sentido.

### 10.3 Resultados (corrida del 2026-10-27)

**Comando:** `ml/.venv/bin/python ml/experimentos/revision_claude.py 20261008_144049`. Todo queda en `ml/.salidas/experimentos/e8_humo/20261008_144049/`: recortes enviados, instrucciones, esquema, índice, respuesta completa y comparación.

**Qué se envió:** 23 recortes. 15 son cajas en duda y 8 son rechazos cercanos al umbral. Según el banco: 11 Haleon (7 N2, 2 N7, 1 N2C, 1 DG) y 12 `NH`, todas del fondo.

**Criterios funcionales:**

| Criterio | Resultado | Veredicto |
|---|---|---|
| Termina sin error, con la suscripción y sin clave de API | Código de salida 0, `is_error: false`. Entorno limpio, sin `ANTHROPIC_API_KEY` | **Pasa** |
| JSON válido, una revisión por recorte | 23 de 23, en orden | **Pasa** |
| Lee los recortes de verdad | Textos coherentes con cada recorte. Revisados a ojo: r01–r10 (Dolex Niños con su edad y precio), r08 ("100 tabletas masticables"), r12, r18, r19, r22 y r23 | **Pasa** |
| Registro: modelo, uso y duración | `claude-opus-5-5`; 25 turnos (una lectura por recorte); 31.873 tokens escritos en caché, 99.705 leídos de caché y 6.279 de salida; costo equivalente en API de **US$ 0,40** (con la suscripción no se cobra aparte) | **Pasa** |
| Tiempo por foto ≤ 5 min | **53 s** | **Pasa** |

**Informativo, comparado con las etiquetas del banco.** Es circular: las dos son de Claude.

| Caso | Cadena | Claude |
|---|---|---|
| 11 cajas Haleon en duda | 9 bien y 2 errores dentro del grupo (N2C→N2, DG→GM) | **11 de 11** iguales al banco, incluidos N2C ("100 tabletas masticables") y DG |
| 4 cajas `NH` que la cadena **aceptó** como Haleon (GX, GX, CE, SC) | Contadas como Haleon | **Las 4 rechazadas**: 2 como `UNK` (cajas grises borrosas) y 2 como `NH` ("frasco genérico, no es Scott") |
| 8 rechazos cercanos (`NH` del fondo) | Rechazados | 7 `UNK` y 1 `NH`: **ninguna tomada por Haleon** |
| Frente o fondo | — | **Débil:** de las 12 cajas del fondo, 9 quedan como "no claro" y 3 como "frente"; ninguna como "fondo" |
| Apilada y parada | — | 23 de 23 iguales (no había apiladas ni paradas entre estos recortes) |

**Efecto en el conteo de esta foto.** En la ficha, las 3 diferencias con la verdad (Gripa Max 6 frente a 4, Scott 7 frente a 6, Centrum 8 frente a 7) son justo cajas que Claude rechazó. Con su revisión, los 12 grupos de la foto quedarían exactos, contra 9 de 12 sin ella. Es **una sola foto** y la comparación es circular.

### 10.4 Análisis

1. **La opción funciona de punta a punta.** Claude Code en consola, lanzado desde un script con la suscripción del equipo:
   - lee los recortes;
   - respeta el esquema;
   - deja el registro;
   - tarda menos de un minuto por foto.

   La infraestructura de E8 está lista.
2. **Uso del plan:** unos US$ 0,40 equivalentes por foto. Con ~36 fotos al mes, unos **US$ 15 equivalentes al mes**, en ~36 llamadas de menos de un minuto. Cada recorte se lee en un turno aparte, y la caché absorbe la mayor parte del contexto.
3. **Donde aporta:**
   - **Variantes finas dentro del grupo:** lee "100 tabletas masticables" y el tamaño de Dolex Gripa.
   - **Rechazar cajas lejanas o genéricas que la cadena tomó por Haleon.**

   En los dos casos, cuando no puede leer responde "no identificable" en lugar de adivinar. Eso es lo deseable: no introdujo ningún Haleon falso.
4. **Donde no aporta todavía: frente o fondo.** Con un recorte de 60 % de margen no ve la profundidad, y nunca respondió "fondo". Para esa pregunta hace falta otro contexto (la repisa completa) o dejarla a la geometría y la regla "al frente" (§8.5).
5. **Lo que no prueba:** que reduzca el error de verdad. Es una foto, y el banco es de Claude. Eso lo mide E8 con validación humana (MODELO §13.1).

### 10.5 Qué cambia para E8

| Cambio | Detalle |
|---|---|
| Frente o fondo **no se le pregunta con el recorte**; o se le da la repisa completa con la caja marcada | El recorte no muestra la profundidad |
| `UNK` de Claude en una caja que la cadena aceptó → se marca para el auditor y no se cuenta | Así se comportó en las 4 aceptadas por error |
| Criterios de E8 (a fijar con la validación humana) | Errores corregidos ≥ 50 % de los de la cadena en las cajas revisadas; errores nuevos ≤ 1 por cada 50 cajas revisadas; dictamen de caras válidas con revisión ≥ 95 % |

---

## 11. Campaña: lote 01 (2026-11-12)

**Origen:** exportación del grupo de WhatsApp del equipo de campo, entre el 2 de octubre y el 11 de noviembre de 2026, descomprimida en `datos/campana/lote-01/`. Herramientas en [ml/revision/](../ml/revision/).

### 11.1 Inventario (`inventario.json`)

| Medida | Resultado |
|---|---|
| Fotos | 103: **91 nuevas** y 12 que ya estaban en el banco |
| Capturadores | 5 (código anónimo); uno aporta 52 de las 91 |
| Visitas | 64 (mismo capturador, mismo día, < 15 minutos entre fotos) |
| Formato y resolución | 70 JPEG y 21 HEIC; 9,4 y 12,5 MP casi todas; **teléfonos nuevos** de 37,5 y 49,9 MP |
| Comprimidas | **6** enviadas como foto (0,8–1,9 MP, sin EXIF), 4 de ellas de una app con sello que imprime nombre, dirección y GPS |
| EXIF y GPS | 85 con fecha de toma; **ninguna con GPS** en el EXIF |
| Marca de agua | Frecuente ("Samsung Galaxy A05" y la fecha); en 3 aparece el nombre de una persona |
| Fuera del período | 1 foto de julio de 2026 |
| Faltantes | Unas 35 fotos del 13 al 17 de octubre aparecen en el chat como "document omitted": no venían en la exportación |

### 11.2 Zona Haleon por foto (`clasificacion.json`)

La máquina propuso con el OCR de las frases de riel (`rieles_lote.py`, `clasificar.py`); Claude revisó cada propuesta en el chat (fuente `claude`).

| | Fotos |
|---|---|
| Con zona Haleon | **33**: 21 de OTC, 7 de Cuidado Oral (riel Sensodyne), 6 de Today (una dudosa); una tiene OTC y Cuidado Oral |
| Sin zona Haleon | 58: vistas generales, vitrinas, estanterías sin riel, productos Haleon sueltos |
| Propuestas del OCR correctas | **33 de 37** |
| Falsas del OCR | **4 avisos de mostrador de AdviTabs** con el logo de HALEON (el mismo error de DC-13) y una sección de más (un aviso "Prueba Dolex 5X") |
| Omisiones del OCR (6 sospechosas revisadas) | 0 |

**Lo que muestra el lote para el protocolo (MODELO §2.5):**
- El envío como documento funciona para la mayoría, pero un capturador sigue enviando como foto o desde una app con sello.
- La marca de agua de la cámara sigue activada y tapa partes de la foto.
- La ubicación sigue apagada: la droguería solo se sabe por el sello impreso (3 fotos) o por la visita.
- Más de la mitad de las fotos no muestran una zona Haleon: sirven para entrenar el detector y como negativos, no para el dictamen.

### 11.3 Cadena sin entrenar sobre las 33 fotos (`cadena_lote.py`)

La misma cadena de E6b, sin entrenar nada:
- detector SKU-110K en modo combinado;
- texto del OCR del lote dentro de cada caja;
- SigLIP2 congelado contra la galería de las 338 cajas Haleon con producto del banco;
- zonas automáticas por la frase del riel.

Los umbrales se calibraron con todo el banco (ninguna visita del lote está en él): similitud 0,808 (recall Haleon del 95 % en el banco) y margen de grupo 0,085 (el 10 % de menor margen queda en duda, §8.10).

| Medida | Resultado |
|---|---|
| Cajas detectadas | **3.913** en 33 fotos (~1 minuto en GPU) |
| Aceptadas como Haleon | 674, más 223 en duda |
| Rechazos cercanos (a menos de 0,03 del umbral) | 312 |
| Rechazos lejanos | 2.704 |
| Texto e imagen en desacuerdo | 4 |
| Zonas propuestas | 69 |

Las 33 fotos se ordenaron por fecha y se partieron en dos tandas: **tanda 1 (17 fotos)** y **tanda 2 (16)**, con códigos F01–F33 en `datos/campana/lote-01/tandas.json`.

### 11.4 Revisión de la tanda 1 por Claude en el chat

**Cómo se hizo** (MODELO §16.2):
- **Hojas de identidad (`paquetes.py`):** 476 recortes aceptados o en duda, agrupados por producto propuesto, en 8 hojas.
- **Rechazos cercanos:** 130 recortes en 2 hojas.
- **Rechazos lejanos:** una muestra al azar de 48 de 1.475.
- **Mapas numerados de las 17 fotos**, para cajas omitidas y zonas.
- **`lupa.py`**, para las dudas: contexto, caja a resolución completa, pie de la caja y regiones del mapa con regla.

Las etiquetas quedan en `datos/etiquetas/campana/lote-01/cajas/`: 2.102 cajas (2.081 detectadas y 21 agregadas a mano), cada una con su fuente:
- `claude`: 649, revisadas una por una o en su hoja, incluidas las agregadas;
- `maquina`: 1.453 rechazos lejanos aceptados sin mirarlos uno por uno.

**Qué tan bien propuso la cadena sin entrenar:**

| Estado propuesto | Cajas | Tras la revisión |
|---|---|---|
| Aceptada | 364 | **Producto correcto 335 (92,0 %)**; mismo grupo, otro producto 10; no Haleon 5 (1,4 %); caja mal hecha 12 (3,3 %); no identificable 2 |
| En duda | 112 | Producto correcto 54 (48 %); otro producto 3; **no Haleon 42 (37,5 %)**; caja mal hecha 6; no identificable 7 |
| Rechazo cercano | 130 | **13 eran Haleon (10 %)**; 1 caja mal hecha |
| Rechazo lejano | 1.475 | 20 Haleon encontrados al revisar los mapas (1,4 %). La muestra al azar de 48 no tenía ninguno: error ≤ 6 % con 95 % de confianza |
| Sin caja | — | **21 productos Haleon que el detector no encontró**, agregados a mano |

- **De las 456 cajas Haleon de la tanda, la cadena aceptó 402 (88 %).** No vio 21 (4,6 %) y rechazó 33 por identidad (7,2 %).
- **La duda funciona como se diseñó:** concentra los errores (el 38 % de lo que marca no es Haleon), y lo aceptado sin duda acierta el grupo en el 94,8 %.
- Son cajas, no caras ni dictámenes. El dictamen por grupo necesita la zona confirmada y E7.

**Dónde falla y qué enseña:**

| Causa | Casos | Consecuencia |
|---|---|---|
| **Variantes con pocos ejemplos en la galería** | Dolex Niños masticables tomados por jarabe (4; el banco tenía 4 masticables). Sensodyne Sensibilidad & Encías tomado por Protección Completa (2; el banco tenía 2). Cubo AdviTabs tomado por la caja (el banco no tenía ninguno, DC-17) | Mismo grupo: no cambia el conteo, pero sí el orden y el apilado. La tanda 1 aporta 7 masticables, 3 Sensibilidad & Encías y el primer cubo |
| **Cajas mal hechas por el detector** | 7 pilas unidas en una caja (Centrum, Gripa Max, Advil Gripa); una Corega partida en dos y una caja duplicada en su mitad de arriba | Caras de menos o de más por pila. Son el primer objetivo del ajuste del detector (E3) |
| **Fotos impresas de producto** | 3: el aviso "Prueba dolex 5X" (Rápida Acción y Forte) y el logo de Advil del riel | Caras falsas. Regla nueva DC-16 |
| **Today** | 4 tiras "Nueva imagen" tomadas por tarjetas; 5 tarjetas sin detectar (3 tras un vidrio); 1 reflejo en el vidrio | Today necesita detector ajustado (tarjetas colgadas, vidrio) |
| **Cajas giradas o al revés** | 4 cajas de Advil (dos apiladas al revés, dos de lado), todas rechazadas | Pregunta para el plan (DC-18) y aumento de datos con giros al entrenar |
| **Foto de lejos** | En una foto general del mostrador se rechazaron 9 Haleon y se unieron 4 pilas (cajas de ~40 px) | Refuerza el protocolo: una foto por entrepaño |
| **Advil Teens** (TE, fuera de la galería) | 3 rechazadas. Una está dentro del riel de Espalda y Cuello | Sería una **falsa alerta de intruso** (riesgo D1): la galería necesita el portafolio Haleon completo |
| **Confusiones de forma** | Cajas blancas propuestas como Centrum, frascos como Scott, Colgate Sensitive como Sensodyne | Casi todas en duda o rechazo cercano: la revisión las atrapa |
| **Corega parada** | 11 cajas en 3 fotos | Confirma que DC-14 importa: el motor debe marcarlas (quedan con nota "parada") |

**Zonas automáticas vistas en los mapas:** en una foto no encontró el riel de Espalda y Cuello. En otra la zona de Sensodyne subió hasta las repisas de atrás del vidrio, y en otra la de AdviTabs se extendió más allá del riel. Confirma §7.1: la zona la propone la máquina y la confirma el auditor.

**Hallazgos de catálogo:** se vio Today Hot Sensation (la tarjeta existe en Today, no solo en Dexex), Advil Teens en 3 fotos y una góndola con la variante "con cubo AdviTabs".

**Lo que queda para entrenar:**
- **2.102 cajas** con etiqueta para el detector: 456 son Haleon con producto y 20 son cajas mal hechas (X), que se descartan o sirven como negativos;
- los recortes Haleon para la galería y el clasificador;
- 1.453 rechazos lejanos con fuente `maquina`.

Falta la validación humana del 10–20 % (MODELO §16.3) antes de usarlas como verdad para medir.

### 11.5 Tanda 2 y galería ampliada con la tanda 1

**Pregunta:** ¿sumar a la galería las cajas Haleon revisadas en la tanda 1 mejora las propuestas de la tanda 2?

**Cómo se midió:**
- **Mismas cajas:** las 16 fotos de la tanda 2 se corrieron con las mismas cajas del detector y tres galerías (`cadena_lote.py --reusar-cajas`):
  1. solo el banco (338 cajas Haleon);
  2. el banco más las 452 cajas Haleon con producto de la tanda 1;
  3. la misma, **curada**.
- **Mismos umbrales:** en las tres, los del banco (similitud 0,808, margen de grupo 0,085).
- **Revisión:** Claude revisó la tanda 2 sobre la corrida 2, con el método de §11.4:
  - 11 hojas de identidad;
  - 3 de rechazos cercanos;
  - una muestra de 48 rechazos lejanos;
  - los 16 mapas con `lupa.py`.
- **Medida:** las tres corridas se compararon caja a caja con esas etiquetas (`medir_tanda.py`).
- **Separación:** la curación usa solo el banco y la tanda 1, así que la tanda 2 no influyó en ella.

**Curación** (`cadena_lote.py --curar 3`, ahora por defecto):
- Se quita de la galería toda caja de la campaña que sea la vecina más cercana, por encima del umbral, de 3 o más cajas que ya se sabe que no son Haleon (las NH del banco y de la tanda 1).
- Salieron 7 de 452.
- Dos de ellas explicaban casi todo el daño:
  - un recorte pequeño y lejano de Dolex Gripa: vecino más cercano de 193 de los 258 falsos;
  - un Dolex Bebés de 57 px: 24 falsos.

| Tanda 2 (458 cajas Haleon, 26 sin detectar) | Solo banco | Banco + tanda 1 | Banco + tanda 1, curada |
|---|---|---|---|
| Cajas Haleon aceptadas (con o sin duda) | 359 (78,4 %) | 394 (86,0 %) | **387 (84,5 %)** |
| Grupo correcto entre lo aceptado | 84,1 % | 58,8 % | **84,5 %** |
| No Haleon aceptados **sin** duda | 4 | 38 | **4** |
| No Haleon en duda | 54 | 220 | 57 |
| Haleon en rechazos cercanos | 31 | 25 | 24 |
| Haleon en rechazos lejanos | 42 | 13 | 21 |
| Cajas por revisar (aceptadas, duda y cercanas) | 603 | 869 | 644 |

**Lectura:**
- **La galería ampliada y curada mejora sin costo de precisión:** 6 puntos más de cajas Haleon encontradas, la mitad de Haleon perdidos entre los rechazos lejanos y un 7 % más de revisión.
- **Sin curar, la galería empeora:** basta un recorte malo para que la cadena acepte cientos de cajas genéricas. La curación es obligatoria cada vez que la galería crece.
- **La tanda 2 es más difícil que la tanda 1** (78 % frente a 88 % con solo el banco):
  - dos góndolas con todas las cajas de Advil puestas de lado;
  - dos fotos comprimidas con sello;
  - una foto con la exhibición tras un vidrio.
- Los "Haleon en rechazos lejanos" de la columna sin curar están subestimados: sus rechazos lejanos no se miraron uno por uno.

**Lo que mostró la revisión de la tanda 2:**

| Hallazgo | Casos | Consecuencia |
|---|---|---|
| **Cajas de Advil puestas de lado** en góndolas enteras | 18 cajas giradas en 4 fotos; el detector partió varias en dos mitades (logo y franja de color) | Confirma DC-18 como pregunta para el plan y pide aumento de datos con giros en E3 |
| **Cajas sin detectar** | 26, sobre todo cajas grandes en el borde de la repisa (Dolex Gripa, Advil Gripa, Econo Pack de Sensodyne) y cajas giradas | Primer objetivo del ajuste del detector (E3), junto con las mitades y las pilas unidas |
| **Corega parada** | En las 4 fotos de Cuidado Oral de la tanda | DC-14 aplica en casi todas las droguerías: la regla del motor no es un caso raro |
| **Advil Teens** | Visto en 3 fotos más, dos dentro del riel de Espalda y Cuello; la galería ampliada reconoció uno | La galería con el portafolio completo evita la falsa alerta de intruso (D1) |
| **Variantes** | Masticables tomados por jarabe y al revés (4); variantes de Sensodyne cruzadas entre Sensibilidad & Encías, Repara y Protección Completa (4) | Siguen siendo pocas en la galería: la tanda 2 aporta 4 masticables y 3 Sensibilidad & Encías |
| **Cubo AdviTabs** | La misma góndola de la tanda 1, con cubo, en otra visita | Segundo ejemplo de CUBO_AT |
| **Diseño nuevo de Advil Max** ("Rápido y efectivo contra el dolor fuerte") y riel nuevo de Espalda y Cuello ("Máxima potencia") | 2 fotos y 1 foto | La galería los absorbe; el diccionario del OCR debe sumar la frase nueva del riel |

**Etiquetas de la tanda 2:**
- **1.858 cajas**, de ellas 26 agregadas a mano:
  - 916 con fuente `claude`;
  - 942 rechazos lejanos con fuente `maquina`.
- **Correcciones:** quedan en `datos/etiquetas/campana/lote-01/correcciones/tanda-2.json`; las notas de la revisión, en `ml/.salidas/revision/lote-01/tanda-2/notas_revision.md`.

**Total del lote 01:**
- 3.960 cajas etiquetadas en 33 fotos;
- 914 cajas Haleon con producto o grupo.

### 11.6 Revisión con Claude Code en consola sobre la cadena (2026-11-18)

**Pregunta.** ¿La revisión de MODELO §13.1 corrige lo que la cadena sin entrenar hace mal en fotos de campo? En la ficha de F20 (`ml/revision/ficha_lote.py`) los errores no eran de identidad: eran cajas que el detector no vio y una caja que unía dos productos.

**Procedimiento.** `ml/revision/revision_claude_lote.py` hace una llamada a `claude -p` por foto, en las mismas condiciones que §10: suscripción, carpeta fuera del repositorio, solo Read, esquema JSON, Opus con esfuerzo alto.
1. **Dudas:** un recorte con contexto por cada caja en duda o rechazada cerca del umbral, como en §10.
2. **Región Haleon:** la parte de la góndola donde la cadena aceptó Haleon, con las cajas contadas numeradas y una cuadrícula en píxeles de la foto original, completa y en partes ampliadas de unos 1.000 px. Claude devuelve:
   - los productos Haleon sin caja, con rectángulo, código y posición (frente, apilada o fondo);
   - las cajas que encierran dos productos o una parte;
   - las que no son Haleon.
3. **Las reglas las aplica el código, no Claude** (`ficha_lote.py --claude`):
   - un faltante cuenta solo si está al frente o apilado;
   - si coincide con una caja que ya cuenta o que ya se revisó con su recorte, manda el recorte. Sin esta regla, Centrum salía con 17 cajas en lugar de 12 en F31: la región muestra en gris las cajas cercanas que ya se revisaron con su recorte;
   - un `UNK` no cuenta y queda para el auditor.
4. La cadena es la de `propuestas-curada` (galería del banco más la tanda 1). Ni la cadena ni Claude en consola vieron las etiquetas de la tanda 2.

**Resultados.** Cajas visibles en toda la foto. La verdad son las etiquetas de §11.5, con la corrección de abajo. El tiempo y el uso son los de la revisión; el uso es el equivalente en la API, que con la suscripción no se cobra aparte.

| Foto | Corrida | Grupos exactos | Dictamen igual (grupo × categoría) | Haleon encontradas | Por revisar | Tiempo y uso |
|---|---|---|---|---|---|---|
| F20 (la mediana de la tanda) | Cadena | 7 de 10 | 35 de 39 | 26 de 30 | 4 | — |
| | Cadena + Claude | **10 de 10** | **39 de 39** | **30 de 30** | 0 | 152 s · ~US$ 0,32 |
| F31 (la más difícil) | Cadena | 2 de 12 | 35 de 43 | 61 de 89 | 66 | — |
| | Cadena + Claude | **11 de 12** | **43 de 43** | **88 de 89** | 0 | 440 s · ~US$ 0,80 |

**Qué corrigió:**
- **F20:**
  - 2 productos sin caja: la Dolex Gripa del borde y un Centrum acostado;
  - la caja que unía 2 Voltaren;
  - las 3 dudas, más un desodorante que descartó.

  Marcó además 6 cajas de la fila de atrás, que no cuentan.
- **F31:** revisó 66 recortes (Centrum, Dolex y Advil rechazados cerca del umbral, y vitaminas de otra marca). Recuperó 27 de las 28 cajas Haleon que la cadena había rechazado: AdviTabs apilados, Dolex Niños, Espalda y Cuello y Centrum. Sus rectángulos coinciden con los de la verdad con un IoU de 0,71 a 0,97.
- **Encontró un error de la verdad.** F31#147 es Caltrate, y estaba como `NH` con fuente `maquina`: era un rechazo lejano aceptado sin mirarlo.
  - Se corrigió en `datos/etiquetas/campana/lote-01/correcciones/revision-claude-code.json`.
  - El lote queda con **915** cajas Haleon. Las cifras de §11.5 son anteriores a esta corrección.

**Lo que no corrigió.** En F31:
- un Voltaren parado rechazado lejos del umbral, que es el único Haleon que sigue perdido;
- un cubo de AdviTabs contado como AdviTabs, lo que no cambia el grupo.

**Tanda 2 completa (2026-11-19).** Las 16 fotos, cada una con una llamada (`ml/revision/medir_claude.py`; tabla por foto en `ml/.salidas/revision/lote-01/claude/resumen-tanda-2.md`).
- **La medida usa los mismos grupos antes y después.** La primera versión comparaba conjuntos de grupos distintos y no era justa.
- **Dos ajustes salieron de la propia corrida:**
  - **Fotos comprimidas** (800–900 px: F23, F25, F29 y F33). En la primera versión Claude acertaba solo 11 de 26 cajas nuevas: ubicaba bien el producto, pero el rectángulo quedaba corrido y repetía cajas que ya había revisado en su recorte. Ahora la región pequeña se amplía hasta 3 veces, la cuadrícula va cada 50 px y las cajas de los recortes aparecen en morado con su "rNN" y la orden de no repetirlas. F23, F25 y F29 se corrieron de nuevo, y F33 ya salió con esa versión. Las correcciones de la primera versión quedan en `claude/v1-baja-resolucion/`.
  - **Duplicados:** una caja nueva que se solapa 0,3 o más con una caja que ya cuenta o que ya se revisó con su recorte no se suma.
- **El límite de la suscripción cortó la corrida.** Tras 13 fotos se agotó el límite de 5 horas, compartido con esta sesión de trabajo. F30, F32 y F33 se corrieron después del reinicio. Una tanda de 16 fotos cabe en una ventana si no hay otra sesión pesada en paralelo.

| Tanda 2 (16 fotos, 459 cajas Haleon) | Cadena sola | Cadena + Claude |
|---|---|---|
| Grupos con el conteo exacto | 71 de 126 (56 %) | **118 de 126 (94 %)** |
| Dictamen cumple/no cumple igual a la verdad (grupo × categoría) | 406 de 464 (87,5 %) | **458 de 464 (98,7 %)** |
| Cajas Haleon encontradas | 387 (84,3 %) | **445 (96,9 %)** |
| Cajas que el auditor tendría que mirar | 315 | **54** |
| Tiempo y uso | — | 41 min (18 s a 7 min por foto) · ~US$ 6,7 equivalentes |

**Por foto:**
- Quedan exactas, o les falta un grupo, 13 de las 16.
- F23 (comprimida, con las cajas de Advil de lado): 10 de 12 grupos, contra 3 de 12 de la cadena sola.
- F32 (Cuidado Oral detrás del vidrio): 2 de 4 grupos. Claude no adivina en las cajas borrosas: marca 21 como `UNK`, y esas quedan para el auditor.
- F33 (comprimida): 5 de 7, contra 6 de 7 de la cadena sola. Pierde un grupo por un frasco que lee como Scott.

**Cambios de Claude** (149):
- 64 aceptadas que salen (no Haleon, media caja o ilegibles);
- 49 rechazadas que pasan a Haleon;
- 15 cajas nuevas que cuentan, más 17 de fondo que no cuentan;
- 2 cajas dobles;
- 2 cambios de producto.

**Lo que queda frente a la verdad:**
- 13 Haleon sin caja que Claude no encontró;
- 10 variantes dentro del grupo, que no cambian el conteo;
- 8 cajas mal cortadas (media caja contada como una);
- 4 cajas que Claude agrega y la verdad no tiene;
- 2 no Haleon contadas;
- 1 Haleon rechazada;
- 1 ilegible.

**Límites:**
- **La comparación es circular.** La verdad la hizo Claude en el chat. Claude en consola no la vio, pero es el mismo modelo, así que esto no mide el error. En F31 Claude en consola encontró un error de la verdad, y en F33 hay dos casos dudosos en cada sentido.
- **Cuenta cajas visibles en toda la foto,** no caras válidas (E7), y la zona del riel sigue siendo la automática.
- **El tiempo crece con las dudas:** F31, con 66 recortes, tomó 7 minutos.

**Versión 3 y prueba ciega en la tanda 1 (2026-11-19).** Todo lo anterior se ajustó mirando la tanda 2. Para saber si las mejoras sirven, la versión 3 se probó en la **tanda 1**: 17 fotos que Claude en consola no había visto, con propuestas de la cadena hechas solo con la galería del banco.

Cambios de la versión 3. Las reglas las aplica el código (`ficha_lote.py`); la llamada solo cambia en lo que se le pregunta a Claude:
- **En la llamada:**
  - cada recorte dice cuántos productos completos encierra: 0 si es media caja, 2 o más si es una caja doble;
  - una pista para los productos de pie (Voltaren, Corega, Sensodyne), las cajas de lado y las del borde;
  - números de la cuadrícula más grandes, con fondo y en los cuatro bordes, y la orden de no usar los píxeles de la imagen.
- **En el código:**
  - **Un `UNK` de Claude sobre una caja que la cadena ya rechazó queda rechazada.** En la tanda 2, 52 de 54 `UNK` eran no Haleon y ninguno Haleon. En una caja que la cadena aceptó, el `UNK` sigue yendo al auditor.
  - **Las medias cajas vecinas del mismo producto cuentan como uno.**
  - **Claude identifica y el detector ubica.** Si la caja nueva de Claude es el mismo objeto que una caja del detector, se usa la del detector, que es precisa. Son el mismo objeto si se solapan con IoU ≥ 0,3, o si, con tamaño parecido, el centro se corre menos de medio ancho y de tres cuartos del alto. En F13 Claude daba las cajas unos 35 px más arriba.
  - **Coordenadas en píxeles de la imagen:** si las cajas de una respuesta se salen de la región, se convierten con la escala de `region.jpg`. Pasó en F23.
  - **Corrida por tanda** (`--tanda`): se detiene limpio al agotar el límite de uso y se retoma después. Una revisión nueva solo reemplaza a la anterior si termina bien.
- **En la medida:** una caja que la verdad marca como media caja o caja doble representa a los productos que cubre, en lugar de contarse como error y como producto perdido a la vez.

**Tanda 1 (prueba ciega, 17 fotos, 464 cajas Haleon)**

| | Cadena sola | Cadena + Claude, verdad original | Cadena + Claude, verdad corregida |
|---|---|---|---|
| Grupos con el conteo exacto | 74 de 126 (59 %) | 113 de 126 (90 %) | **114 de 126 (90 %)** |
| Dictamen igual a la verdad | 427 de 456 (93,6 %) | 448 de 456 (98,2 %) | **453 de 456 (99,3 %)** |
| Cajas Haleon encontradas | 409 (88 %) | 450 | **458 (98,7 %)** |
| Cajas por revisar | 242 | 19 | **19** |
| Tiempo y uso | — | 19 min · ~US$ 6,7 equivalentes | |

**Tanda 2 con la versión 3** (16 fotos):
- dictamen igual a la verdad: de 87,5 % a **98,5 %**, contra 98,7 % de la versión 2;
- grupos exactos: 117 de 126, contra 118;
- **cajas por revisar: 10, contra 54**;
- **22 minutos, contra 41**, con el mismo uso.

Entre corridas hay variación por foto (F31 y F32 bajan un poco, F24 sube), lo esperable en un modelo de lenguaje.

**Las dos tandas, 33 fotos y 923 cajas Haleon:**
- dictamen igual a la verdad: de 90,5 % a **98,9 %** (910 de 920 celdas);
- grupos exactos: de 58 % a **92 %**;
- cajas Haleon encontradas: de 87 % a **98 %**;
- cajas por revisar: de 557 a **29**;
- 41 minutos y ~US$ 13,5 equivalentes.

**Errores de la verdad que encontró Claude.** Revisé con la lupa cada discrepancia de la tanda 1. Corregí solo las seguras, que están en `correcciones/revision-claude-code.json`:
- F06 #91–95 son AdviTabs y #130–131 son Centrum Women 50+. Los siete eran rechazos lejanos con fuente `maquina`, aceptados sin mirar.
- F17 #50 son dos Voltaren apilados.

El lote queda con **923 cajas Haleon**.
- **Sesgo de esta corrección:** solo se corrige la verdad donde Claude discrepa y tiene razón. Los errores de la verdad en los que Claude coincide no se ven, por eso se da también la cifra con la verdad original.
- **Lo que deja ver:** la fuente `maquina` (rechazos lejanos aceptados sin mirar) tiene errores reales. En F06 eran 7 de sus 86 cajas con esa fuente. Hay 2.387 cajas `maquina` en el lote (1.446 en la tanda 1 y 941 en la tanda 2), y conviene revisar esa fuente antes de entrenar: la revisión de Claude Code es una forma barata de hacerlo.

**Errores de Claude que se vieron:**
- un "Centrum" impreso en la tira de la repisa, que por DC-16 no es un producto;
- una caja sobre espacio vacío en F13;
- en F33, un frasco que lee como Scott y probablemente no lo es.

**Límites:**
- La comparación sigue siendo circular: la verdad es de Claude en el chat.
- Cuenta cajas visibles en toda la foto, no caras válidas (E7), y la zona del riel es la automática.
- El límite de 5 horas de la suscripción volvió a cortar la corrida tras la tanda 1 y una foto de la tanda 2. Una tanda de 16–17 fotos cabe en una ventana; dos seguidas, no.
- Una prueba en seco borró por error la respuesta guardada de la versión 2 de F20; sus cifras quedaron en `claude-v2/resumen-tanda-2.json`. El script ya no toca una revisión existente al preparar imágenes.

**Validación humana preparada** (`ml/revision/validacion_claude.py`, en `ml/.salidas/revision/lote-01/claude/validacion-tanda-1/` y `validacion-tanda-2/`). Son 74 casillas en 7 hojas, cada una con el recorte ampliado y la caja en rojo:
- **A:** unos 26 cambios de Claude por tanda, en muestra estratificada con semilla fija. Estima cuántos acierta.
- **B:** las 23 discrepancias que quedan entre Claude y la verdad y que mueven el conteo. La persona decide quién tiene razón.

La hoja muestra la respuesta de Claude, lo que empuja a darla por buena: es una validación rápida, no una auditoría ciega. Las respuestas se guardan con fuente `persona`.

**Qué cambia.**
- En 33 fotos de campo, la cadena sin entrenar más la revisión de Claude en consola deja el dictamen igual a la verdad en el 98,9 % de las celdas. Al auditor le quedan 29 cajas por revisar en lugar de 557.
- La prueba ciega en la tanda 1 confirma que la mejora no es por haber ajustado mirando la tanda 2.
- Es el flujo candidato mientras no haya modelo entrenado, y después para las dudas. Falta la validación humana para saber cuánto es acierto real.

**Siguiente:**
1. Validación humana de las 74 casillas (E8).
2. Exportar a los formatos de entrenamiento: cajas para E3 y recortes para la galería. Las cajas que Claude recuperó y la persona validó pueden entrar como etiquetas con fuente propia.
3. Validación humana del 10–20 % de las etiquetas (MODELO §16.3), empezando por la fuente `maquina`.
4. Los lotes siguientes se corren con la galería ampliada y curada (`--galeria tanda-1 tanda-2`) y con la revisión de Claude Code, de a una tanda por ventana de uso.
5. Pendiente sin probar: cuadrícula cada 50 px también en las partes ampliadas de las fotos grandes, por el corrimiento de F13.

### 11.7 Caso para presentar: F11 (2026-11-23)

El usuario pidió la foto que mejor muestre el resultado, para usarla como caso real en una presentación. `ml/revision/presentacion.py` arma tres láminas de 16:9 (3840 × 2160) con la identidad del Plan Victoria, en `ml/.salidas/revision/lote-01/presentacion/`:
1. la foto como llega del campo, con tres preguntas: cuántas caras Haleon hay, de qué grupo es cada una y si cumple los mínimos;
2. la foto en penumbra, con cada cara Haleon contada a plena luz y en corchetes verdes, junto a las cifras y las caras por grupo;
3. el cumple o no cumple por grupo frente al mínimo de cada categoría.

La foto queda en el mismo lugar en las tres láminas, así que al pasar de una a otra parece que se transforma.

**Cómo se eligió.** Se ordenaron las 33 fotos por su resultado con la revisión versión 3 (`claude/resumen-tanda-*.json`). Nueve salen perfectas: todos los grupos exactos, el dictamen igual a la verdad, todas las Haleon encontradas, ninguna caja por revisar y ningún error frente a la verdad. Entre ellas, F11 es la que tiene más caras Haleon:

| Foto | Haleon | Grupos exactos | Dictamen igual | Por revisar | Por qué no |
|---|---|---|---|---|---|
| **F11** | **63** | **11 → 12 de 12** | **43 de 43** | **9 → 0** | elegida |
| F09 | 38 | 10 → 11 de 11 | 43 de 43 | 6 → 0 | menos producto y más desorden alrededor |
| F25 | 23 | 3 → 9 de 9 | 28 → 31 de 31 | 10 → 0 | marca de agua con nombre de la droguería, dirección, coordenadas y nombre de una persona |
| F10 | 13 | 4 → 6 de 6 | 23 → 24 de 24 | 7 → 0 | HEIC y poco producto |

F11 es una góndola completa: tiene los cuatro rieles (Dolex Niños, Dolex, Espalda y Cuello, AdviTabs), además de Scott y Centrum, y cumple todos los mínimos en las cuatro categorías. La tomó un Samsung Galaxy A05 (gama de entrada) a 12 MP, el 27 de octubre de 2026, sin preparación, y no tiene marca de agua ni el nombre de la droguería. Es de la **tanda 1, la prueba ciega**: no se usó para ajustar nada. La cadena sola ya encontró las 63 caras y dejó 9 dudas; la revisión de Claude (79 s) las resolvió y corrigió 3 cajas.

**Cuidados al presentarla:**
- **Es el mejor caso, no el promedio.** En las 33 fotos, el dictamen igual a la verdad es 98,9 % y los grupos exactos 92 % (§11.6).
- **La verdad son etiquetas que también revisó Claude** (en el chat). Antes de presentar conviene que una persona cuente los 63 recuadros de la lámina 2.
- **No se recomienda correrla en vivo desde cero.** La revisión gasta la suscripción, tarda unos 80 s y varía algo entre corridas (§11.6, F31 y F32). Las láminas son el resultado real de esa foto.
- **Los mínimos de la lámina 3 son los del resto del país**: no se sabe en qué región está la droguería.

