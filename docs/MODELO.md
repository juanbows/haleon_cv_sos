# Construcción y analítica del modelo — Riel · Plan Victoria

**Estado:** Propuesta. Sin entrenar. Hay código de prueba (§12) y de anotación (§14), sin modelos propios.
**Versión:** 2.4 (2026-10-21). Herramienta de anotación de la fase M0: preanotación, propagación por apariencia y Label Studio (§14). Primera evidencia sobre el reconocimiento con DINOv2 congelado (§14.2). El equipo de entrenamiento tiene una RTX 4060 (§6.1).

**Qué cambió frente a la versión 1:**
- Se rehízo después de revisar **36 fotos de captura propia**, tomadas con teléfono entre el 2 y el 10 de octubre de 2026.
- Las fotos de agosto (§2.9 del planteamiento) eran **solo ejemplos del formato**: **no se usan para entrenar**.
- Las fotos de entrenamiento se van a capturar desde cero.

**Se apoya en:** [PLANTEAMIENTO.md](PLANTEAMIENTO.md), en particular:
- §2.8 Plan Victoria, incluido §2.8.10 Cuidado Oral y Today;
- §2.9 el formato de liquidación;
- §4 arquitectura;
- §4.2 análisis de fallas.

Las fotos están en `mock de fotos/`, separadas en `programa/` y `fuera-del-programa/` (§2.1). Se versionan desde el 2026-10-21, porque el repositorio es privado. Este documento no nombra droguerías, personas ni direcciones.

---

## 0. Resumen

**La tesis cambió.** Con fotos originales de 9 a 12 MP, **la resolución deja de ser el cuello de botella**.
- Se leen las variantes en las cajas:
  - Ultra, Max, Gripa Max, Espalda y Cuello, Children;
  - Niños 2+ / 7+, Bebés 1-24;
  - en Today, Lubricado y Punto G.
- Esto se cumple incluso a través del vidrio de una vitrina.
- El SKU es alcanzable.

Ahora los problemas son de **escena**:
- **Encontrar la zona Haleon** dentro de una foto general de la droguería.
- **Vidrio, reflejos y rejas.**
- **Rieles que no coinciden** con lo que tienen encima.
- **Oclusiones:** etiquetas de precio, tiras colgantes, personas.
- La **variedad de muebles**.

Por eso la palanca más barata no es el modelo sino un **protocolo de captura**.

| # | Decisión | Por qué |
|---|---|---|
| 1 | **Protocolo de captura antes que modelo.** Una foto frontal por zona Haleon, con el riel completo, en archivo original | La mitad de las fotos de prueba no muestra ninguna zona Haleon con riel, y casi la mitad está tras vidrio (§2) |
| 2 | **El archivo original entra al sistema.** Por WhatsApp, se envía como **documento**, no como foto | Con el original hay ~20 px/cm. Enviada como foto, WhatsApp la comprime y le quita el EXIF; con el formulario de agosto quedaba en ~5 px/cm |
| 3 | **Reconocimiento a nivel SKU**, combinando apariencia y OCR. El grupo sale del SKU y la abstención queda para lo que de verdad no se ve | El texto de variante es legible y separa los pares que cambian el grupo (Gripa frente a Gripa Max, Niños frente a adultos) |
| 4 | **Zona = tramo del riel, y el riel se reconoce por su texto** | Los textos de los rieles son grandes y distintos por tipo (§2.4) |
| 5 | **El contenido se clasifica sin suponer que coincide con el riel** | Hay rieles con productos de otro grupo encima (§2.3) |
| 6 | **Tres ramas por sección**: OTC, Cuidado Oral y Today | Así se liquida, y cada una tiene un mueble distinto |
| 7 | **Datos: una campaña de captura propia, diseñada**, más una galería de producto | No hay histórico utilizable para entrenar |
| 8 | **Privacidad al ingerir:** desenfocar rostros y descartar la marca de agua | Hay personas en 3 de las 36 fotos |
| 9 | **La métrica que decide** es la coincidencia del cumple / no cumple por grupo con el auditor, y el tiempo ahorrado | Igual que en el planteamiento (§8) |
| 10 | **CPU para analizar e inferir en este equipo; GPU en otro equipo para entrenar** (decidido por el usuario) | Con este volumen la CPU alcanza; la GPU solo hace falta para entrenar (§6.1) |

---

## 1. Qué tiene que producir

### 1.1 Contrato de salida por medición (PDV y mes)

| Sección | Lo que entrega el sistema | Columna de la liquidación que alimenta |
|---|---|---|
| **OTC** | Por entrepaño: tipo de riel, caras válidas por SKU y por grupo, mínimo, cumple / no cumple, diferencias con el planograma, intrusos, partes no visibles | **Novedad OTC**, OTC, total entrepaños |
| **Cuidado Oral** | Caras de Sensodyne y de Corega, opción del plan que aplica, cumple / no cumple | **Novedad Cuidado Oral**, SDY |
| **Today** | Referencias presentes y si la exhibición está completa. **Si no, solo alerta** | **Novedad Today**, TODAY |
| **Medición** | Puntaje propuesto, **accionables** ("agregar 1 cara de Gripa Max en antigripales"), evidencia (recortes), dudas para el auditor | **Novedad final**, **Accionable**, **KPI entrepaños** |
| **Captura** | Fecha, hora y GPS (EXIF, si la cámara tiene la ubicación activa), orientación, px/cm, nitidez, reflejos, duplicados, si es el archivo original | Validez de la evidencia |

El KPI de ventas sale de Copidrogas y AXA (§2.9.2), no del modelo. El sistema puede mostrarlo al lado para que la liquidación salga completa.

### 1.2 Qué decide quién

| Lo decide el modelo | Lo decide el motor de reglas | Lo decide el auditor |
|---|---|---|
| Dónde está cada riel, caja y zona; qué SKU y grupo es cada caja; con qué confianza | Qué caras cuentan (apilados, parados, cubos), mínimos, cumple / no cumple, puntaje, accionables | Lo marcado con duda, las reglas de criterio, los intrusos y la firma |

---

## 2. Lo que muestran las fotos de captura (36, octubre de 2026)

### 2.1 Inventario

