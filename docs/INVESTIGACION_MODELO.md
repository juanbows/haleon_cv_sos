# Investigación: cómo construir el modelo — Riel · Plan Victoria

**Fecha:** 2026-10-22.
**Estado:** documento de investigación. **No se ha entrenado nada.** La única prueba con modelos fue sin entrenar, en CPU (§1.8).

**Qué contiene:**
- el contexto completo del problema;
- cómo se hizo la búsqueda;
- el estado del arte 2024–2026 por subproblema;
- qué aplica a nuestro caso y la solución recomendada;
- los experimentos para validarla;
- las licencias y todas las referencias, con su grado de verificación.

**Relación con los demás documentos:**

| Documento | Qué tiene |
|---|---|
| [PLANTEAMIENTO.md](PLANTEAMIENTO.md) | Documento vivo del proyecto: alcance, reglas del Plan Victoria transcritas (§2.8), primera revisión del estado del arte (§3, octubre 2026), estrategia de modelado (§4.1), análisis de fallas (§4.2), decisiones y bitácora (§11) |
| [MODELO.md](MODELO.md) | Plan de construcción: pipeline, protocolo de captura, datos, entrenamiento, evaluación, analítica, hoja de ruta M0–M4, prueba en CPU (§12) y resumen de esta investigación (§14) |
| [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md) | Lista cerrada de 33 productos, apariencias, textos que los distinguen (español e inglés), confusores y registro de decisiones DC-n |
| **Este documento** | La investigación completa que respalda la solución, sin resumir |

---

## 1. Contexto del problema

### 1.1 El programa

- **Plan Victoria** es el programa de fidelización de Haleon para **droguerías independientes de Colombia**. Lo ejecuta **Eficacia** (trade marketing). La edición vigente es **SWAT 3, julio de 2026**.
- Hay **11 droguerías (PDV)** inscritas. En el registro de agosto aparecieron 12.
- Cada droguería se inscribe en una **categoría** (Diamante, Oro, Plata, Bronce) y pertenece a una **región** (Costa o resto del país).
- El pago mensual depende de **dos KPI**:
  - **ventas:** pedidos por Copidrogas y facturas de AXA contra una transferencia mínima;
  - **exhibición** ("KPI de entrepaños"): 50 de 100 puntos.

  La categoría no la asigna el sistema.

| Categoría | Entrepaños asignados | Pago mensual (COP) | Transferencia mínima (COP) |
|---|---|---|---|
| Diamante | 5 | 212.000 | 2.400.000 |
| Oro | 4 | 169.000 | 2.020.000 |
| Plata | 3 | 127.000 | 1.460.000 |
| Bronce | 2 (D1: el documento dice 3 en otra página) | 84.000 | 900.000 |

### 1.2 Qué se mide en la exhibición

**OTC.** Cada entrepaño asignado a Haleon lleva un **riel** promocional. Se cuentan **caras** (unidades frontales visibles) **por grupo** contra un **mínimo** que depende de la categoría y la región (PLANTEAMIENTO §2.8.3):

| Grupo | Diamante | Oro | Plata | Bronce |
|---|---|---|---|---|
| Dolex Verdes | 5 (Costa: 7) | 5 (Costa: 6) | 4 | 2 |
| Dolex Rojos | 3 | 3 | 2 | 1 |
| Total Voltaren | 2 | 1 | 1 | 1 |
| Total Advil Adultos | 6 (Costa: 4) | 5 (Costa: 4) | 3 | 2 |
| Advil Espalda y Cuello | 3 | 3 | 3 | 1 |
| Total Niños | 16 | 6 | 6 | 4 |
| Total Antigripales | 4 | 3 | 2 | 2 |
| Advil Gripa Max | 3 | 3 | 2 | 1 |
| Total AdviTabs | 3 | 3 | 2 | 2 |
| Total Scott | 5 | 3 | 2 | — |
| Total Centrum | 6 | 5 | 4 | 3 |

**Cuidado Oral.** Se evalúa **por caras** de Sensodyne y de Corega, decisión del usuario del 2026-10-13. El plan lo describe con planogramas por ancho del entrepaño: las opciones son **órdenes distintos** de la misma exhibición (PLANTEAMIENTO §2.8.10). Los mínimos se toman de la opción más pequeña de cada categoría:

| Categoría | Sensodyne | Corega |
|---|---|---|
| Diamante | 9 (queda por confirmar si con la opción de 110 cm sube a 16) | 5 |
| Oro | 9 | 4 |
| Plata | 6 | 2 |
| Bronce | 4 (D7: el documento dice 5 en la opción de 26 cm y 4 en la de 40 cm) | 1 |

**Today (preservativos).**
- Va en una tira de ganchos o en una base de vitrina, **sin riel**.
- **No tiene mínimo**: debe estar **completa**, es decir, con todas las caras de todas las variedades: **7 caras de 6 referencias** (Lubricado ×2, Triple Pleasure, Punto G, Long Action, Hot Sensation, Real Sensation).
- Si no está completa, **solo se genera una alerta**.

**Reglas de conteo** que exigen reconocer el producto exacto y no solo el grupo (PLANTEAMIENTO §2.8.5):
- **Apilado válido:**
  - siempre para Centrum, Dolex ActivGel, Dolex Avanzado x10, Advil Fem y Advil Gripa Max;
  - para Advil Adultos, Gripa Max y AdviTabs solo si la droguería tiene cubo;
  - en pediátricos, solo si los 16 frascos no caben (regla de criterio).
- **Parados:** solo Sensodyne y Voltaren.
- **Cubos y exhibidores** valen como caras.
- **Intrusos:** un producto no Haleon **dentro del tramo del riel** genera alerta. Fuera del riel se ignora.
- **Otros Haleon:** un producto Haleon que no está en la tabla **no es intruso**.
- **Orden:** el planograma fija orden y posición. Hoy el orden es informativo; falta saber si puntúa (§6.15 del planteamiento).

### 1.3 Qué tiene que entregar el sistema

**Por droguería y mes:**
- **OTC:** por entrepaño, el tipo de riel, las caras válidas por producto y por grupo, el mínimo, cumple o no cumple, las diferencias con el planograma, los intrusos y las partes no visibles.
- **Cuidado Oral:** caras de Sensodyne y Corega contra su mínimo.
- **Today:** completa, o alerta con la referencia que falta.
- **Para la liquidación:**
  - las **novedades** de OTC, Cuidado Oral y Today;
  - la **novedad final**;
  - los **accionables** (por ejemplo, "agregar 1 cara de Gripa Max en antigripales");
  - el **KPI de entrepaños** propuesto.

  Todo con evidencia (recortes) y marcas de duda.

**Principios:**
- **El sistema propone y el auditor decide**: no dictamina pagos.
- **La métrica que decide el éxito** es la **coincidencia del dictamen cumple / no cumple por grupo con el auditor**, más el **tiempo ahorrado**. No el mAP ni el top-1.

### 1.4 Los datos reales

**Registro de agosto de 2026** (PLANTEAMIENTO §2.9). Es el formato de liquidación con tres hojas: LIQUIDACION, COPI y AXA.
- **Fotos:** 3 por droguería, una por sección (OTC, Today, Cuidado Oral).
  - Llegaron desde una plataforma de formularios a **~765 px de lado mayor** (0,44 MP), con unos **5 px/cm**.
  - Sin EXIF, con un sello impreso de fecha y GPS.
  - Casi la mitad venían giradas 90°.