| Aspecto | Hallazgo |
|---|---|
| **Equipo** | Un solo teléfono: Samsung Galaxy A05, cámara principal con gran angular (22 mm equivalentes) |
| **Resolución** | 34 originales de 9,4 MP (2296 × 4080, formato 9:16) o 12,5 MP (3060 × 4080, 3:4); una está recortada |
| **Fotos degradadas** | 1 **captura de pantalla de la galería** (720 × 1600, con franjas negras) y 1 de una **app de sello** (1020 × 765, con dirección y GPS impresos: el mismo formato de agosto) |
| **Formatos** | 25 JPEG y 11 **HEIC**. El navegador no muestra HEIC (salvo Safari): hay que convertirlo en el servidor |
| **Metadatos** | EXIF con fecha y hora en todas las originales; **ninguna trae GPS** (la ubicación de la cámara está apagada) |
| **Marca de agua** | 9 con la fecha impresa por la cámara, abajo a la izquierda. En una tapa el riel de Sensodyne |
| **Orientación** | El EXIF corrige casi todas. **1 foto está de cabeza aunque el EXIF dice que no** |
| **Nitidez** | 2 visiblemente movidas |

**Qué muestran:**

| Contenido | Fotos |
|---|---|
| **OTC con rieles Haleon** (góndola de pared, exhibidor de piso, exhibidor Haleon con cabezote) | 8 |
| OTC o analgésicos **sin riel Haleon** (vitrina de mostrador, estante con la señalización de la droguería) | 5 |
| **Cuidado Oral con riel Sensodyne** | 3 |
| Cuidado Oral **sin riel** (Sensodyne y Corega en vitrinas, junto a Colgate) | 10 |
| **Today** (base exhibidora y tira "Nueva imagen" dentro de vitrinas) | 2 |
| Otras: vitaminas, Scott y Centrum **fuera de riel**, sin productos Haleon | 8 |

**Cómo llegaron.** 34 de las 36 conservan resolución completa y EXIF: se enviaron como **archivo**, y así WhatsApp no las toca. Las 2 degradadas son una captura de pantalla y una foto de la app de sello.

**Clasificación ilustrativa (2026-10-13).** El usuario confirmó que el lote mezcla droguerías del programa con otras que no lo están, que servirán para entrenar la detección de productos.

Este lote **no es el de entrenamiento**: era para ver cómo son las fotos y qué hay que pulir. El usuario entregará más adelante las fotos definitivas, ya separadas. La separación provisional quedó así:

| Carpeta | Fotos | Criterio |
|---|---|---|
| `programa/` | 16 | Muestran material Haleon del plan: rieles, exhibidor Haleon o exhibición de Today. Incluye 3 tomadas en la **misma droguería** minutos antes o después de otra que sí lo muestra |
| `fuera-del-programa/` | 20 | Sin material del plan: vitrinas y estantes con productos Haleon sueltos, la señalización de la droguería u otras secciones |

Hay 3 dudosas que el usuario debe confirmar. Las tres quedaron en `fuera-del-programa/`:
- la foto de la app de sello (formato del formulario de campo, sin riel);
- una vitrina con exhibidor de mostrador de AdviTabs y una tira de Today en gancho;
- una vitrina de Cuidado Oral tomada 12 minutos después de una góndola del programa.

**Para qué sirve cada carpeta:**
- **Ambas** entrenan la detección de caras, el reconocimiento de producto y el rechazo de no Haleon.
- Solo **`programa/`** sirve para evaluar la zona, el dictamen y las novedades.
- Las fotos de `fuera-del-programa/` son además **negativos de zona**: el sistema debe responder "zona no encontrada".

### 2.2 Resolución: lo que cambia con el original

| | Formato de agosto (formulario) | Captura original (octubre) |
|---|---|---|
| Lado mayor | ~765 px | 4080 px |
| Densidad en cajas* | ~5 px/cm | **~18 px/cm** (vitrina de lejos) a **~25 px/cm** (góndola de frente) |
| Qué se lee | Marca y color | **Variante**: Ultra, Max, Gripa Max, Fem, Espalda y Cuello, Children, 2+, 7+, 1-24, Forte, ActivGel; en Today, el nombre de la referencia |

\*Estimado con el ancho de las cajas de Advil, suponiendo unos 10 cm por caja.

**Consecuencia:** basta con **una foto por góndola completa**, a ~1,5 m. No hacen falta tomas de cerca por entrepaño (hay una en el lote, y se ve muy bien). Pero solo si **el archivo original llega al sistema**. Si pasa por WhatsApp, por la plataforma de formularios o por una captura de pantalla, se vuelve a los 5 px/cm de agosto.

### 2.3 Limitaciones reales

| Limitación | Cuántas de 36 | Qué le hace al modelo | Mitigación |
|---|---|---|---|
| **No aparece ninguna zona Haleon con riel** (foto general, vitrina sin riel, otra sección) | ~18 | No hay zona asignada que medir; si se busca "Haleon en cualquier parte", se cuentan productos que no deben contar | **Protocolo**: una foto por zona. El modelo dice "zona no encontrada" en lugar de adivinar |
| **Vidrio delante** (vitrina de mostrador, puertas) | ~15 | Reflejos de la calle, de luces y de quien toma la foto; contraste bajo; cajas duplicadas por reflejo | Abrir la vitrina o inclinarse un poco; aumentos de reflejo al entrenar; detección de reflejos en el paso de calidad |
| **Rejas o barrotes** delante del mueble | 1 | Cortan las cajas en tiras | Pedir otra toma; marcar "no visible" |
| **El riel no coincide con lo que tiene encima** (Scott sobre el riel de Gripa Max, Advil sobre el de Dolex) | 1 clara, otras parciales | Si el modelo supone que la zona del riel Dolex tiene Dolex, cuenta mal | Clasificar cada caja de forma independiente. El tipo de riel ubica el entrepaño del planograma; el contenido se mide aparte |
| **Rieles de la competencia y señalización de la droguería** (Bayer+, Colgate "sensibilidad 2X", carteles "OTC", "Analgésicos", "Vitaminas") | ~12 | Se confunden con rieles Haleon | Incluirlos como **negativos** del detector de rieles; el OCR del texto del riel los descarta |
| **Etiquetas de precio** sobre el nombre (Today, Centrum, vitaminas) | Frecuente | Tapan justo el texto que separa la variante | Fusionar apariencia y OCR. Si falta el texto, decide la apariencia y se marca la duda |
| **Tiras colgantes y ganchos** (pilas, cepillos, productos colgados) delante de la góndola | 3 | Tapan columnas laterales | "No visible", nunca "ausente" |
| **Personas** (clientes, dependiente, reflejo de quien toma la foto) | 3 | Privacidad (Ley 1581) y oclusión | Desenfocar rostros al ingerir |
| **Ángulo y gran angular** (desde arriba, desde abajo, góndola en esquina) | ~6 | Perspectiva fuerte: cajas de los bordes deformadas, entrepaños que no quedan horizontales | Rectificar por entrepaño a partir del riel; protocolo de foto frontal |
| **Profundidad**: cajas apiladas y detrás de otras, tubos acostados en pila | Frecuente | Contar caras frontales y no unidades exige reglas | Reglas de apilado del motor (ya existen) y anotación de "apilado" y "fondo" |
| **Marca de agua de fecha** encima del contenido | 9 (1 tapa un riel) | Oculta parte de un entrepaño | Pedir que se desactive: el EXIF ya trae la fecha |
| **Movidas o de cabeza** | 3 | Fallan la detección y el OCR | Chequeo de nitidez y de orientación por contenido; pedir otra toma al subir |
| **Captura de pantalla y foto con sello de app** | 2 | Baja resolución, franjas negras, texto impreso encima | Rechazar al subir, con el mensaje "suba el archivo original" |

### 2.4 Posibilidades que abre

1. **SKU con OCR.** El texto de variante es la señal más fuerte para los pares que cambian de grupo. La apariencia (embeddings) propone el SKU y el OCR lo confirma o lo corrige.
2. **Tipo de riel por su texto.** Cada riel tiene una frase larga, legible y propia. Las observadas:

   | Riel (observado) | Texto |
   |---|---|
   | Dolex | "Se desintegra 5X Más Rápido · Alivio efectivo del dolor" |
   | Dolex Niños | "Alivia la fiebre y el dolor en 15 minutos" |
   | Advil Espalda y Cuello | "Alivia dolores fuertes de espalda y cuello" (también "Nuevo · Máxima potencia…") |
   | AdviTabs | "Nuevo · Alivio al instante del dolor de garganta" |
   | Advil Gripa Max | "Potente acción contra fuertes síntomas de gripa y tos" |
   | Centrum | "22 vitaminas & minerales en 1 sola tableta" |
   | Advil Max (cabezote) | "Potente y efectivo alivio contra el dolor fuerte" |
   | Sensodyne | "La mejor tecnología para la sensibilidad" |
   | Today | Base "Siente la seguridad del #1"; tira "Nueva imagen" |

   Hay que contrastarlos con los tipos de entrepaño de §2.8. Al cambiar de campaña solo se agrega el texto o el arte nuevo: no hace falta reentrenar.
3. **Exhibidor Haleon de piso** (cabezote Centrum, base Advil Max, varios rieles). Es una estructura fija y repetible, fácil de reconocer completa.
4. **Today identificable por referencia.** Se lee el nombre (Lubricado, Punto G, Triple Pleasure) y cada una tiene franja de color propia. Se puede decir qué referencia falta, no solo que la exhibición está incompleta.
5. **Consistencia entre tomas.** Dos fotos de la misma zona deben dar el mismo conteo. Sirve como métrica sin etiquetas y como control de calidad en campo.
6. **Metadatos confiables** si la foto llega como documento: fecha y hora del EXIF, y GPS si la cámara tiene la ubicación activa. Reemplazan al sello impreso y permiten sugerir la droguería al cargar la foto.

### 2.5 Protocolo de captura propuesto

Es lo que más mejora el resultado y no cuesta modelo:

1. **Una foto por zona Haleon:**
   - la góndola OTC completa, con todos sus rieles y los bordes del mueble;
   - Cuidado Oral con el riel Sensodyne;
   - la exhibición de Today.

   Si la góndola no cabe con el texto legible, **2 fotos con traslape** (arriba y abajo).
2. **De frente**, centrada, a ~1–1,5 m, **sin zoom digital ni flash**, con el teléfono vertical y derecho.
3. **Vitrinas:** abrir la puerta si se puede. Si no, inclinarse unos grados hasta que desaparezca el reflejo.
4. **Sin personas en cuadro.** Si alguien aparece, el sistema lo desenfoca igual.
5. **Desactivar la marca de agua** de la cámara y **activar la ubicación** (etiqueta GPS en las fotos). El GPS del EXIF es lo que dice en qué droguería se tomó.
6. **Enviar al grupo de WhatsApp como documento** (📎 → Documento), nunca como foto ni como captura de pantalla. Como foto, WhatsApp la reduce y le borra el EXIF, aun con la opción HD. Como documento llega idéntica, con su nombre de cámara (`20261005_113054.jpg`).
7. **Un mensaje de texto antes de cada droguería** con su código y el mes (por ejemplo, "PDV 1234 · octubre"). Al descargar, el texto se pierde pero ayuda a quien organiza las fotos. Si hay GPS, el sistema propone la droguería solo.
8. Opcional: **una foto de contexto** de la droguería, para ubicar las zonas.

**El flujo real:** el equipo de campo envía al grupo, el usuario descarga y sube a la app (o a `datos/` para entrenar). Como la revisión no ocurre en el momento de la toma, la validación es **al cargar**, en lote:
- avisa si la foto llegó comprimida o sin EXIF (no se envió como documento);
- avisa si está movida, si es una captura de pantalla o si no se encuentra ningún riel;
- propone la droguería por GPS y el mes por la fecha del EXIF.

Lo que no pase la validación se pide de nuevo al equipo de campo por el mismo grupo.

---

## 3. Arquitectura del pipeline (v8)

```
Foto original (OTC | Cuidado Oral | Today), HEIC o JPEG
 │
 ├─ 0. Ingesta ─────────────── decodificar HEIC; orientación EXIF + chequeo por contenido; desenfocar rostros;
 │                             detectar marca de agua (máscara) y capturas de pantalla o reenvíos (rechazo)
 ├─ 1. Calidad ─────────────── px/cm (altura del riel), nitidez, reflejos, duplicados → aviso o pedir otra toma
 │
 ├─ 2. Estructura
 │    · Detector de RIELES (Haleon, competencia, señalización) → OCR del texto → tipo de entrepaño
 │    · Rectificación por entrepaño; zona Haleon = tramo del riel × alto del entrepaño
 │    · Today: detector de la base o tira de Today
 │    · Sin riel Haleon → "zona no encontrada" (no se adivina)
 │
 ├─ 3. Detección de caras ──── detector de una clase, por mosaicos a resolución completa
 ├─ 4. Geometría ───────────── columnas, apilados, parados, fondo; cubos y exhibidores
 ├─ 5. Reconocimiento ──────── apariencia (embeddings + galería) ⊕ OCR de la caja → SKU → grupo; abstención; no Haleon
 ├─ 6. Desempate con el plan ─ solo entre candidatos cercanos (salvaguardas de §4.1.3)
 │
 ├─ 7. Motor de reglas ─────── mínimos OTC, opción de Cuidado Oral, Today completo
 ├─ 8. Redacción ───────────── novedades por sección, accionables, puntaje propuesto
 └─ 9. Revisión ────────────── el auditor confirma lo marcado; las correcciones son etiquetas
```