- **Estas fotos son solo ejemplo del formato: no se entrena con ellas.**
- El registro viene **sin llenar** (sin novedades ni KPI). Todavía no sirve para medir la coincidencia con el auditor.

**Lote ilustrativo de octubre de 2026** (MODELO §2): **36 fotos de captura propia**.
- **Equipo:** un solo teléfono (Samsung Galaxy A05, gran angular de 22 mm equivalentes).
- **Calidad:** 34 originales de 9,4 MP (2296 × 4080) o 12,5 MP (3060 × 4080).
- **Formatos:** 25 JPEG y 11 HEIC.
- **Metadatos:** EXIF con fecha y hora, sin GPS.
- **Defectos:** 9 con marca de agua de fecha; 1 de cabeza aunque el EXIF dice que está derecha; 2 movidas; 1 captura de pantalla; 1 foto de app de sello.
- **Contenido:**

| Contenido | Fotos |
|---|---|
| OTC con rieles Haleon | 8 |
| OTC sin riel Haleon | 5 |
| Cuidado Oral con riel Sensodyne | 3 |
| Cuidado Oral sin riel | 10 |
| Today | 2 |
| Otras (vitaminas, Scott y Centrum fuera de riel) | 8 |

- **Separación provisional:** 16 en `programa/` y 20 en `fuera-del-programa/`. **Tampoco es el lote de entrenamiento.**

**Densidad en cajas:** la foto original da **~18–25 px/cm**, contra ~5 px/cm del formulario de agosto. A esa resolución se lee la variante (Ultra, Max, Gripa Max, Children, 2+, 7+, Lubricado, Punto G), incluso tras el vidrio.

**Flujo acordado:**
1. El equipo de campo envía las fotos a un grupo de WhatsApp **como documento**, que conserva la resolución y el EXIF.
2. El usuario las descarga en calidad máxima y las carga.
3. La validación se hace **en lote al cargar**.

**Protocolo de captura propuesto** (MODELO §2.5):
- una foto frontal por zona Haleon, con el riel completo, a 1–1,5 m, sin zoom ni flash;
- vitrina abierta o foto en ángulo para evitar el reflejo;
- ubicación activa y sin marca de agua.

**Campaña de entrenamiento prevista:** ~200 fotos de zona en ≥ 20 droguerías, del programa y fuera de él, con 3–4 tomas por zona.

### 1.5 Las dificultades reales (lo que mostró el lote de octubre)

| Dificultad | Fotos (de 36) | Efecto |
|---|---|---|
| No aparece ninguna zona Haleon con riel | ~18 | No hay zona que medir; contar "Haleon en cualquier parte" sería un error |
| Vidrio delante (vitrinas de mostrador, puertas) | ~15 | Reflejos, bajo contraste, cajas duplicadas por reflejo |
| Rejas delante del mueble | 1 | Cajas cortadas en tiras |
| Riel que no coincide con lo que tiene encima (Scott sobre el riel de Gripa Max, Advil sobre el de Dolex) | 1 clara | No se puede suponer el contenido a partir del riel |
| Rieles de la competencia y señalización de la droguería (Bayer+, Colgate "sensibilidad 2X", carteles "OTC", "Analgésicos") | ~12 | Falsos rieles |
| Etiquetas de precio sobre el nombre | Frecuente | Tapan justo el texto de la variante |
| Tiras colgantes delante de la góndola | 3 | Tapan columnas |
| Personas en cuadro | 3 | Privacidad y oclusión |
| Ángulo fuerte y gran angular | ~6 | Perspectiva, entrepaños no horizontales |
| Apilados y productos en profundidad | Frecuente | Hay que contar caras, no unidades |

### 1.6 La lista de productos (resumen de [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md))

- **33 productos** (SKU sin presentación): 21 de OTC con los códigos de la app, 6 de Cuidado Oral (4 Sensodyne, 2 Corega) y las 6 referencias de Today.
- Además, **"otro Haleon"** (Advil Teens, Caltrate, otro no listado), **"no Haleon"** y **"no identificable"**.
- **Apariencias:** variantes visuales de un mismo producto que solo sirven para la galería. Ejemplos:
  - tamaños;
  - sabores de Scott y AdviTabs;
  - variantes de Centrum (Advance, Women, Men, Silver +50, Silver Women 50+, Silver Men 50+);
  - Sensodyne blanqueadora y Econo Pack;
  - empaques en español, en inglés y bilingües;
  - empaque "Nueva imagen" de Today.
- **Regla de lectura (DC-6): una palabra de variante nunca identifica sola un producto, siempre se exige la marca:**
  - "MAX": Advil Max, Advil Gripa Max, Dolivium Max;
  - "AVANZADO": impreso también en la caja de Dolex Rápida Acción;
  - "PUNTO G" y "HOT SENSATION": Today y Dexex;
  - "FEM" y "FORTE": Advil, Dolex y Dolivium.
- **Pares casi duplicados que cambian grupo o regla:**
  - Advil Max / Gripa Max;
  - Advil Gripa / Gripa Max;
  - Dolex Verdes / Dolex Niños;
  - Advil Children / Advil Adultos;
  - AdviTabs / Advil Gripa;
  - Espalda y Cuello / Advil Adultos;
  - **Rápida Acción / Avanzado x10:** se separan por título y banda azul, no por tamaño.

### 1.7 Restricciones del proyecto

| Restricción | Detalle |
|---|---|
| Volumen | Unas 36 fotos al mes en producción; cada foto OTC tiene 40–80 caras |
| Cómputo | Inferencia en **CPU** (este equipo: 12 núcleos, 7 GB de RAM). Entrenamiento en **otro equipo con GPU** con el mismo repositorio |
| Costo | Sin servicios por foto: se descartó pagar la API de Claude |
| Conteo | **Ningún VLM cuenta caras** (PLANTEAMIENTO §4.1.2) |
| Datos | Repositorio privado con fotos y PDF (decisión del 2026-10-21). Los documentos no llevan nombres de droguerías ni personas |
| Licencias | Lo que llegue a producción debe tener licencia que permita uso comercial |

### 1.8 Lo que ya se midió (prueba en CPU sin entrenar, MODELO §12)

**Montaje:**
- **OCR:** RapidOCR (modelos PP-OCR en ONNX).
- **Detector:** YOLO11s entrenado con SKU-110K (ONNX, entrada de 640).
- **Datos:** 36 fotos (34 originales).
- **Referencia:** rieles anotados a ojo.

| Medida | Resultado |
|---|---|
| Tiempo por foto (mediana) | Abrir 0,1 s · OCR 5,7 s (máximo 16,6) · detector 0,2 s completa / 1,1 s por mosaicos; 36 fotos en ~4,5 min |
| Rieles Haleon (13 fotos, 29 rieles) | **29/29** con el original y 0 falsos en el programa. **16/29 (55 %)** con la foto reducida a 765 px |
| Falsos rieles | 2, en fotos de fuera: avisos de mostrador de AdviTabs con la misma frase |
| Rieles de la competencia | 4/4 (Colgate ×3, Bayer ×1) |
| Palabras de marca y variante | **633 lecturas y 32 palabras distintas** con el original; **154 y 20** a 765 px. Niños 24→0, Avanzado 16→0, Gripa 19→1, Max 15→2, Children 14→2, Sensodyne 55→2, Corega 25→1 |
| Today | Se lee la base, pero los nombres casi no (Lubricado 2, Punto G 0) |
| Detector | Encuentra casi todas las cajas de frente, incluidas las apiladas. Por mosaicos encuentra hasta el doble en fotos de lejos, pero menos en primeros planos |
| Cajas con texto legible | 39–86 % de las cajas de las góndolas del programa |