| Paso | Técnica propuesta | ¿Se entrena? | Si falla |
|---|---|---|---|
| 0 · Ingesta | libheif para HEIC; EXIF; clasificador de giro pequeño (4 clases, autoetiquetado con giros de fotos derechas); detector de rostros más desenfoque | Solo el giro, barato | Pedir otra toma |
| 1 · Calidad | Reglas: px/cm, varianza del laplaciano (umbral calibrado por cámara), brillo especular | No | Aviso, nunca bloqueo |
| 2 · Rieles | Detector pequeño (YOLO con cajas orientadas) con clases Haleon, competencia y señalización; **OCR (PaddleOCR en español) del texto del riel** contra el catálogo de §2.4; arte por embedding como respaldo | Sí | Tipo por contenido (votación de grupos), marcado |
| 3 · Caras | Detector de una clase (pesos SKU-110K más ajuste fino), **por mosaicos** sobre 9–12 MP | Sí | Verificación por ancho del bloque (§4.2) |
| 4 · Geometría | Reglas sobre las cajas en la zona rectificada | No | "Estructura dudosa" |
| 5 · Reconocimiento | Embeddings (DINOv2/v3 o SigLIP2) con galería kNN; **OCR del recorte** para la variante; fusión por reglas (el OCR manda si es legible y compatible con la marca); umbral de rechazo calibrado | Ajuste ligero | Abstención → auditor |
| 7 · Motor | El de `web/src/domain`, ampliado con Cuidado Oral y Today | No | — |
| 8 · Redacción | Plantillas deterministas | No | — |

**Cómputo (decidido el 2026-10-13):** el análisis y la inferencia corren en **CPU**. En la prueba de §12, OCR y detector tomaron **~7 s por foto** en mediana (máximo ~18 s); con unas 36 fotos al mes alcanza de sobra. El **entrenamiento** corre en **otro equipo con GPU** que tiene el mismo repositorio (§6.1).

---

## 4. Estrategia por sección

### 4.1 OTC

1. Rieles → entrepaños y su tipo, por el texto del riel. El tipo ubica el entrepaño en el planograma.
2. Zona = tramo del riel. Lo que está fuera del tramo no cuenta ni es intruso.
3. Cada caja se clasifica **sin suponer que corresponde al riel**. Scott sobre el riel de Gripa Max es Scott.
4. Motor: mínimos por grupo, apilados, Voltaren parado, cubos. Las diferencias con el planograma son informativas (D3).
5. Exhibidor Haleon de piso: se reconoce como estructura y cada riel se evalúa como entrepaño. Queda por confirmar cómo lo trata el plan.
6. Lo tapado (precio, tira colgante, reflejo) → **no visible**, nunca "ausente".

### 4.2 Cuidado Oral

1. Riel Sensodyne → zona. Se evalúa **por caras** (decidido el 2026-10-13): Sensodyne y Corega contra el mínimo de su categoría (§2.8.10). Las opciones por ancho son órdenes distintos; el orden es informativo.
2. Cada tubo visible es una cara, parado o acostado en pila.
3. Grupos: Sensodyne (Rápido, Repara, Sensibilidad & Encías, Protección Completa, Econo Pack…) y Corega (Tabs y cremas).
4. Colgate, Whole Fresh, Kin, Vitis y Oral-B cuentan como intrusos **solo dentro del tramo del riel**. En las fotos de prueba el riel Sensodyne casi siempre convive con Colgate en la misma repisa.
5. **Sin riel Sensodyne** (10 de 13 fotos de Cuidado Oral): "zona no encontrada". Falta definir si eso es una novedad (riel ausente) o si esas droguerías no están en el programa.

### 4.3 Today

1. Se encuentra la base o la tira de Today: no hay riel.
2. Se reconoce cada referencia por **nombre (OCR) y franja de color**.
3. **Completa** (decidido el 2026-10-13) = todas las caras con todas las variedades: las 7 caras de las 6 referencias. Si falta alguna → alerta "novedad Today", con la referencia que falta.
4. Today va dentro de vitrinas, junto a Piel, Dexex y KY, que son intrusos solo dentro de la zona. Los empaques apilados en profundidad muestran una sola cara.

---

## 5. Datos y anotación

### 5.1 Fuentes

| Fuente | Qué aporta | Volumen | Nota |
|---|---|---|---|
| **A · Campaña de captura propia** con el protocolo de §2.5, en droguerías **del programa y fuera de él** | La distribución verdadera, con calidad controlada | **Fuente principal** (§5.2) | Las 36 de octubre son el primer lote, ya separado en las dos carpetas |
| **B · Galería de producto**: fotos limpias de cada SKU (5 ángulos) y recortes de las láminas del plan | Una referencia por SKU y por riel | ~50 SKU + ~10 rieles | Bajo costo |
| **C · Variaciones dirigidas**: la misma zona fotografiada 3–4 veces (distancia, ángulo, vidrio abierto o cerrado) | Robustez y la métrica de consistencia entre tomas | Dentro de A | Sin costo extra |
| **D · Sintéticos**: recortes pegados sobre góndolas reales, con reflejos y oclusiones | Casos raros (intrusos, reflejos) | A demanda | Solo si faltan casos |

Las fotos de agosto **no se usan para entrenar**.

### 5.2 Campaña de captura

- **Cobertura antes que volumen:** que salgan todos los muebles (góndola de pared, exhibidor de piso, vitrina de mostrador, exhibidor Haleon), todas las categorías y las dos regiones.
- **Meta inicial:** **~200 fotos de zona** en **≥ 20 droguerías**: las 11 del programa y otras con productos Haleon. Las de fuera del programa no necesitan protocolo de zona; basta con fotos de frente de vitrinas y estantes con productos Haleon. Reparto: ~100 OTC, ~60 Cuidado Oral, ~40 Today. Con 3–4 tomas por zona, son unas 50–60 zonas distintas.
- **Rinde mucho:** una foto OTC tiene 40–80 caras, así que 100 fotos OTC son unas 5.000 cajas anotadas.
- **Negativos:** fotos de rieles de la competencia, de señalización y de vitrinas sin Haleon. De esto ya hay en el lote de octubre.

### 5.3 Esquema de etiquetas

Las etiquetas de producto salen de la lista cerrada de [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md), que define 33 productos, 13 grupos y los confusores.

Cada foto lleva:
- **Orientación**, y las regiones de **marca de agua** y de **rostros**.
- **Rieles**: polígono, si es Haleon, competencia o señalización, tipo de entrepaño y **texto leído**.
- **Zonas**: tramo del riel por entrepaño, y zona de Today.
- **Caras**: caja, más:
  - **SKU** (o grupo, si el anotador no lo distingue con seguridad);
  - parada, apilada o al fondo;
  - tapada (por precio, gancho o reflejo);
  - intruso u otro Haleon.

Además, a nivel de **dictamen**: caras por grupo y cumple / no cumple. Así se mide lo que importa sin depender de cada caja.

### 5.4 Proceso