**Lecciones:**
- Comparar la frase sin espacios: el OCR devuelve "5XMASRAPIDO" o líneas partidas.
- El OCR no distingue un riel de un aviso con la misma frase.
- Los mosaicos deben adaptarse al tamaño de las cajas.
- El texto identifica solo una parte de las cajas; el resto necesita reconocimiento por apariencia.

---

## 2. Cómo se hizo esta investigación

- **Fecha:** 2026-10-22.
- **Herramientas:** búsqueda web y lectura de páginas desde el chat.
- **Integra:**
  - la primera revisión del estado del arte del proyecto (PLANTEAMIENTO §3, 2 al 5 de octubre de 2026);
  - lo medido en la prueba en CPU;
  - la revisión de fotos que produjo la lista de productos.

**Búsquedas realizadas:**

| # | Consulta | Qué devolvió de útil |
|---|---|---|
| 1 | "retail shelf product recognition few-shot DINOv3 embeddings 2026" | Lindermayr et al. (ICRA 2026); Ou et al. (Scientific Reports 2025); guía de Width.ai (2026); NVIDIA *few-shot product recognition* |
| 2 | "SAM 3 exemplar prompt counting dense retail shelf products evaluation" | Nada específico de SAM 3 en góndolas; guías de proveedores (Labellerr, Roboflow) |
| 3 | "planogram compliance deep learning 2025 2026 paper SKU recognition" | Ou et al. (2025); artículo vietnamita con DBSCAN y algoritmo húngaro (2025); Pietrini et al. (ESWA 2024) |
| 4 | "RF-DETR SKU-110K dense object detection Apache license fine-tune" | Licencia y tamaños de RF-DETR; no hay prueba de RF-DETR en SKU-110K |
| 5 | "SAM 3 visual exemplars counting benchmark CountBench" | El artículo de SAM 3; cifras de conteo de segunda mano; *Count Anything at Any Granularity* (2026); MixCount (2026) |
| 6 | "YOLOE visual prompt open-set detection product instances shelf one-shot" | Artículo de YOLOE (ICCV 2025); nada probado en góndolas |

**Cómo se marcó cada fuente:**

| Grado | Significado |
|---|---|
| **Verificada** | Se leyó la página del artículo o la documentación oficial |
| **Solo metadatos** | Se confirmaron título, autores y medio por el buscador, pero el texto no se pudo abrir (muro de pago o enlace caído) |
| **Segunda mano** | Cifra de un agregador o de un proveedor; se usa con cautela |
| **Revisión anterior** | Viene de PLANTEAMIENTO §3, leída en octubre de 2026 |

**Limitaciones:**
- Algunas editoriales no dejaron leer el texto completo: Nature y Elsevier (403); el enlace de la revista vietnamita estaba caído.
- No se encontró ningún trabajo que pruebe SAM 3, YOLOE ni RF-DETR en **góndolas densas**.
- Las cifras de proveedores (Width.ai, Roboflow) no están revisadas por pares.

---

## 3. Estado del arte por subproblema

### 3.1 Sistemas completos de cumplimiento de planograma

#### Ou et al., *Real-time retail planogram compliance application using computer vision and virtual shelves* (Scientific Reports, diciembre de 2025) — verificada (preprint)

Es el trabajo más cercano al nuestro: un sistema que dicen desplegado en **más de 7.000 tiendas 7-Eleven de Taiwán**, que compara las góndolas con planogramas digitales.

**Arquitectura:**
1. Una o varias fotos de góndola desde una app móvil o web.
2. **Detección de filas (entrepaños):** YOLOv8 entrega la caja de cada fila. Hay categorías de góndola: bebidas frías, comida fresca, bebidas a temperatura ambiente, snacks y fideos instantáneos.
3. **Detección de productos:** cada fila recortada pasa por un **segundo YOLOv8 de una sola clase** que entrega la caja de cada producto. Probaron Deformable DETR y rindió peor.
4. **Reconocimiento del producto:**
   - Compararon EfficientNet-B4, ResNet101 y un modelo híbrido FAN con backbone ViT-B.
   - La predicción es la clase de mayor confianza; **por debajo de un umbral, "desconocido"**.
   - **Pocos ejemplos:** 5 muestras por clase de 471 clases, 3 particiones, 15 épocas de ajuste.
   - **Sin ajuste:** modelos preentrenados con **similitud coseno entre embeddings** de la penúltima capa.
   - Para el desbalance usaron muestreo ponderado y *focal loss* (solo en las CNN).
   - Aumentos: volteos, rotaciones, transformaciones afines y de perspectiva, variación de color y borrado aleatorio.
5. **Productos nuevos:** autoetiquetado con embeddings preentrenados, PCA, optimización bayesiana de parámetros y agrupamiento HDBSCAN, con revisión manual de los grupos. Para productos nuevos proponen ajuste con ~5 imágenes por clase, o emparejamiento sin ajuste con embeddings.
6. **Góndola virtual:**
   - Las detecciones de cada foto se guardan con identificador de imagen, identificador global de fila, caja de la fila y detecciones (etiqueta, posición, caja, confianza).
   - Las filas de varias fotos traslapadas se unen en una "fila global".
   - El orden de las fotos se estima por cuántos productos de cada fila coinciden con el planograma.
7. **Cumplimiento:**
   - **Alineación de secuencias con Needleman–Wunsch**, fila por fila, entre lo esperado (planograma) y lo detectado.
   - El ancho de la fila se divide en segmentos iguales según el número de productos esperados, para aproximar posiciones.
   - Penalizaciones: agotado, producto de más, desconocido, nombre que no coincide y fila equivocada, más la distancia de posición.
   - El agotado también se infiere de huecos grandes entre productos.
   - **Productos apilados del mismo producto cuentan como uno** (por ejemplo, fideos instantáneos).
   - Estados: correcto, ubicación equivocada, fila equivocada, agotado y desconocido.

**Datos:**

| Conjunto | Tamaño | Partición |
|---|---|---|
| Detección de filas | 15.232 imágenes | 12.255 entrenamiento / 2.977 prueba |
| Detección de productos | 99.135 imágenes | 79.122 / 20.013 |
| Reconocimiento | 99.135 imágenes, **471 clases** | Promedio 210 por clase (mediana 165, rango 58–1.917) |

- Las fotos son de 4 tiendas durante 3 días, a distintas horas y ángulos.
- Para clasificación entrenaron con 3 tiendas y probaron con **la cuarta, no vista**.

**Resultados:**

| Tarea | Resultado |
|---|---|
| Detección de filas (YOLOv8 preentrenado) | Precisión 99,23 %, recall 98,93 %, mAP@50 99,41 % |
| **Detección de productos (YOLOv8)** | **Precisión 94,61 %, recall 93,02 %, mAP@50 95,73 %**. Deformable DETR preentrenado: precisión 64,93 % |
| Clasificación (entrenamiento completo) | ResNet101 99,86 %, FAN 99,86 %, EfficientNet-B4 99,70 %; la diferencia del FAN no es significativa |
| **Pocos ejemplos (5 por clase)** | **FAN 98,33 % ± 0,03**; EfficientNet-B4 87,75 % ± 5,68; ResNet101 64,54 % ± 11,39 |
| **Sin ajuste (embeddings)** | **FAN top-1 98,39 %, top-5 99,48 %**; ResNet101 y EfficientNet-B4 también sobre 97 % top-1 |