1. **Preanotación** con el detector SKU-110K y el OCR: cajas, producto cuando se leen la marca y la variante, rieles por su frase (§14). SAM 3 o T-Rex2 quedan como opción si el detector se queda corto.
2. **Corrección** en **Label Studio** (decidido el 2026-10-21, §14), siguiendo [ml/anotacion/GUIA.md](../ml/anotacion/GUIA.md). Unos **10 minutos por foto OTC**, a nivel SKU.
3. **Doble anotación** del 10 %, para medir el acuerdo entre anotadores (el techo realista del modelo).
4. Esfuerzo inicial: ~200 fotos × ~8 min promedio ≈ **25–30 horas**.

### 5.5 Particiones

- **Una droguería afuera:** entrenar con todas menos una y probar con esa. Mide la generalización a una tienda nueva.
- **Temporal:** entrenar con los primeros meses y probar con el último. Mide el efecto de campañas y artes nuevos.
- Las tomas repetidas de una zona van **siempre juntas** en la misma partición.

---

## 6. Entrenamiento

| Componente | Base | Datos | Aumentos clave |
|---|---|---|---|
| Orientación | EfficientNet-B0 | Fotos derechas con sus 4 giros | Recorte, brillo, JPEG |
| Rieles | YOLO pequeño con cajas orientadas | A (rieles Haleon y negativos) | Perspectiva, oclusión, **reflejos** |
| Caras | Detector de una clase, SKU-110K | A + D | Reflejos de vidrio, desenfoque, etiquetas de precio sintéticas |
| Reconocimiento | DINOv2/v3 o SigLIP2, congelado al inicio, más una cabeza lineal | B + recortes de A | Color, escala, recorte parcial, reflejos |
| OCR | PaddleOCR en español, sin entrenar | — | Solo un diccionario de variantes y textos de riel para corregir |
| Rechazo de no Haleon | Distancia en el embedding | Recortes de la competencia de A (Colgate, Bayer, Genfar, MK…) | — |

### 6.1 Dos equipos: análisis en CPU, entrenamiento en GPU

| | Este equipo | Equipo de entrenamiento |
|---|---|---|
| Hardware | CPU (12 núcleos, 7 GB de RAM), sin GPU | **NVIDIA RTX 4060 de 8 GB**, 16 hilos, 15 GB de RAM, Windows con WSL2 (visto el 2026-10-21) |
| Uso | Analizar las fotos de ejemplo, probar el pipeline, inferencia | Entrenar y ajustar los modelos |
| PyTorch | Versión para CPU | Versión con CUDA |

**Reglas para que los dos equipos no se desfasen:**
- **El código y la configuración viajan por git**, en el mismo repositorio.
- **Las fotos, las etiquetas y los pesos también viajan por git** (repositorio privado, decisión del 2026-10-21), en `datos/`. Un archivo de más de 100 MB necesita Git LFS o copia a mano:
  - `datos/fotos/`: las fotos;
  - `datos/etiquetas/`: las anotaciones;
  - `datos/modelos/`: los pesos, con nombre versionado.
- **Un manifiesto versionado** (solo nombres y sha256 de pesos y conjuntos de datos) dice qué versión produjo cada resultado.
- **Dependencias fijadas:** un archivo por equipo, que solo difiere en la variante de PyTorch (CPU o CUDA).
- **Los pesos entrenados vuelven a este equipo** para la inferencia en CPU. Si hace falta velocidad, se exportan a ONNX.

**Entorno:** `ml/requirements-gpu.txt` (PyTorch 2.14.1 con CUDA 13) y `ml/requirements-cpu.txt` (la misma versión para CPU), los dos sobre `ml/requirements-base.txt`. El 2026-10-21 había **6,2 de 8 GB de la GPU ocupados por otros procesos** (aplicaciones de Windows o contenedores): sobran para inferir, pero hay que liberarlos antes de entrenar.

**Con 8 GB de GPU** caben el ajuste fino de un detector YOLO pequeño o mediano a 1024–1280 px con lote chico, y una cabeza lineal sobre DINOv2/v3 o SigLIP2 congelado. El ajuste completo de un backbone grande no cabe; tampoco hace falta (§6).

**Orden de entrega:**
1. Ingesta y calidad.
2. Rieles y zonas.
3. Caras.
4. SKU y grupo.
5. Today.
6. Intrusos.

Cada paso se mide antes de seguir.

---

## 7. Evaluación

### 7.1 Por etapa

| Etapa | Métrica | Meta propuesta del MVP |
|---|---|---|
| Ingesta | Fotos rechazadas o reenviadas detectadas | 100 % de las capturas de pantalla y de los reenvíos |
| Rieles | Recall (que no falte ninguno) y exactitud del tipo | ≥ 95 % y ≥ 97 % |
| Zona | Foto sin zona Haleon bien marcada como "zona no encontrada" | ≥ 95 % |
| Caras | Recall con IoU 0,5 | ≥ 92 % |
| SKU | Exactitud sobre lo que no se abstiene; tasa de abstención | ≥ 95 %; ≤ 15 % |
| Grupo | Exactitud | ≥ 98 % |
| Today | Referencias presentes bien identificadas | ≥ 95 % |
| No Haleon | Precisión de las alertas dentro de la zona | ≥ 60 % |
| Consistencia | Diferencia de caras por grupo entre tomas de la misma zona | ≤ 1 cara en el 90 % de los grupos |

### 7.2 De punta a punta (la que decide)

| Métrica | Definición | Meta |
|---|---|---|
| **Coincidencia del dictamen** | % de grupos (PDV × mes × grupo) con el mismo cumple / no cumple que el auditor | MVP ≥ 90 %; objetivo ≥ 95 % |
| Error de conteo | Error absoluto medio de caras por grupo | ≤ 1 cara |
| Novedades | Coincidencia de novedad OTC, Cuidado Oral y Today con la liquidación llenada | ≥ 90 % |
| **Tiempo** | Minutos por medición con el sistema frente a la línea base manual | −50 % |
| Carga al auditor | % de grupos marcados para revisar | ≤ 20 % y bajando |

### 7.3 Validación en campo

1. **En paralelo:** el sistema propone y el auditor liquida como siempre; se comparan los resultados sin afectar pagos.
2. **Auditoría ciega periódica**, para medir el sesgo de automatización.
3. **Una versión se promueve** solo si mejora la coincidencia del dictamen en "una droguería afuera" y en el último mes.

---

## 8. Analítica que habilita