**Infraestructura:**
- Google Cloud g2-standard-16: 16 vCPU, 64 GB de RAM y una GPU NVIDIA L4.
- **Pruebas de carga:** ~4,9 solicitudes por segundo, con 0,6–0,9 s de latencia por solicitud.
- **TensorRT:** aceleración de 1,5× a 2×. El texto se contradice: la conclusión dice "hasta 1,5×".

**Limitaciones que declaran:**
- No entrenaron ni evaluaron **productos tapados, de espaldas o superpuestos**.
- Usaron modelos clásicos.
- Pocas tiendas, con productos mayormente de frente.
- Deformable DETR rindió mal, lo atribuyen a falta de ajuste de hiperparámetros.
- **No dan resultados cuantitativos del despliegue.**
- **Trabajo futuro:** manejo de oclusión, comparar más modelos, cómputo en el borde, datos sintéticos (NVIDIA Omniverse) e inferencia en paralelo.

> **Corrección al planteamiento.** PLANTEAMIENTO §3.1 atribuía a la detección de productos de este sistema "P=99,2 / R=98,9 / mAP@50=99,4". Esas cifras son de la **detección de filas**. La de productos es **94,6 / 93,0 / 95,7**. Ya se corrigió allá.

#### Otros sistemas y trabajos de cumplimiento

| Trabajo | Qué hace | Grado |
|---|---|---|
| *Applying machine learning and computer vision for Planogram compliance evaluation in retail environments* (revista vietnamita, octubre de 2025) | Detección con YOLO, **agrupamiento DBSCAN** para organizar los productos en el espacio y **algoritmo húngaro** para emparejar la disposición detectada con el planograma y calcular un puntaje de cumplimiento | Solo metadatos |
| Pietrini et al., *Shelf Management: A deep learning-based system for shelf visual monitoring* (Expert Systems with Applications, 2024) | Sistema de monitoreo con reconocimiento de SKU y cumplimiento de planograma; publica su conjunto de datos en GitHub | Solo metadatos |
| *Computer Vision Based Planogram Compliance Evaluation* (Applied Sciences, 2023) | Evaluación de cumplimiento por visión | Revisión anterior |
| Tonioni y Di Stefano, *Product recognition in store shelves as a sub-graph isomorphism problem* (ICIAP 2017) | El reconocimiento como emparejamiento con el planograma; reportan más de 90 % de precisión y recall, por encima de la detección sin restricciones | Revisión anterior |
| Página "Planogram Compliance AI" de Roboflow | Producto comercial | Proveedor; no es investigación |

### 3.2 Detección densa de productos (las caras)

| Fuente | Hallazgo | Grado |
|---|---|---|
| **SKU-110K** (Goldman et al., CVPR 2019) | Referencia de detección en góndolas: 11.743 imágenes, 1,7 millones de cajas, ~147 productos por imagen. **Una sola clase a propósito**: detectar y reconocer son problemas separados. Aporta Soft-IoU y EM-Merger para separar instancias idénticas contiguas donde el NMS falla | Revisión anterior |
| Ou et al. 2025 | YOLOv8 de una clase: mAP@50 95,7 en productos. Deformable DETR, peor sin ajuste fino | Verificada |
| **RF-DETR** (Roboflow) | Detector con backbone **DINOv2**. Tamaños N, S, M y L con **licencia Apache-2.0**; XL y 2XL con licencia PML 1.0. Entrena con formato COCO JSON o YOLO. **Exporta a ONNX y corre en CPU** | Verificada (documentación oficial) |
| Roboflow, "RF-DETR vs. Alternatives" | Dice que RF-DETR mantiene la latencia en escenas densas porque no usa NMS | Proveedor |
| Versiones viejas de RF-DETR en PyPI | Notas de versión con incidencias abiertas que impedían el ajuste fino | Verificada en el buscador; revisar la versión actual |
| YOLO26, D-FINE, DEIM, RT-DETRv3 | Detectores vigentes en 2025–2026 (~48–49 AP en tamaño S; YOLO26 sin NMS) | Revisión anterior |
| Nuestra prueba (YOLO11s SKU-110K, sin ajuste) | Encuentra casi todas las cajas de frente; los mosaicos ayudan de lejos y estorban de cerca | Medida propia |

**Tabla de RF-DETR (documentación oficial, latencia en GPU T4 con TensorRT FP16):**

| Modelo | COCO AP50 | COCO AP50:95 | Latencia (ms) | Parámetros (M) | Resolución | Licencia |
|---|---|---|---|---|---|---|
| RF-DETR-N | 67,6 | 48,4 | 2,3 | 30,5 | 384 | Apache-2.0 |
| RF-DETR-S | 72,1 | 53,0 | 3,5 | 32,1 | 512 | Apache-2.0 |
| RF-DETR-M | 73,6 | 54,7 | 4,4 | 33,7 | 576 | Apache-2.0 |
| RF-DETR-L | 75,1 | 56,5 | 6,8 | 33,9 | 704 | Apache-2.0 |
| RF-DETR-XL | 77,4 | 58,6 | 11,5 | 126,4 | 700 | PML 1.0 |
| RF-DETR-2XL | 78,5 | 60,1 | 17,2 | 126,9 | 880 | PML 1.0 |

**Licencias de lo que usamos hoy:**
- Ultralytics YOLO11: **AGPL-3.0**.
- Pesos del detector de la prueba: licencia "other".
- SKU-110K: conjunto de uso académico.

Sirven para probar y preanotar, no para producción.

### 3.3 Reconocimiento del producto (la identidad)

#### Lindermayr et al., *Efficient Real-World Benchmarking for Practical Fine-Grained Product Identification in Retail Robotics for Picking and Stock Taking* (ICRA 2026) — verificada (ficha)

- **Autores:** Jochen Lindermayr, Florian Jordan, Cagatay Odabasi, Werner Kraus, Richard Bormann y Marco F. Huber.
- **Línea base:** **características congeladas de DINOv3**. El índice se actualiza en minutos, sin reentrenar. Prueban kNN sin entrenamiento y una **cabeza lineal ligera**.
- **Resultados:**
  - La cabeza lineal gana **~11 puntos porcentuales sobre kNN** en el conjunto FineGrainedOCR y queda a **1,9–5,3 puntos** de los modelos entrenados completos.
  - En **IPA-3D1K** (1.000 productos, extendido con escenas reales de góndola con **130 productos casi duplicados**), la recuperación en escenas sintéticas llega a **top-1 90 % y top-2 95 %**.
- **Casi duplicados:** distinguirlos **"sigue siendo difícil"**. Proponen una **señal de riesgo por vecindario** que predice la confusión durante el entrenamiento, y **umbrales de confianza** para un triaje dirigido en la inferencia.
- La ficha no dice si combinan texto u OCR.

#### Ou et al. 2025 — verificada

Ya detallado en §3.1:
- con **5 ejemplos por clase**, 98,33 % (FAN);
- **sin ajuste**, 98,39 % top-1 con similitud coseno de embeddings;
- 471 clases, probando en una tienda no vista.

Las CNN clásicas caen mucho con pocos ejemplos: ResNet101, 64,5 %.