| Capa | Para quién | Indicadores |
|---|---|---|
| **Droguería (mes)** | Auditor y transferencista | Puntaje propuesto; grupos bajo mínimo; novedades por sección; accionables; Today con la referencia que falta; evidencia con recortes |
| **Programa** | Haleon y Eficacia | Cumplimiento por grupo, categoría, región y mes; grupos que más fallan; droguerías en riesgo de "no gana"; tendencia; **exhibición frente a ventas** (Copidrogas y AXA); **mezcla de SKU** dentro de cada grupo, posible ahora que se lee la variante |
| **Operación de campo** | Supervisión Eficacia | Calidad de captura por usuario (movidas, reflejos, sin zona, reenviadas); cumplimiento del protocolo; ubicación y fecha frente a la droguería; tiempo de liquidación |
| **Modelo** | Ciencia de datos | Coincidencia con el auditor; abstención; errores por par confundible; **textos o artes de riel nuevos**; consistencia entre tomas |

**De mayor valor inmediato:**
1. **Liquidación prellenada** en el formato actual.
2. **Accionables durante el mes**, antes del cierre.
3. **Exhibición frente a ventas.**
4. **Confianza en la evidencia:** archivo original, fecha y ubicación.

---

## 9. Hoja de ruta

| Fase | Entregable | Criterio para pasar | Depende de |
|---|---|---|---|
| **M0 · Protocolo y datos** | Protocolo de captura acordado y probado; campaña inicial (~200 fotos); galería de producto; esquema de etiquetas; 50 fotos anotadas; línea base de tiempo de liquidación | Se puede medir la coincidencia del dictamen **a mano** sobre las fotos nuevas | Acordar el protocolo con el equipo de campo |
| **M1 · Ingesta y estructura** | HEIC, orientación, rostros, calidad; detector de rieles con OCR; zonas | Rieles ≥ 95 %; zona no encontrada ≥ 95 % | M0 |
| **M2 · Conteo asistido (MVP)** | Caras más SKU y grupo con abstención; motor con Cuidado Oral y Today; revisión; liquidación prellenada | Coincidencia del dictamen ≥ 90 % en paralelo | M1 |
| **M3 · Afinamiento** | Intrusos calibrados; desempate con el planograma; aprendizaje activo; avisos de calidad al subir | Abstención ≤ 15 % sin bajar la coincidencia | 2–3 meses de M2 |
| **M4 · Escala** | Más droguerías; vigilancia de deriva; auditoría ciega periódica | Estable en meses nuevos | Decisión del programa |

---

## 10. Riesgos principales

| Riesgo | Mitigación |
|---|---|
| El protocolo no se cumple en campo (fotos generales, enviadas como foto y no como documento) | Validación en lote al cargar; pedir de nuevo por el grupo; indicador de cumplimiento por usuario |
| Fotos sin droguería asignada (WhatsApp no conserva el texto al descargar) | GPS del EXIF; mensaje con el código antes de cada droguería; selección manual al cargar |
| Un solo modelo de teléfono en el entrenamiento | Incluir otros teléfonos en la campaña; aumentos de color y ruido |
| Vidrio y reflejos | Protocolo (abrir la vitrina, inclinarse); aumentos; marcar "no visible" |
| Campañas nuevas cambian rieles y empaques ("Nueva imagen" de Today) | Catálogo de textos y galería ampliables sin reentrenar; alerta de riel o empaque desconocido |
| Sesgo de automatización | Auditoría ciega; las etiquetas aceptadas sin cambios no entran al reentrenamiento por defecto |
| El planograma instalado difiere del plan, o el riel no coincide con el contenido | Mínimos por grupo como criterio; contenido clasificado de forma independiente |
| Privacidad de clientes y empleados | Desenfoque de rostros al ingerir; fotos privadas (Storage con URLs firmadas) |

---

## 11. Preguntas para avanzar

- [x] ~~¿Las 36 fotos son de droguerías del programa?~~ Algunas sí y otras no; las de fuera sirven para entrenar la detección de productos. Separadas en dos carpetas (§2.1). **Falta confirmar las 3 dudosas.**
- [x] ~~¿Cómo llegan las fotos?~~ El equipo de campo las envía a un grupo de WhatsApp y el usuario las descarga. El protocolo pide enviarlas como documento (§2.5).
- [x] ~~Scott y Centrum fuera de riel~~: aparecen sobre todo en droguerías fuera del programa. Regla: solo cuenta lo que está dentro del riel asignado.
- [x] ~~¿Envío como documento?~~ **Acordado (2026-10-13):** el equipo de campo envía las fotos como documento y el usuario las descarga en calidad máxima.
- [ ] Confirmar con el equipo de campo el resto del protocolo de §2.5: una foto por zona, ubicación activa, vitrina abierta y sin marca de agua.
- [ ] Recibir las fotos definitivas, separadas en programa y fuera del programa. Este lote fue solo ilustrativo.
- [ ] ¿Con **qué teléfonos** se capturará? Hoy es un solo Samsung A05.
- [ ] ¿Cómo trata el plan el **exhibidor Haleon de piso** (cabezote Centrum, base Advil Max)? ¿Cuenta como entrepaños asignados?
- [x] ~~Today "completa"~~: todas las caras con todas las variedades (7 caras de 6 referencias).
- [ ] ¿La base exhibidora y la tira "Nueva imagen" son los únicos formatos de Today?
- [ ] ¿Quién anotaría (~25–30 horas iniciales) y cuánto tarda hoy liquidar una droguería?
- [x] ~~Cuidado Oral por ancho o por mínimo~~: **por caras**; las opciones por ancho son órdenes distintos.
- [ ] D7 (Bronce: 4 o 5 Sensodyne) y si Diamante con 110 cm exige 16 Sensodyne.
- [x] ~~CPU o GPU~~: CPU para analizar e inferir en este equipo; entrenamiento en otro equipo con GPU y el mismo repositorio (§6.1).

---

## 12. Prueba en CPU con modelos preentrenados (2026-10-13)

Pedida por el usuario para ver qué se logra **sin entrenar nada**, en este equipo (12 núcleos, sin GPU).

**Cómo se hizo:**
- **Fotos:** las 36 de ejemplo; 34 son originales.
- **Modelos:**
  - **RapidOCR**: modelos PP-OCR en ONNX.
  - **YOLO11s entrenado con SKU-110K**: detector genérico de productos de una clase, en ONNX.
- **Código:** [ml/prueba_cpu/](../ml/prueba_cpu/), con instrucciones en [ml/README.md](../ml/README.md). Las salidas quedan en `ml/.salidas/`, que no se versiona porque contiene fotos reales.
- **Referencia:** los rieles de cada foto se anotaron a ojo; no es verdad de campo.

### 12.1 Resultados