#### Guía de Width.ai, *Image Embedding Models: Which to Use and Why Fine-Tuning Wins in 2026* (Matt Payne, 16 de julio de 2026) — proveedor

- En **RP2K** (más de 500.000 fotos reales de góndola, ~2.400 productos), con vecino más cercano por coseno:
  - **CLIP sin ajuste acierta 41 %**;
  - **ajustado al dominio, 89 % top-1**;
  - Fashion CLIP, 50 %.
- Recomienda **DINOv2-ViT-B/14** (768 dimensiones) para tareas solo de imagen sin ajuste, citando un estudio de Voxel51 con más de 6 millones de imágenes: hasta 93 % con características congeladas.
- Lista también CLIP-ViT-B/32, ResNet-50/101 y MobileNet-V3, este último a 3,94 ms por embedding en la CPU de un Pixel 6.

#### Revisión anterior (PLANTEAMIENTO §3.2–§3.4)

**MIMEX** (28 categorías de producto):

| Enfoque | Exactitud |
|---|---|
| CLIP sin ajuste, con texto | 40–42 % |
| CLIP + descripciones generadas (BLIP2) | 57–62 % |
| Prototipos visuales + kNN (CLIP) | 85–89 % |
| CLIP + DINOv2 + kNN | 87–92 % |
| Prototipos con solo 50 muestras por clase | 89,9 % |

**Otros hallazgos de esa revisión:**
- **Pérdidas basadas en proxies** (ArcFace, Proxy-Anchor, ProxyNCA) por encima de *triplet* o *pair loss* cuando hay mucha similitud entre clases.
- **DINOv3:** +10,9 GAP en recuperación de instancias sobre DINOv2.
- **Reconocimiento con conjunto abierto:** se formula como umbral. El softmax es un mal detector de desconocidos, y la **distancia coseno al prototipo** es el puntaje natural. El umbral se calibra con un conjunto de negativos curado.

#### Modelos de embeddings candidatos

| Modelo | Fecha | Tamaño | Licencia | Grado |
|---|---|---|---|---|
| **DINOv3** (Meta) | Artículo del 13 de agosto de 2025 | ViT-S/16: 21,6 M parámetros, embedding de 384; hay ViT más grandes, un modelo de 7.000 millones y ConvNeXt para dispositivos. Preentrenado con un conjunto de 1.700 millones de imágenes | **"DINOv3 License"**, propia de Meta, con **acceso restringido** en Hugging Face (hay que aceptar términos). **Los términos de uso comercial no se verificaron** | Verificada (ficha de Hugging Face y página de Meta) |
| **SigLIP 2** (Google) | Artículo del 20 de febrero de 2025 | La ficha *base patch16-224* reporta 0,4 B parámetros (incluye la torre de texto); da embeddings de imagen | **Apache-2.0** | Verificada (ficha de Hugging Face) |
| **DINOv2** (Meta) | 2023 | ViT-S/14 a ViT-g | Apache-2.0 | Conocida; revisión anterior |

### 3.4 Lectura de texto (OCR)

No se encontró literatura nueva específica. La evidencia es propia (§1.8 y lista de productos):
- con el original, el OCR lee la variante y la frase de los rieles;
- a 765 px pierde casi todo;
- los empaques de Sensodyne vienen en español, en inglés y bilingües;
- varias palabras se comparten entre productos y marcas, por eso la marca es obligatoria (DC-6);
- las etiquetas de precio tapan el texto en muchas cajas.

RapidOCR y los modelos PP-OCR tienen **licencia Apache-2.0**.

### 3.5 Conteo y modelos de lenguaje con visión (VLM)

| Fuente | Hallazgo | Grado |
|---|---|---|
| **HoloCount: A Holistic Visual Counting Benchmark for MLLMs** (Deng, Qiao y Wan, 7 de julio de 2026) | Taxonomía de tres niveles: conteo semántico, analítico y pruebas de robustez (escenas de alta densidad, sesgos del lenguaje). Evalúan más de 20 modelos; **hasta los mejores se degradan mucho** en razonamiento y en condiciones adversas. La revisión anterior registró, en escenas densas, **20 % de conteo exacto para Qwen3.5-27B y 49 % para Gemini 3.1 Pro, con subconteo sistemático** | Verificada (resumen); cifras por revisión anterior |
| **Your Vision-Language Model Can't Even Count to 20** (Guo, Huang, Shi, Song y Zhang, 6 de octubre de 2025) | VLMCountBench, con figuras geométricas: los VLM cuentan bien con un solo tipo de forma y **fallan mucho al combinar varios tipos** | Verificada (resumen) |
| CAPTURE (ICCV 2025) | Razonamiento espacial de los VLM con objetos tapados | Revisión anterior |
| **Count Anything at Any Granularity** (Liu, Wu y Xie, 11 de mayo de 2026) | Define el conteo en varios niveles de granularidad (de identidad a concepto) con ejemplos visuales y texto. Presenta el conjunto KubriCount y el modelo HieraCount. Los MLLM y los contadores especializados muestran **fallas graves para seguir instrucciones finas** | Verificada (resumen); sin cifras |
| MixCount (mayo de 2026) | Conjunto para conteo con vocabulario abierto | Solo metadatos |
| CountGD (2024) | Conteo multimodal de mundo abierto | Revisión anterior |
| SAM 3, conteo | Un agregador atribuye a SAM 3 **93,8 % en CountBench** (MAE 0,12) y 86,2 % en PixMo-Count. CountBench tiene imágenes de **2 a 10 objetos**, no góndolas densas | Segunda mano |

**Conclusión del subproblema:** se mantiene la decisión de **no usar un VLM para contar**. Los contadores por ejemplo (CountGD, SAM 3, HieraCount) no se han probado en góndolas densas con productos casi idénticos.

### 3.6 Detección por concepto, por ejemplo o con vocabulario abierto

| Fuente | Hallazgo | Grado |
|---|---|---|
| **SAM 3: Segment Anything with Concepts** (Carion, Gustafson, Hu, Debnath, Hu y 33 autores más, incluidos Dollár, Ravi y Feichtenhofer; 20 de noviembre de 2025, revisado el 28 de marzo de 2026) | Modelo unificado que detecta, segmenta y sigue objetos en imagen y video a partir de **conceptos**: frases nominales cortas, **ejemplos de imagen** o ambos. Es la tarea *Promptable Concept Segmentation*: devuelve máscara e identidad de todas las instancias. Motor de datos con **4 millones de etiquetas de concepto**, con negativos difíciles. Dicen **duplicar la exactitud** de los sistemas previos en imagen y video. Código y el benchmark SA-Co liberados; la licencia del modelo no se revisó | Verificada (resumen) |
| **YOLOE: Real-Time Seeing Anything** (Wang, Liu, Chen, Lin, Han y Ding; 10 de marzo de 2025, ICCV 2025) | Detección y segmentación con tres modos: **texto** (RepRTA), **prompt visual** (SAVPE, con una imagen de referencia y una máscara: detección *one-shot*) y **sin prompt** (LRPC). En LVIS, YOLOE-v8-S supera a YOLO-Worldv2-S por 3,5 AP, con 3 veces menos costo de entrenamiento y 1,4 veces más rápido. Con vocabulario cerrado no agrega costo de inferencia. Código en `THU-MIG/yoloe` | Verificada (resumen) |
| T-Rex2, OWLv2, DINO-X | Detección por ejemplo o vocabulario abierto, útil para arrancar la anotación | Revisión anterior |
| NVIDIA, *few-shot product recognition* | App de referencia: detector + modelo de embeddings + base vectorial. Se ofrece tal cual y sin soporte | Verificada en el buscador |