| Medida | Resultado |
|---|---|
| **Tiempo por foto** (mediana) | Abrir 0,1 s · OCR 5,7 s (máximo 16,6 s) · detector 0,2 s en imagen completa y 1,1 s por mosaicos. Las 36 fotos, en ~4,5 minutos |
| **Rieles Haleon** (13 fotos del programa con riel, 29 rieles) | **29 de 29** leídos con el original, con **0 falsos** en las fotos del programa. Reducida a 765 px: **16 de 29 (55 %)** |
| Falsos rieles | **2**, en fotos de fuera del programa: los **avisos de mostrador de AdviTabs**, que repiten la frase del riel. El ancho del texto no los separa: hay rieles reales leídos con apenas el 10 % del ancho de la foto |
| Rieles de la competencia | 4 de 4: Colgate "sensibilidad 2X" (3) y Bayer "Te da más" (1) |
| **Palabras de marca y variante** (34 originales) | Original: **633 lecturas, 32 palabras distintas**. A 765 px: **154 y 20** |
| Variantes que se pierden a 765 px | Niños 24 → 0 · Avanzado 16 → 0 · ActivGel 11 → 0 · Garganta 8 → 0 · Espalda 8 → 0 · Gripa 19 → 1 · Max 15 → 2 · Children 14 → 2 · Sensodyne 55 → 2 · Corega 25 → 1. Solo la marca Advil, con logo grande, aguanta (104 → 67) |
| **Today** | La base "Siente la seguridad del #1" se lee. Los nombres de referencia casi no: Lubricado 2, Punto G 0, Triple Pleasure 0. El texto es pequeño, va tras plástico y tiene el precio encima. El detector sí encuentra los empaques, los de Today y los de la competencia |
| **Detector genérico** (sin ajustar) | En góndolas de frente encuentra casi todas las cajas, incluidas las apiladas. Por mosaicos encuentra **hasta el doble** en fotos de lejos o tras vidrio, pero **menos en primeros planos**, porque parte los productos grandes. Marca algunos reflejos del techo como productos |
| Cajas con texto legible | Entre **39 % y 86 %** de las cajas de las góndolas del programa contienen una palabra de marca o variante. El resto se tiene que reconocer por apariencia |

### 12.2 Qué confirma y qué cambia

1. **La resolución sí importa, ahora con números.** Reducir a 765 px pierde 45 % de los rieles y casi todas las variantes. Enviar las fotos como documento no es un detalle: decide si se puede reconocer el SKU.
2. **El tipo de riel por OCR funciona sin entrenar.** Leyó 29 de 29 contra el catálogo de frases de §2.4. Hubo que comparar sin espacios y con fragmentos cortos, porque el OCR lee los rieles pegados ("5XMASRAPIDO") o partidos ("ALIVIA DOLORES" / "FUERTES DE ESPAL").
3. **El OCR no distingue un riel de un aviso con la misma frase.** Por eso se mantiene el detector de rieles: una franja larga en el borde del entrepaño, con los productos encima. La frase dice el tipo; la geometría dice si es un riel.
4. **El detector de SKU-110K ya sirve como preanotador** para la fase M0 y ahorra tiempo de anotación. Pero los mosaicos deben **adaptarse al tamaño de los productos**: primero una pasada completa, se mide el alto típico de las cajas, y solo se divide en mosaicos si los productos salen pequeños.
5. **OCR y apariencia se necesitan juntos.** El texto identifica una parte de las cajas y la apariencia (embeddings y galería) el resto. Se confirma la fusión del paso 5.
6. **Today se reconoce por apariencia más que por OCR.** Los nombres casi no se leen, así que manda la franja de color de cada referencia y el texto queda como apoyo.
7. **La CPU alcanza:** unos 7 s por foto. El OCR es lo que más tarda.

### 12.3 Lo que esta prueba no mide

- **El recall real del detector:** no hay cajas anotadas. Lo de arriba sale de revisar a ojo las fotos anotadas.
- **La identificación del SKU** por apariencia: falta la galería.
- **La asignación de cajas a cada zona de riel**, ni el dictamen.

Todo eso se mide en M0 con las fotos definitivas anotadas.

**Licencias:** los pesos del detector se publicaron con licencia "other", vienen de SKU-110K (uso académico) y de YOLO11 (AGPL-3.0). Sirven para probar. En producción va un detector entrenado con datos propios, o se revisan esas licencias.

---

## 13. Analista con la API de Claude: preparado, inactivo (2026-10-13)

**Estado: inactivo.** El usuario prefirió no pagar la API. La lista de productos se analiza revisando las fotos directamente en el chat con Claude ([CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md) §10). El script queda listo por si más adelante se decide usarlo, por ejemplo para preanotar.

| Aspecto | Decisión |
|---|---|
| Modelo | Claude Opus 5.5 (`claude-opus-5-5`), esfuerzo `high`, con salidas estructuradas validadas (pydantic) |
| Entrada por foto | Vista completa reducida a 1.600 px y **4 mosaicos a resolución completa** (≤ 2.576 px, el límite de la API), más la lista de productos vigente como contexto |
| Salida | Inventario por foto: productos Haleon con código, texto leído, color, empaque, apariencia y certeza; parecidos de la competencia; material del plan; evidencia para las preguntas abiertas |
| Qué **no** hace | No cuenta caras ni dictamina: se mantiene la decisión de §4.1.2 del planteamiento (un VLM no es el contador) |
| Rechazos | Se piden con `fallbacks: "default"`: si el modelo declina, la API reintenta con el modelo recomendado. Se registra en el resultado |
| Costo | Unos **US$ 0,2 por foto** (≈ 22 mil tokens de entrada y hasta 6 mil de salida). Las 36 fotos, unos US$ 7–8. Cada resultado guarda tokens y costo aproximado. Una foto ya analizada no se vuelve a enviar |
| Credenciales | `ANTHROPIC_API_KEY` en `ml/.env` (en `.gitignore`) o en el entorno. Nunca en el repositorio ni en el chat |
| Datos | Las fotos salen a la API de Anthropic, el mismo proveedor con el que ya se trabaja el proyecto. El análisis no devuelve nombres de droguerías, direcciones ni personas. Las salidas quedan en `ml/.salidas/analisis_claude/`, que no se versiona |
| Código | `ml/analisis_claude/analizar.py` (análisis) y `resumir.py` (evidencia por producto) |

**Uso a futuro.** El mismo analizador puede **preanotar** las fotos de la campaña (proponer el código de cada producto) para que el anotador solo corrija. El modelo propio sigue siendo el objetivo: es determinista, mide su error y corre en CPU sin costo por foto.

---

## 14. Herramienta de anotación (2026-10-21)

**Por qué ahora.** Sin etiquetas no se puede entrenar ni medir nada: es el paso que bloquea M0. El usuario dejó elegir el siguiente paso, y se eligió este porque sirve con cualquier lote de fotos, también con las definitivas cuando lleguen.

### 14.1 Preanotación y Label Studio