**Conclusión del subproblema:** **para preanotar y como línea base**, no como núcleo. Ninguno se ha probado en góndolas densas.

### 3.7 Geometría y alineación con el planograma

| Fuente | Hallazgo | Grado |
|---|---|---|
| Ou et al. 2025 | **Needleman–Wunsch por fila**, con penalizaciones por tipo de error; apilados del mismo producto = uno; agotado por huecos; unión de fotos | Verificada |
| Artículo vietnamita 2025 | DBSCAN para agrupar y **algoritmo húngaro** para emparejar con el planograma | Solo metadatos |
| Tonioni y Di Stefano 2017 | Reconocimiento como **isomorfismo de subgrafos** con el planograma | Revisión anterior |
| ShelfRectNet (2025) | Homografía con 4 puntos sobre ConvNeXt-Nano: error medio de esquina de 1,298 px; conjunto de 11.423 imágenes reales | Revisión anterior |
| Deep Hough Transform (VISAPP 2026) | Detección de líneas de anaquel | Revisión anterior |

### 3.8 Datos sintéticos

| Fuente | Hallazgo | Grado |
|---|---|---|
| SPS8k | 16.224 imágenes sintéticas, ~2 millones de cajas y 8.112 productos, renderizadas en Blender. La síntesis consciente de la estructura da **+10–15 % de mAP** sobre la aleatorización de dominio | Revisión anterior |
| Ou et al. 2025 | Lo dejan como trabajo futuro (NVIDIA Omniverse) | Verificada |

Con 33 productos y fotos reales de campaña, los sintéticos quedan como refuerzo opcional para casos raros.

---

## 4. Qué aplica a nuestro caso

| Hallazgo | Implicación para Riel | Decisión |
|---|---|---|
| 7-Eleven, desplegado: filas → detector de una clase → embeddings o clasificador → Needleman–Wunsch | **Nuestra arquitectura está validada en producción** | Se mantiene detectar → identificar → alinear → reglas |
| 98 % con 5 ejemplos por clase y 98 % sin ajuste, con 471 clases y una tienda no vista | Con 33 productos, una galería de pocas fotos por apariencia debería bastar para **la mayoría** de las cajas | Galería de apariencias desde las fotos de campaña (≥ 5, ideal 20 por apariencia) |
| Sus límites: oclusión, productos de lado, pocas tiendas | Nuestros casos difíciles (vidrio, precios, apilados, ángulo) **no están resueltos por la literatura** | Protocolo de captura, umbral "no visible" o "desconocido", revisión del auditor |
| DINOv3 congelado + cabeza lineal: +11 puntos sobre kNN; casi duplicados difíciles | Empezar con kNN y pasar a cabeza lineal cuando haya recortes. **Los casi duplicados se resuelven con otra señal** | El OCR decide en los pares de la lista (§1.6); triaje por riesgo de confusión |
| CLIP sin ajuste 41 % frente a ajustado 89 % (proveedor); MIMEX: texto sin ajuste 40 % | Los modelos de texto e imagen sin ajuste no bastan para productos finos | Embeddings visuales (DINOv3, DINOv2, SigLIP2), comparados en E1; ajuste cuando haya datos |
| Los VLM fallan el conteo exacto en escenas densas | Se mantiene | Ningún VLM cuenta |
| SAM 3 y YOLOE sin prueba en góndolas | No se apuesta el núcleo | Preanotación y línea base |
| RF-DETR Apache-2.0 (N–L), con exportación a ONNX y CPU | Hay un detector con licencia limpia para producción | Comparar RF-DETR con un YOLO entrenado por nosotros en E3 |
| Needleman–Wunsch con penalizaciones; apilados = uno | Coincide con el motor previsto (columnas) | Se confirma |
| Deformable DETR peor que YOLO sin ajuste | Los DETR necesitan ajuste cuidadoso | En E3, ajustar hiperparámetros antes de descartar |
| Sintéticos solo como futuro | Con fotos reales alcanza | Sintéticos solo si faltan casos |

---

## 5. Solución recomendada

**Detectar → identificar → alinear → aplicar reglas**, en cinco piezas que se miden por separado.

### 5.1 Pieza 1 · Zona

- **Entrada:** la foto original orientada (EXIF más un chequeo por contenido), con los rostros desenfocados.
- **Método:**
  - un **detector pequeño de rieles** con tres clases: riel Haleon, riel de la competencia y señalización de la droguería;
  - **OCR de la frase del riel** contra el catálogo de frases (MODELO §2.4), comparando sin espacios y por fragmentos;
  - la **base o tira de Today** como clase propia;
  - la **zona Haleon** es el tramo del riel por el alto del entrepaño.
- **Salida:** zonas con su tipo de entrepaño, o **"zona no encontrada"**.
- **Por qué:** el OCR leyó 29/29 rieles sin entrenar. El detector evita tomar como riel un aviso de mostrador con la misma frase (DC-13).
- **Entrenamiento:** ~100 fotos con rieles anotados, incluidos los negativos (competencia, señalización, avisos).

### 5.2 Pieza 2 · Caras

- **Método:** detector de **una sola clase** ajustado con nuestras cajas. Los **mosaicos son adaptativos**: una pasada completa, se mide el alto típico de las cajas, y solo se divide la foto si salen pequeñas.
- **Modelos:**
  - **hoy:** YOLO11s de SKU-110K, solo para **preanotar**;
  - **producción:** RF-DETR (N–L, Apache-2.0) o un YOLO entrenado por nosotros. Se elige el de mejor recall en nuestras fotos (E3), considerando la licencia.
- **Por qué:** 7-Eleven logra 95,7 mAP@50 con una sola clase, y nuestra prueba muestra que el detector genérico ya encuentra casi todas las cajas de frente.
- **Entrenamiento:** ~50 fotos anotadas al inicio, unas 2.500–5.000 cajas.

### 5.3 Pieza 3 · Identidad

- **Método:**
  - **galería de apariencias** con embeddings **congelados**;
  - **kNN** por similitud coseno;
  - cuando haya ~20 recortes por producto, una **cabeza lineal** encima de los embeddings;
  - **fusión con OCR por reglas:**
    - la marca es obligatoria;
    - si el texto es legible y compatible con la marca, decide entre los casi duplicados;
    - si falta, decide la apariencia y se marca la duda;
  - **umbral** sobre la distancia: "desconocido", "otro Haleon" o "no Haleon", calibrado con los confusores de la lista.