**Qué se construyó** ([ml/anotacion/](../ml/anotacion/), instrucciones en [ml/README.md](../ml/README.md)):

| Pieza | Decisión |
|---|---|
| Herramienta | **Label Studio 1.23.0** en Docker, solo en localhost. Se instala con un comando y trabaja con polígonos, atributos por caja y predicciones. CVAT exige más servicios |
| Esquema | Una sola fuente (`etiquetas.py`) para la configuración, la preanotación y la exportación. Cajas: los 33 productos de [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md), los cubos y el exhibidor de Espalda y Cuello, Advil Teens, Caltrate, otro Haleon, No Haleon (`NH`), no identificable (`UNK`) y 14 etiquetas de grupo (`G:…`) para cuando no se distingue el SKU. Polígonos: riel Haleon con su tipo de entrepaño y texto, riel de la competencia, señalización, zona con su sección, base y tira de Today, exhibidor de piso, aviso de mostrador, marca de agua y rostros. Por caja: posición (frontal, apilada, parada, fondo) y qué la tapa. Por foto: zona encontrada o no, problemas de calidad y notas |
| Preanotación | Detector SKU-110K con **mosaicos adaptativos**: una pasada completa mide el alto típico de las cajas y solo se divide la foto si salen pequeñas para el detector (§12.2, punto 4). OCR de toda la foto. A cada caja se le propone producto solo si dentro se leen **la marca y la palabra que lo distingue** (DC-6); con la marca y una palabra ambigua se propone el grupo (por ejemplo, "Dolex Avanzado" → Dolex Verdes, por DC-4). Las marcas de la competencia → `NH`. Los rieles salen de la frase leída, como polígono que sigue la perspectiva |
| Imágenes | Copia JPEG **ya orientada** según el EXIF y a resolución completa. Las coordenadas de la anotación quedan referidas a la foto derecha |
| Exportación | `datos/etiquetas/anotaciones.json`, en píxeles, con el **sha256 del original**, y la exportación completa de Label Studio. Las dos se versionan (repositorio privado). La base de Label Studio no viaja: hay que exportar antes de cambiar de equipo |
| Guía | [ml/anotacion/GUIA.md](../ml/anotacion/GUIA.md): qué es una cara, cuándo usar grupo o `UNK`, reglas de lectura, cómo marcar rieles y zonas |

**Resultado de la preanotación sobre las 36 fotos de ejemplo:**

| Medida | Resultado |
|---|---|
| Tiempo | **3,6 s por foto** en mediana, en el equipo con GPU, corriendo en CPU |
| Cajas propuestas | 3.372 (de 7 a 336 por foto) |
| Mosaicos | En 16 de 36 fotos; las tomas de cerca (cajas de más de ~230 px de alto) van completas |
| Producto propuesto por OCR | **349 cajas (10 %)**, más 88 con grupo. El resto queda como `CARA` sin clasificar. En la góndola del programa más completa sube a 51 de 102, con aciertos en Rápida Acción, ActivGel, Forte, Voltaren, Scott, Centrum, Caltrate, Niños 7+ y Children |
| No Haleon | En esa misma góndola, las 13 propuestas son productos Genfar de la repisa de abajo, fuera del riel: correctas |
| Rieles | Se marcan sobre el texto. Hay que extenderlos al largo completo. El riel de Dolex sale en dos trozos, porque sus dos frases quedan lejos. Los avisos de mostrador de AdviTabs siguen saliendo como riel (2 fotos de fuera del programa): la guía pide corregirlos |

### 14.2 Propagación por apariencia: primer prototipo del reconocimiento

Las cajas que el OCR identificó (437) son una **galería** gratuita. `ml/anotacion/propagar.py` la usa como el paso 5 del pipeline, sin entrenar:
1. calcula el embedding de cada caja con **DINOv2-base congelado** (Apache-2.0), más un **histograma de color**;
2. a cada caja sin clasificar le propone la etiqueta de sus 5 vecinas más parecidas, solo si superan el umbral y coinciden;
3. si las vecinas dudan entre productos de un mismo grupo, propone el grupo.

**Calibración.** Sin fotos anotadas, la referencia es el acuerdo con el OCR **entre fotos distintas**: cada caja de la galería se predice con las de las otras fotos. Es una medida optimista, porque las cajas con texto legible son las más fáciles, y no mide el rechazo de la competencia.

| Similitud | Cobertura de la galería con acuerdo ≥ 95 % | Umbral |
|---|---|---|
| Solo DINOv2 | 51 % | 0,85 |
| DINOv2 + color (mitad y mitad) | **58 %** (acuerdo 97 %) | 0,85 |

**Revisión a ojo de lo propagado** (todas las propuestas nuevas, en hojas de recortes):

| | Solo DINOv2 | DINOv2 + color |
|---|---|---|
| Propuestas nuevas | 186 | **243** (78 solo con grupo) |
| Correctas | ~83 % | **~92 %** |
| Haleon marcado como No Haleon | 0 | 0 |

Con la propagación, las cajas con propuesta pasan del 13 % al **20 %**. El 80 % restante queda como `CARA` sin clasificar: sobre todo productos de la competencia, que no tienen galería, y cajas sin vecinas parecidas.

**Lo que enseña para el modelo (paso 5):**
1. **DINOv2 congelado se fija en el diseño de la caja, no en el color.** Sin color confundía variantes de una misma marca que cambian de grupo: Advil Gripa (gris), Gripa Max (azul) y Max (rojo) salían como Ultra, y Rápida Acción como Forte. Son justo los pares de CATALOGO §6. **Fusionar el color** corrigió casi todos. El ajuste fino con pérdida métrica (§6) tendrá que aprender esa distinción por sí solo; mientras tanto, el color es una señal barata y útil.
2. **El conjunto abierto es el error que queda.** Tubos blancos de la competencia (Asepxia, Nistyn, Acid Mantle, Kin) salen como Sensodyne; cajas blancas de vitaminas, como Centrum o Caltrate; Colgate, como Corega. Hacen falta **negativos anotados**, sobre todo en Cuidado Oral y vitaminas, para calibrar el rechazo (planteamiento §3.4).
3. **El error caro no apareció:** ningún producto Haleon quedó como No Haleon. Ese error dispararía falsas alertas de intruso.
4. **Costo:** 3.372 embeddings en ~1 minuto en la RTX 4060.

### 14.3 Lo que falta

**Lo que todavía no se sabe:** cuánto tiempo ahorra la preanotación frente a anotar desde cero. Se mide con las primeras fotos anotadas: es la línea base de §5.4 (unos 10 minutos por foto OTC).

**Siguiente paso:** anotar unas 10 fotos del programa como piloto para medir el tiempo por foto y ajustar la guía. Después vienen las 50 de la meta de M0, sobre las fotos definitivas si ya llegaron.