- **Modelos a comparar en E1:** **DINOv3 ViT-S/16** (revisar su licencia antes de producción), **DINOv2 ViT-S/14** y **SigLIP2** (los dos Apache-2.0).
- **Resultado de E1 (2026-10-22): se elige SigLIP2 base.** DINOv2 quedó muy por debajo y DINOv3 está pendiente por su acceso restringido. El texto no pisa al embedding (E2). Ver [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §2.
- **Por qué:**
  - 98 % con 5 ejemplos por clase en 7-Eleven;
  - la cabeza lineal gana ~11 puntos sobre kNN en ICRA 2026;
  - el texto resuelve Max / Gripa Max, Rápida Acción / Avanzado y N2 / N2C, que la apariencia sola confunde;
  - la galería se actualiza sin reentrenar cuando cambia un empaque (por ejemplo, "Nueva imagen" de Today).
- **Costo en CPU:** un ViT-S por recorte toma décimas de segundo. Con ~80 recortes por foto son segundos, que se suman a los ~7 s ya medidos. Se mide en E1.

### 5.4 Pieza 4 · Estructura y orden

- **Método:**
  - geometría sobre la zona rectificada desde el riel: columnas, apilados, parados y fondo;
  - **Needleman–Wunsch por entrepaño** contra la secuencia del planograma, solo para **orden, diferencias y desempate** entre candidatos cercanos;
  - el planograma nunca cambia el grupo de una caja identificada con seguridad (PLANTEAMIENTO §4.1.3).
- **Por qué:** es lo que usa 7-Eleven, que además trata un apilado del mismo producto como una columna.

### 5.5 Pieza 5 · Reglas y revisión

- **Método:**
  - el motor de reglas de `web/src/domain`, ampliado con Cuidado Oral (por caras) y Today (completa o alerta);
  - redacción determinista de novedades y accionables;
  - pantalla de revisión con **triaje por riesgo de confusión**: primero lo que el modelo duda o lo que cae en pares casi duplicados.
- **Por qué:** el auditor decide. ICRA 2026 propone justamente usar umbrales y una señal de riesgo para dirigir la revisión.

### 5.6 Alternativas consideradas

| Alternativa | Estado | Razón |
|---|---|---|
| **Detector multiclase de punta a punta** (YOLO o RF-DETR con 33 clases) | **Línea base en E3** | Más simple de operar y rápido. Pero obliga a reentrenar con cada empaque nuevo, no rechaza bien lo desconocido y necesita muchas cajas de los productos raros |
| VLM que cuenta (Qwen, Gemini, Claude, GPT) | **Descartado como contador** | Conteo exacto pobre en escenas densas (HoloCount, VLMCountBench). Se permite como asistente que explica |
| CLIP sin ajuste con texto | Descartado | 40–42 % (MIMEX) y 41 % (RP2K, proveedor) |
| SAM 3, YOLOE, T-Rex2 o CountGD como núcleo | **En reserva** (preanotación y línea base) | Sin pruebas en góndolas densas con casi duplicados |
| Rieles por emparejamiento de plantilla (SuperPoint + LightGlue) | **Reemplazado** (decisión del 2026-10-02, cambiada en v7–v8) | El OCR de la frase más un detector resultó más simple y ya funciona; la plantilla sirve de respaldo para rectificar |
| Clasificador softmax cerrado | Solo como cabeza sobre embeddings | El rechazo de desconocidos debe ser por distancia (PLANTEAMIENTO §3.4) |
| Datos sintéticos como base | En reserva | Hay fotos reales; solo para casos raros |
| API de Claude como analista | Preparado, inactivo | Costo por foto (MODELO §13) |

---

## 6. Experimentos

> **Estado (2026-10-22):**
> - **E1 corrido:** pasa con SigLIP2 (grupo 98,5 %, producto 95,2 %, AUROC 0,992 frente a no Haleon, sin entrenar).
> - **E2 no pasa:** el texto no mejora la identidad cuando el embedding es bueno.
> - **E3 preliminar:** el detector encuentra el 97,4 % de las cajas Haleon (techo).
>
> Detalle, criterios y análisis de errores en [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md).

| ID | Pregunta | Datos | Procedimiento | Métrica y criterio | Dónde |
|---|---|---|---|---|---|
| **E1** | ¿Qué tan bien se identifica el producto **sin entrenar**? | Recortes de las 36 fotos de octubre | (1) El detector de §1.8 propone cajas. (2) Se etiqueta cada recorte con los códigos de la lista: producto, `G:grupo` si no se distingue, `NH` (no Haleon) o `UNK`. (3) Se separa en galería y prueba **por droguería** (fotos tomadas en la misma visita van juntas). (4) Galería de 5 recortes por apariencia. (5) kNN coseno con DINOv3 ViT-S/16, DINOv2 ViT-S/14 y SigLIP2 | Exactitud top-1 por producto y por grupo; curva de abstención; errores en los pares casi duplicados; tiempo por recorte en CPU. **Se elige el modelo de mejor exactitud de grupo con abstención ≤ 20 %** | CPU, ya |
| E2 | ¿Cuánto arregla el OCR? | Los mismos recortes | Fusión por reglas (marca obligatoria; la variante decide entre casi duplicados) | Errores en los pares de la lista antes y después. **Seguir si la fusión arregla la mayoría** | CPU |
| E3 | ¿Qué detector de caras usar? | ~50 fotos de la campaña anotadas con cajas | SKU-110K sin ajuste, frente a RF-DETR (N–L) y YOLO ajustados; política de mosaicos; multiclase como línea base | Recall con IoU 0,5 por tipo de mueble. **≥ 92 %**; preferir licencia Apache | GPU |
| E4 | ¿Se separan los rieles de los avisos? | ~100 fotos con rieles y negativos | Detector de 3 clases más OCR | Recall de rieles ≥ 95 %; **0 avisos tomados por riel** | GPU |
| E5 | ¿Coincide el dictamen? | Fotos del programa, con conteo manual del auditor | Cadena completa | **Coincidencia del cumple / no cumple ≥ 90 %** (MVP) | CPU |

**Qué hace falta para E1:**
- etiquetar los recortes, en el chat o por el usuario;
- instalar PyTorch para CPU en `ml/.venv`;
- aceptar los términos de DINOv3 en Hugging Face, por su acceso restringido.

---

## 7. Licencias

| Componente | Licencia | Uso en producción | Acción |
|---|---|---|---|
| Ultralytics YOLO (11, 26) | AGPL-3.0 | Exige liberar el código o comprar licencia comercial | Usar solo para probar, o elegir RF-DETR |
| Pesos YOLO11 SKU-110K (Hugging Face, chistopat) | "other" | No claro | Solo preanotación |
| Conjunto SKU-110K | Uso académico | No | No entrenar el modelo de producción con él sin revisar |
| **RF-DETR N–L** | **Apache-2.0** | Sí | Candidato principal para producción |
| RF-DETR XL y 2XL | PML 1.0 | Revisar | Evitar |
| **DINOv3** | DINOv3 License (Meta), acceso restringido | **Por verificar** | Leer la licencia antes de producción; si no sirve, DINOv2 o SigLIP2 |
| **DINOv2** | Apache-2.0 | Sí | Alternativa |
| **SigLIP 2** | Apache-2.0 | Sí | Alternativa |
| RapidOCR / PP-OCR | Apache-2.0 | Sí | En uso |
| SAM 3 | Liberado por Meta; licencia no revisada | Por verificar | Solo preanotación |
| YOLOE | Artículo CC BY 4.0; código sin revisar | Por verificar | Solo pruebas |

---

## 8. Riesgos y preguntas abiertas

| Riesgo | Mitigación |
|---|---|
| La literatura no resuelve oclusión, vidrio ni productos de lado | Protocolo de captura, "no visible" y "desconocido" por umbral, revisión del auditor |
| Casi duplicados (Max / Gripa Max, Rápida Acción / Avanzado, Dexex / Today) | OCR con marca obligatoria; triaje por riesgo de confusión; medir en E1 y E2 |
| Licencia de DINOv3 incompatible | DINOv2 o SigLIP2, comparados en E1 |
| Pocas fotos del programa para evaluar el dictamen | Campaña de captura; auditor que cuenta a mano las fotos de prueba |
| Un solo teléfono en los datos | Incluir otros teléfonos en la campaña; aumentos de color y ruido |
| Sesgo de automatización del auditor | Auditoría ciega periódica (PLANTEAMIENTO §4.2) |

**Preguntas que siguen abiertas** (dependen del plan o de Haleon):
- el exhibidor Haleon de piso;
- Corega parada;
- GM y DG como uno o dos productos;
- D4, D6 y D7;
- la fórmula del puntaje y si el orden puntúa;
- la lista oficial del portafolio Haleon en Colombia;
- la liquidación de agosto llenada (verdad de campo).

---

## 9. Referencias

**Verificadas en esta investigación:**
1. Ou et al., *Real-time retail planogram compliance application using computer vision and virtual shelves*, Scientific Reports, 2025. DOI [10.1038/s41598-025-27773-5](https://doi.org/10.1038/s41598-025-27773-5). Preprint: <https://assets-eu.researchsquare.com/files/rs-7463367/v1/b6b8ee24864039ffd9bffdd1.html>. Ficha DOAJ: <https://doaj.org/article/ab8a602260bc47d2a15fbdffb8eb2507>.
2. Lindermayr, Jordan, Odabasi, Kraus, Bormann y Huber, *Efficient Real-World Benchmarking for Practical Fine-Grained Product Identification in Retail Robotics for Picking and Stock Taking*, ICRA 2026. <https://paperswithcode.co/paper/95338>.
3. Carion et al., *SAM 3: Segment Anything with Concepts*, arXiv:2511.16719, 2025 (rev. 2026). <https://arxiv.org/abs/2511.16719>.
4. Wang, Liu, Chen, Lin, Han y Ding, *YOLOE: Real-Time Seeing Anything*, ICCV 2025, arXiv:2503.07465. <https://arxiv.org/abs/2503.07465>. Código: <https://github.com/THU-MIG/yoloe>.
5. Guo, Huang, Shi, Song y Zhang, *Your Vision-Language Model Can't Even Count to 20: Exposing the Failures of VLMs in Compositional Counting*, arXiv:2510.04401, 2025. <https://arxiv.org/abs/2510.04401>.
6. Deng, Qiao y Wan, *HoloCount: A Holistic Visual Counting Benchmark for MLLMs*, arXiv:2607.06420, 2026. <https://arxiv.org/abs/2607.06420>.
7. Liu, Wu y Xie, *Count Anything at Any Granularity*, arXiv:2605.10887, 2026. <https://arxiv.org/abs/2605.10887>.
8. RF-DETR, documentación oficial (modelos, licencias, exportación). <https://rfdetr.roboflow.com/latest/>.
9. DINOv3: página de Meta <https://ai.meta.com/research/dinov3/>; ficha de ViT-S/16 <https://huggingface.co/facebook/dinov3-vits16-pretrain-lvd1689m>; código <https://github.com/facebookresearch/dinov3>.
10. SigLIP 2, ficha de modelo (Apache-2.0). <https://huggingface.co/google/siglip2-base-patch16-224>.
11. Payne, *Image Embedding Models: Which to Use and Why Fine-Tuning Wins in 2026*, Width.ai, 16 de julio de 2026 (proveedor). <https://www.width.ai/post/image-embedding-models>.

**Solo metadatos (no se pudo abrir el texto):**

12. *Applying machine learning and computer vision for Planogram compliance evaluation in retail environments*, revista vietnamita, octubre de 2025. <https://vjol.info.vn/jslhu/en/article/view/120026>.
13. Pietrini et al., *Shelf Management: A deep learning-based system for shelf visual monitoring*, Expert Systems with Applications, 2024. <https://iris.univpm.it/retrieve/82ff3f72-911d-492f-9726-bac1fe1b9c41/1-s2.0-S0957417424015021-main.pdf>.
14. *The MixCount Dataset: Bridging the Data Gap for Open-Vocabulary Object Counting*, arXiv:2605.18063, 2026. <https://arxiv.org/pdf/2605.18063>.
15. NVIDIA, *Smart self checkout / few-shot product recognition*. <https://docs.nvidia.com/mms/text/Smart_self_checkout_Overview.html>.

**Proveedores (contexto, no evidencia):**

16. Roboflow, *RF-DETR vs. Alternatives*. <https://blog.roboflow.com/rf-detr-vs-alternatives/>; *Retail Object Detection*. <https://blog.roboflow.com/retail-object-detection/>; *Planogram Compliance AI*. <https://roboflow.com/ai/planogram-compliance>.
17. Labellerr, *Accelerate Retail Product Recognition Annotations Using SAM*. <https://labellerr.com/blog/accelerate-retail-product-recognition-annotations-with-labellerr>.
18. gradually.ai, ficha de SAM 3 (cifras de conteo de segunda mano). <https://www.gradually.ai/en/ai-models/sam-3/>.

**De la revisión anterior (PLANTEAMIENTO §3.7):**

19. Goldman et al., *Precise Detection in Densely Packed Scenes* (SKU-110K), CVPR 2019. <https://arxiv.org/pdf/1904.00853>.
20. Tonioni y Di Stefano, *Product recognition in store shelves as a sub-graph isomorphism problem*, ICIAP 2017. <https://alessiotonioni.github.io/publication/planogram>.
21. *Computer Vision Based Planogram Compliance Evaluation*, Applied Sciences, 2023. <https://www.mdpi.com/2076-3417/13/18/10145>.
22. *Fine-grained Retail Product Discrimination with Zero-shot VLMs* (MIMEX). <https://arxiv.org/html/2409.14963v1>.
23. *Proxy-Based Metric-Learning for Large-Scale SKU Recognition*. <https://link.springer.com/chapter/10.1007/978-3-032-29909-3_33>.
24. RetailKLIP. <https://arxiv.org/pdf/2312.10282>.
25. *Visual Product Search Benchmark*. <https://arxiv.org/pdf/2603.17186>.
26. *A Survey on Open Set Recognition*. <https://arxiv.org/html/2109.00893>.
27. RP2K <https://arxiv.org/abs/2006.12634> · Products-10K <https://arxiv.org/pdf/2008.10545>.
28. *Domain-Adaptive Data Synthesis* (SPS8k). <https://link.springer.com/chapter/10.1007/978-3-031-44237-7_23>.
29. *Co-Training Semi-Supervised* para retail denso. <https://arxiv.org/abs/2509.09750>.
30. ShelfRectNet. <https://arxiv.org/abs/2511.20335>.
31. *Retail Shelf Monitoring* con Deep Hough Transform, VISAPP 2026. <https://www.scitepress.org/Papers/2026/143457/143457.pdf>.
32. CAPTURE, ICCV 2025. <https://openaccess.thecvf.com/content/ICCV2025/papers/Pothiraj_CAPTURE_Evaluating_Spatial_Reasoning_in_Vision_Language_Models_via_Occluded_ICCV_2025_paper.pdf>.
33. CountGD. <https://arxiv.org/html/2407.04619>.
34. T-Rex2. <https://arxiv.org/pdf/2403.14610>.
35. LightGlue, ICCV 2023. <https://arxiv.org/pdf/2306.13643> · RoMa v2 <https://arxiv.org/pdf/2511.15706>.
36. Roboflow, *Best Object Detection Models 2026*. <https://blog.roboflow.com/best-object-detection-models/>.
