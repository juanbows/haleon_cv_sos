# Construcción y analítica del modelo — Riel · Plan Victoria

**Estado:** Propuesta. Sin entrenar; hay banco de pruebas y una cadena sin entrenar (PRUEBAS_MODELO.md).
**Versión:** 4 (2026-11-12). Decisiones para construir la versión 1, con lo que resuelve el documento del plan (§15), y plan de trabajo con Claude en el chat para el entrenamiento y el pulido (§16).
**Versión 3** (2026-10-22).
- **Novedad de esta versión:** recapitulación, revisión del estado del arte 2025–2026 y **solución recomendada** (§14).
- **Versiones anteriores:** Cuidado Oral por caras, Today completa y cómputo decididos; primera prueba en CPU con modelos preentrenados (§12).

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

**Dos flujos (2026-11-17).** Este flujo por WhatsApp es el de las fotos de **entrenamiento**. El **seguimiento mensual** lo hace un analista en la web: una foto por droguería al mes, tomada en el punto con la captura guiada o cargada, directo a la medición ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md) §5.2).

**Captura guiada (2026-11-17).** La app trae un asistente de cámara que adelanta parte de esta validación al momento de la toma ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md)):
- mientras se encuadra, mide si el teléfono está derecho, de frente, quieto, enfocado y con buena luz;
- revisa cada foto apenas se toma;
- le pone el nombre estándar.

La fase 2 marcará los rieles en vivo con el detector de E4. El envío sigue siendo por WhatsApp como documento.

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

1. **Preanotación** con el detector SKU-110K y SAM 3 o T-Rex2.
2. **Corrección** en CVAT o Label Studio. Unos **10 minutos por foto OTC**, a nivel SKU.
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
| Hardware | CPU (12 núcleos, 7 GB de RAM), sin GPU | Con GPU |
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

> **Actualización (2026-10-26):** tras las primeras pruebas (E1, E2, E3 preliminar, E6a y E6b), la hoja de ruta detallada de mejoras está en [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §7. Allí se priorizan:
> 1. la zona del riel (detector de rieles);
> 2. las caras válidas (E7);
> 3. el ajuste del detector de cajas;
> 4. la galería y la calidad;
> 5. la validez de la medición.
>
> La tabla de abajo es la de la versión 2.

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

### 13.1 Opción: Claude como revisor de dudas, con Claude Code en consola (2026-10-27)

**Estado: opción, no decisión.** El usuario la pidió guardar como alternativa.

**Prueba de humo del 2026-10-27** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §10): **funciona de punta a punta**. Una foto, 23 recortes, 53 s, unos US$ 0,40 equivalentes y JSON válido. Lee bien variantes finas y rechaza cajas genéricas que la cadena había tomado por Haleon, pero no distingue frente de fondo con el recorte.

**Sobre la campaña (2026-11-18,** [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) **§11.6).** Se extendió a las fotos de campo con una segunda tarea en la misma llamada. Además de los recortes en duda, Claude recibe la **región Haleon** con las cajas contadas numeradas y una cuadrícula en píxeles de la foto, y señala:
- los productos sin caja, con su rectángulo y su posición;
- las cajas que unen dos productos;
- las que no son Haleon.

Las reglas (qué cuenta, qué manda si hay choque) las aplica el código (`ml/revision/revision_claude_lote.py` y `ficha_lote.py --claude`). Resultados:
- **F20**, una foto mediana: de 7 a 10 de 10 grupos exactos.
- **F31**, la más difícil: de 2 a 11 de 12 grupos exactos, con los 43 dictámenes iguales a la verdad.
- Unos US$ 0,32–0,80 equivalentes y 2,5–7 minutos por foto.
- Encontró además un error de la verdad.

**Tanda 2 completa (2026-11-19):**
- 16 fotos, 41 minutos y ~US$ 6,7 equivalentes.
- Grupos exactos: de 56 % a **94 %**.
- Dictamen igual a la verdad: de 87,5 % a **98,7 %**.
- Cajas por revisar: de 315 a **54**.
- En las fotos comprimidas la región se amplía y las cajas de los recortes se marcan para que no se repitan.
- **Ojo con el límite:** la corrida agotó el límite de 5 horas de la suscripción tras 13 fotos, compartido con la sesión de trabajo.

**Versión 3 y prueba ciega (2026-11-19):**
- **Cambios de la versión 3:**
  - Claude dice cuántos productos encierra cada recorte;
  - un `UNK` sobre una caja que la cadena ya rechazó no va al auditor;
  - las medias cajas vecinas cuentan como uno;
  - **Claude identifica y el detector ubica:** su caja se reemplaza por la del detector cuando son el mismo objeto.
- **Tanda 1** (17 fotos que nunca se usaron para ajustar): dictamen igual a la verdad de 93,6 % a **98,2 %** (99,3 % tras corregir 3 errores de la verdad que Claude encontró) y cajas por revisar de 242 a 19.
- **Las dos tandas** (33 fotos): de 90,5 % a **98,9 %**, con 29 cajas por revisar en lugar de 557; 41 min y ~US$ 13,5 equivalentes.
- **Ojo con el límite:** una tanda cabe en una ventana de uso de 5 horas; dos seguidas, no.

Sigue siendo una opción hasta la validación humana (E8): 74 casillas listas.

**Idea.** Con unas 36 fotos al mes, el modelo propio (detector, SigLIP2, reglas) sigue haciendo todo el trabajo repetible. Claude **revisa solo lo que el modelo deja en duda**, y el auditor decide.

**Qué revisa Claude:**
- las cajas en duda (margen bajo);
- los rechazos cercanos al umbral;
- los casos de estructura donde las reglas deciden: apiladas, paradas, frente o fondo.

**Qué no hace:** no cuenta ni dictamina. Se mantiene §4.1.2 del planteamiento.

**Por qué ahí:** el error que queda tras las pruebas es de **lectura y estructura**, no de conteo:
- variantes finas (N2/N2C, Sensodyne, Gripa frente a Gripa Max);
- primera fila frente a fondo (precisión de intrusos de 31 % sin la regla "al frente");
- apilados y parados (E7: dictamen de 92,5 %).

Son tareas acotadas sobre un recorte con contexto, donde un modelo de lenguaje con visión sí es fuerte.

**Motor: Claude Code en consola, con la suscripción del usuario, no la API.**

| Aspecto | Decisión |
|---|---|
| Llamada | `claude -p` (Claude Code 2.1.311 o posterior), **una por foto**, con todos sus recortes dudosos |
| Autenticación | La sesión de Claude Code del equipo (suscripción, OAuth). **Sin clave de API ni cobro aparte**. No usar `--bare`: ignora la sesión y exige clave de API |
| Entorno | Se lanza con un entorno limpio (`env -i HOME=… PATH=…`) y **desde una carpeta fuera del repositorio**, para que no cargue CLAUDE.md, la memoria del proyecto ni nuestras conclusiones (sesgo y uso de más) |
| Imágenes | El script escribe los recortes como archivos, cada uno con contexto y la caja marcada; Claude los lee con la herramienta Read |
| Herramientas | Solo `Read` (`--tools Read --allowedTools Read`): no ejecuta comandos ni edita nada |
| Contexto | `--append-system-prompt` con las instrucciones y la lista de productos (CATALOGO_PRODUCTOS.md). **Nunca el PDF del plan** |
| Salida | `--json-schema` (una revisión por recorte: código, texto leído, frente o fondo, apilada, parada, confianza, razón) y `--output-format json`; se guarda la respuesta completa (modelo, sesión, uso, duración) |
| Modelo | `--model opus --effort high` |
| Historial | `--no-session-persistence` |
| Uso del plan | Unas 36 llamadas al mes. Correr el mes en **un lote secuencial**, no en paralelo, y no en medio de una sesión larga de trabajo (comparten límite). Reintentar lo que falle |
| Datos | Las fotos pasan por Anthropic igual que con la API: desenfocar rostros antes; recortes, no fotos completas |
| Términos | Encaja para revisar **las fotos de trabajo del propio usuario** desde su equipo. Si se vuelve un servicio que corre para la empresa sin él, revisar los términos del plan o pasar a la API o a una cuenta de equipo |
| Limitación | Corre solo donde haya una sesión de Claude Code iniciada; si vence, la revisión falla y la foto queda con la propuesta del modelo |
| Código | `ml/experimentos/revision_claude.py` |

**Cómo se mide (E8).**
1. Errores corregidos y errores nuevos sobre las cajas en duda.
2. Su efecto en caras válidas y dictamen.

Los criterios se fijan antes de correr. **Requisito:** las etiquetas del banco las hizo Claude en el chat, así que medir a Claude contra ellas es circular. E8 necesita que **una persona valide las cajas en duda**.

---

## 14. Recapitulación y solución recomendada (2026-10-22)

> **Pruebas (2026-10-22):** E1 pasa con SigLIP2 (grupo 98,5 %, sin entrenar). E2 no pasa. Detalle en [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md).
>
> Esta sección es el resumen. **La investigación completa, con todas las cifras, la metodología, el grado de verificación de cada fuente y las referencias, está en [INVESTIGACION_MODELO.md](INVESTIGACION_MODELO.md).**

### 14.1 Dónde estamos

**El problema, en una frase:** por cada droguería y mes, decir cuántas **caras por grupo** hay en cada zona Haleon y si cumplen el mínimo de su categoría. Las zonas son:
- los entrepaños con riel de OTC;
- el riel de Sensodyne;
- la exhibición de Today.

Además, detectar intrusos y redactar novedades y accionables para la liquidación. El sistema propone y el auditor decide. **La métrica es la coincidencia del cumple / no cumple con el auditor y el tiempo ahorrado.**

| Tema | Lo decidido o medido | Dónde |
|---|---|---|
| Entrada | Fotos originales de 9–12 MP, enviadas por WhatsApp **como documento**; ~36 al mes de 11 PDV, más droguerías fuera del programa para entrenar | §2, PLANTEAMIENTO §0.1 |
| Dificultad real | **La escena**, no los píxeles: encontrar la zona, vidrio y reflejos, rieles con productos de otro grupo, oclusiones, apilados, perspectiva | §2.3 |
| Alcance | OTC (11 grupos), Cuidado Oral **por caras** (Sensodyne, Corega), Today **completa = 7 caras de 6 referencias**, solo alerta | §4, PLANTEAMIENTO §2.8.10 |
| Granularidad | **33 productos** (SKU sin presentación) con apariencias; el grupo sale del producto | [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md) |
| Regla de lectura | Una palabra de variante nunca identifica sola: "MAX", "AVANZADO", "PUNTO G", "FEM" se repiten entre productos y marcas | CATALOGO DC-6 |
| Lo medido sin entrenar (CPU) | OCR: **29/29 rieles** por su frase (16/29 a 765 px). Detector SKU-110K: casi todas las cajas de frente. ~7 s por foto | §12 |
| Cómputo | Inferencia en CPU; entrenamiento en el equipo con GPU, mismo repositorio | §6.1 |
| Lo que no se usa | Un VLM como contador; la API de Claude (costo) | PLANTEAMIENTO §4.1.2, §13 |

### 14.2 Qué dice el estado del arte (búsqueda del 2026-10-22)

| Fuente | Qué hace | Qué nos enseña |
|---|---|---|
| **Sistema de cumplimiento de planograma en más de 7.000 tiendas 7-Eleven** (Ou et al., *Scientific Reports*, dic. 2025) | Filas con YOLOv8 (mAP50 99,4) → productos con YOLOv8 de una clase (mAP50 95,7) → reconocimiento con clasificador y embeddings → **Needleman–Wunsch por fila** contra el planograma; apilados del mismo producto = una columna; "desconocido" por umbral; une varias fotos en una "góndola virtual" | **Es nuestra arquitectura**, validada en producción. Con 471 productos lograron **98,4 % sin ajuste (embeddings) y 98,3 % con 5 ejemplos por producto**. Deformable DETR rindió mucho peor que YOLO sin ajuste fino. Límites que declaran: oclusión, productos de lado y pocas tiendas: justo nuestros casos difíciles |
| **DINOv3 congelado + kNN o cabeza lineal** (Lindermayr et al., ICRA 2026, identificación fina de productos) | Embeddings congelados: el índice se actualiza en minutos. Una cabeza lineal ligera gana ~11 puntos sobre kNN y queda a 2–5 puntos de un modelo entrenado completo | Empezar con galería + kNN y pasar a cabeza lineal cuando haya recortes. **Los casi duplicados siguen siendo el caso difícil**: proponen una señal de "riesgo de confusión" y umbrales para mandar esos casos a revisión |
| Embeddings genéricos frente a ajustados (guía de proveedor, 2026) | CLIP sin ajuste acierta ~41 % en góndolas; ajustado al dominio, ~89 % | Cifra de proveedor, a tomar con cuidado. Coincide en que **ajustar los embeddings con nuestros recortes** paga |
| Conteo con VLM (HoloCount; "VLMs can't count to 20", 2025) | Los modelos de lenguaje con visión fallan el conteo exacto en escenas densas | Se mantiene: **el VLM no cuenta** |
| SAM 3 (Meta, nov. 2025), YOLOE (2025) | Segmentación por concepto o ejemplo; detección "one-shot" con prompt visual | No hay pruebas en góndolas densas. Sirven para **preanotar** y como línea base, no como núcleo |
| RF-DETR (Roboflow) | Detector en tiempo real **Apache-2.0** (tamaños N a L), sin NMS | Alternativa **con licencia limpia** al YOLO de Ultralytics (AGPL) y a los pesos de SKU-110K (uso académico) para producción |

### 14.3 La solución recomendada

**Detectar → identificar → alinear → aplicar reglas**, con cinco piezas que se miden por separado. Es la arquitectura que ya se planteaba (§3). La investigación la confirma y la precisa:

| # | Pieza | Recomendación | Por qué |
|---|---|---|---|
| 1 | **Zona** | Detector pequeño de rieles con 3 clases (Haleon, competencia, señalización) **+ OCR de la frase del riel** para el tipo. Today por su base o tira. Sin riel → "zona no encontrada" | El OCR ya leyó 29/29. El detector separa el riel de un aviso con la misma frase (DC-13) |
| 2 | **Caras** | Detector de **una clase** ajustado con nuestras cajas, con **mosaicos adaptativos** según el tamaño de las cajas. Hoy: SKU-110K para preanotar. Producción: **RF-DETR (Apache) o YOLO entrenado por nosotros**, lo que gane en recall en nuestras fotos | 7-Eleven: 95,7 mAP50 con una clase. Licencia limpia para producción |
| 3 | **Identidad** | **Galería de apariencias + embeddings congelados** (DINOv3; si su licencia no sirve, DINOv2 o SigLIP2, Apache-2.0) con kNN. Después, **cabeza lineal** cuando haya ~20 recortes por producto. **Fusión con OCR** (marca + variante, español e inglés) que decide en los pares casi duplicados. **Umbral** → "desconocido", "otro Haleon" o "no Haleon" | 98 % con 5 ejemplos por producto en 7-Eleven, con 471 productos; nosotros tenemos 33. Los casi duplicados (Max / Gripa Max, Rápida Acción / Avanzado, N2 / N2C) los resuelve el texto, no la apariencia |
| 4 | **Estructura y orden** | Geometría para columnas, apilados y parados. **Needleman–Wunsch por entrepaño** contra el planograma, solo para orden, diferencias y desempate (§4.1.3 del planteamiento) | 7-Eleven usa lo mismo; trata un apilado del mismo producto como una columna |
| 5 | **Reglas y revisión** | El motor que ya existe, más Cuidado Oral y Today. Revisión del auditor, con **triaje por riesgo de confusión** | El auditor mira primero lo dudoso |

**Por qué no un detector multiclase de punta a punta** (un YOLO con 33 clases):
- Sirve como **línea base**.
- Pero obliga a reentrenar cada vez que cambia un empaque.
- No rechaza bien lo desconocido.
- Necesita muchas cajas de los productos raros.

La galería de embeddings se actualiza agregando fotos.

### 14.4 Experimentos, en orden (cada uno con criterio para seguir)

| ID | Experimento | Dónde corre | Criterio |
|---|---|---|---|
| **E1** | **Identidad sin entrenar**: recortes de las 36 fotos, con galería de 5 por apariencia. Comparar DINOv3, DINOv2 y SigLIP2 con kNN, con y sin OCR | **CPU, ya** (con recortes etiquetados) | Exactitud de producto y de grupo; errores en los pares casi duplicados; tiempo por recorte |
| E2 | Fusión con OCR en los pares de CATALOGO §6 | CPU | La fusión arregla la mayoría de los errores de E1 en esos pares |
| E3 | Detector: SKU-110K sin ajuste, frente a RF-DETR y YOLO ajustados con ~50 fotos anotadas; política de mosaicos | GPU | Recall ≥ 92 % con IoU 0,5 por tipo de mueble |
| E4 | Detector de rieles (3 clases) con ~100 fotos | GPU | Recall ≥ 95 %; 0 avisos de mostrador tomados por riel |
| E5 | Cadena completa en fotos del programa contra el conteo manual | CPU | Coincidencia del dictamen ≥ 90 % (MVP) |

**E1 se puede hacer ya, sin fotos nuevas ni GPU.** Falta un conjunto de recortes etiquetados por producto:
1. el detector de §12 propone las cajas de las 36 fotos;
2. se etiqueta cada recorte con los códigos de la lista;
3. se separa en galería y prueba **por droguería**.

### 14.5 Lo que cambia frente a la versión anterior del plan

- **Detector de producción con licencia limpia.** Los pesos de SKU-110K quedan solo para preanotar.
- **Identidad:** DINOv3 congelado + kNN y luego cabeza lineal, comparado con SigLIP2. El **OCR decide en los casi duplicados** y siempre exige la marca.
- **Triaje por riesgo de confusión** en la revisión del auditor.
- **Needleman–Wunsch confirmado** para el orden.
- **"Góndola virtual"** (unir fotos) solo si el protocolo exige 2 fotos por góndola.
- **E1 adelanta la medición de la identidad** con las fotos que ya hay.

### 14.6 Fuentes

- Ou et al., *Real-time retail planogram compliance application using computer vision and virtual shelves*, Scientific Reports, 2025. DOI 10.1038/s41598-025-27773-5 ([preprint](https://assets-eu.researchsquare.com/files/rs-7463367/v1/b6b8ee24864039ffd9bffdd1.html)).
- Lindermayr et al., *Efficient Real-World Benchmarking for Practical Fine-Grained Product Identification in Retail Robotics*, ICRA 2026 ([ficha](https://paperswithcode.co/paper/95338)).
- [Guía de modelos de embeddings de imagen (Width.ai)](https://www.width.ai/post/image-embedding-models).
- [SAM 3: Segment Anything with Concepts](https://arxiv.org/pdf/2511.16719) · [YOLOE](https://arxiv.org/html/2503.07465v1) · [VLMs y conteo composicional](https://arxiv.org/html/2510.04401v1).
- [RF-DETR, documentación y licencia](https://rfdetr.roboflow.com/latest/).
- Pietrini et al., *Shelf Management: A deep learning-based system for shelf visual monitoring*, Expert Systems with Applications, 2024 ([PDF](https://iris.univpm.it/retrieve/82ff3f72-911d-492f-9726-bac1fe1b9c41/1-s2.0-S0957417424015021-main.pdf)).

---

## 15. Decisiones para construir la versión 1 (2026-11-12)

### 15.1 Lo que resuelve el documento del plan

Se releyó el PDF completo (texto e imágenes de los planogramas, los cubos, el mueble multimarca y los indicadores) buscando los puntos abiertos.

| Punto | Lo que dice el plan | Regla para el sistema | Estado |
|---|---|---|---|
| Entrepaños de Bronce (D1) | Indicadores (p. 3) y planograma: **2**. Solo la tabla de transferencias (p. 4) dice 3 | 2 entrepaños | **Resuelto** |
| Pediátricos apilados | "Solo cuando los 16 frascos/cajas no cuenten con suficiente espacio (solo Diamante y muebles multimarca)"; en multimarca "aplica excepción de caras apiladas para Dolex y Advil Children" | Cuentan solo en Diamante o mueble multimarca, y como **regla de criterio** (se marcan). En Oro, Plata y Bronce sobre góndola no cuentan | **Resuelto** (el motor ya lo hace) |
| Corega parada | "Sensodyne y Voltaren son las **únicas** marcas que se podrán exhibir paradas" | **Corega parada no es cara válida**; se marca "parado no permitido" para el auditor. Sensodyne y Voltaren paradas cuentan; "de frente y sin afectar la visibilidad" es criterio | **Resuelto** (cambia la regla provisional de E7) |
| Voltaren apilado | "Siempre y cuando sea de manera frontal y no se priorice su espacio sobre analgésicos adultos" | Cuenta y se marca: criterio del auditor | **Resuelto** |
| Caras fuera de su entrepaño | Se pueden agregar referencias "siempre y cuando cumpla con el número de caras que exige **cada entrepaño** por marca y/o categoría" | El mínimo es por entrepaño: una cara en otro entrepaño no suma ahí | **Resuelto** (el motor ya lo hace) |
| Referencias adicionales | Permitidas si se cumple el mínimo | Otro Haleon nunca es intruso | **Resuelto** |
| Más de 5 entrepaños | Con 6 se duplica la prioridad 1 (Dolex); con 7, la 1 y la 2 (Advil) | Planograma esperado con el entrepaño duplicado. Si el duplicado cumple solo o suma con el original: abierto (no hubo casos en agosto) | Parcial |
| AdviTabs apilado sin cubo (D6) | El texto no lo permite; los planogramas sin cubo lo dibujan apilado y sin él no cumplen su propio mínimo | **Supuesto:** cuenta y se marca | Abierto: Haleon |
| Exhibidor de Espalda y Cuello (D4) | No lo nombra; "los cubos SI son válidos como caras" | **Supuesto:** cuenta como cara, igual que un cubo, y se marca | Abierto: Haleon |
| Sensodyne en Bronce (D7) | Solo en imágenes: 5 en la opción de 26 cm y 4 en la de 40 cm | **Supuesto:** mínimo 4 | Abierto: Haleon |
| Exhibidor de piso (cabezote Centrum, base Advil Max) | **No es el mueble multimarca**, que es un mueble blanco con "HALEON" en la base (p. 22). El plan no lo define | Se evalúa por sus rieles, como una góndola, y se marca | Abierto: Haleon |
| Puntaje de exhibición | Solo dice "Exhibición entrepaños: # caras y entrepaños (planometría) — 50 puntos" (p. 3) | El sistema propone el cumple / no cumple por grupo; el puntaje sigue provisional y se muestra como tal | Abierto: la liquidación llenada |
| Orden (planometría) | "Planometría" sugiere que el orden importa, pero no dice cómo puntúa | Las diferencias de orden se reportan, no restan | Abierto |

**Fichas de las droguerías** (de la liquidación de agosto, `datos/registros/`): trae categoría, regional y número de entrepaños de 12 droguerías: **7 Plata (3 entrepaños), 4 Diamante (5) y 1 Oro (4)**; 1 en la Costa. No trae el cubo ni el mueble: se infieren de las fotos (el cubo abre el entrepaño por la izquierda; el multimarca tiene "HALEON" en la base) y se confirman con el usuario.

**Consecuencia para el modelo:** la mayoría de las droguerías son Plata, donde los pediátricos apilados no cuentan y la regla de apilado de Rápida Acción, Advil Ultra y Max decide. La estructura (E7) pesa más que la identidad fina.

### 15.2 Decisiones técnicas

| # | Decisión | Por qué | Se revisa cuando |
|---|---|---|---|
| 1 | **Alcance de la versión 1: asistente de liquidación por droguería y mes.** Entrada: las fotos y la ficha. Salida: zonas propuestas, caras válidas por grupo, cumple / no cumple, intrusos al frente, dudas, Today completa o con alerta, la ficha visual y un JSON en el formato del motor | Es lo que el auditor usa; todo lo demás (puntaje, orden) depende de respuestas de Haleon | — |
| 2 | **Zona: automática y confirmada por el auditor.** OCR de la frase del riel más las cajas, con base de repisa inclinada; el auditor la acepta o la ajusta | Con la zona correcta la cadena ya pasa (E6b-1); la automática encuentra el 74 % | El detector de rieles (E4), entrenado con la campaña, pasa su criterio |
| 3 | **Detector: piloto interno con YOLO11 SKU-110K; producción con RF-DETR (Apache-2.0) entrenado con nuestras cajas (E3).** Los pesos académicos nunca salen de un piloto interno | Licencias (INVESTIGACION §7); el detector actual encuentra el 97 % de las cajas Haleon | E3 con las fotos de la campaña |
| 4 | **Identidad: SigLIP2 base congelado + galería + 1-NN.** Rechazo por similitud calibrado; duda por **grupo** (10 %); el producto solo decide en apiladas de grupos con reglas mezcladas. Cabeza lineal (I6) cuando haya ≥ 20 recortes por producto | E1: grupo 98,5 % sin entrenar; la duda por grupo baja la revisión a la mitad | E1 repetido con la campaña |
| 5 | **Estructura: geometría con base inclinada por defecto.** Caja muy pequeña → no identificable. "Parado" y apiladas de reglas mezcladas **se marcan** para el auditor, no se descuentan en silencio | E7: con base inclinada, estructura 97,5 % y dictamen 95,1 % | E7 repetido con la campaña |
| 6 | **Un solo motor de reglas** (`web/src/domain`), ampliado con Cuidado Oral, Today, los rieles de Gripa Max (antigripales) y Sensodyne, y la regla de Corega parada. El banco y la app lo llaman igual | Una regla escrita dos veces termina divergiendo | — |
| 7 | **Galería** con recortes de la campaña (≥ 5 por apariencia, de visitas distintas) y, cada mes, las correcciones confirmadas por el auditor. La cura Claude en el chat (§16) | Se actualiza sin reentrenar; las tiendas se repiten cada mes | — |
| 8 | **Ingesta de la versión 1:** HEIC, EXIF y orientación, nitidez, capturas de pantalla y reenvíos. El desenfoque de rostros, cuando las fotos se muestren en la app | Lo mínimo para no analizar fotos inservibles | — |
| 9 | **Dónde corre:** un comando local en CPU, en un paquete nuevo `ml/cadena/` que reúne lo que hoy está repartido en `ml/experimentos/` (que queda como banco de pruebas). Después, el trabajador conectado a Supabase (ARQUITECTURA_DATOS §5.3) | Probar con usuarios reales antes de integrar | Cuando la versión 1 pase E5 |
| 10 | **Las mejoras exploratorias se adoptan en la versión 1** (base inclinada, duda por grupo, regla de primera fila) y se confirman con la campaña con criterios fijados antes | Mejor punto de partida con lo que hay; la campaña decide | Campaña |
| 11 | **El éxito se mide contra el auditor (E5)**; mientras tanto, contra la verdad revisada del banco | Es la métrica del proyecto | — |

---

## 16. Plan de trabajo con Claude en el chat (suscripción del usuario)

**Decisión del usuario (2026-11-12):** el análisis de imágenes para el entrenamiento y el pulido del modelo se hace **con Claude en el chat** (Claude Code con la suscripción), sin pagar la API por foto. Es la misma línea de la lista de productos (CATALOGO §10) y del banco de pruebas, donde Claude revisó 1.551 recortes, 27 zonas y la estructura de 287 cajas.

### 16.1 Qué hace Claude y qué no

| Sí | No |
|---|---|
| Revisar **propuestas de la máquina** en hojas numeradas: identidad, estructura, zonas, rieles | **Contar caras desde cero** en una foto: un modelo de lenguaje con visión no cuenta bien en escenas densas (PLANTEAMIENTO §4.1.2) |
| Curar la galería: elegir los recortes representativos de cada apariencia | Decidir reglas del negocio: las marca para el usuario o Haleon |
| Analizar los errores de cada corrida y de cada entrenamiento, y proponer cambios | Ser la **única** verdad de evaluación |
| Escribir criterios antes de cada prueba y mantener el catálogo (DC-n) | Entrenar con sus propias propuestas sin revisión |
| Lanzar y vigilar los entrenamientos en el equipo con GPU: correrlos, leer curvas, comparar contra criterios | — |

### 16.2 El ciclo por lote de fotos

| Paso | Quién | Qué |
|---|---|---|
| 1 | Máquina | Ingesta y cadena; arma los **paquetes de revisión**: (a) hojas de identidad **agrupadas por etiqueta propuesta** (todas las "Gripa Max" juntas: el error salta a la vista), ordenadas por margen; (b) dudas y rechazos cercanos; (c) mapas con las zonas propuestas; (d) estructura por zona, solo donde la geometría duda; (e) recortes de rieles con su frase leída |
| 2 | Claude, en el chat | Revisa cada paquete y corrige con las herramientas del banco (`etiquetar.py` y sus equivalentes para zonas y rieles). Cada corrección guarda **fuente** (`claude`), fecha y sesión. Lo que no puede decidir queda como `UNK` o como pregunta |
| 3 | Persona (el usuario o un auditor) | Valida una **muestra al azar del 10–20 %** de las fotos y todo lo que Claude marcó como duda; se mide el acuerdo |
| 4 | Máquina | Congela una versión de las etiquetas (`datos/etiquetas/`, con manifiesto) → entrenamiento en GPU → evaluación con criterios fijados antes |
| 5 | Claude | Hoja de errores → causas → cambios para el siguiente lote, registrados en PRUEBAS_MODELO |

### 16.3 Reglas para que la verdad siga siendo verdad

1. **Conjunto de evaluación aparte**, separado por droguería y congelado antes de entrenar. Nunca se entrena con él.
2. **Parte de la evaluación se etiqueta a ciegas:** Claude etiqueta sin ver la propuesta, para medir el anclaje. En el banco se aceptó tal cual el 90 % de lo propuesto por el texto (PRUEBAS_MODELO §8.4).
3. **Validación humana:** doble anotación del 10–20 %. Meta: acuerdo de grupo ≥ 98 % y de conteo por grupo ≥ 95 %. Si no se alcanza, se corrige la guía antes de seguir.
4. **Nada entra al entrenamiento sin revisión:** ni predicciones, ni aceptaciones sin mirar.
5. **Cada etiqueta dice de dónde salió:** máquina, Claude, persona o auditor. Lo aceptado por el auditor sin cambios no cuenta como verdad independiente (ARQUITECTURA_DATOS §5.5).
6. **Criterios escritos antes de cada corrida**, como en el banco.

### 16.4 Volumen y ritmo (campaña de ~200 fotos)

| Qué | Volumen estimado | Cómo se reduce |
|---|---|---|
| Cajas detectadas | 15–20 mil | Solo se revisan las Haleon y las dudosas: ~4–5 mil |
| Hojas de identidad | ~50–60 hojas de 96 recortes | Agrupadas por etiqueta propuesta: se busca la que no encaja |
| Zonas y rieles | ~600 zonas | Solo se corrigen las que la cadena marca como dudosas o falsas |
| Estructura | ~6 mil cajas Haleon en zona | Solo donde la geometría duda (apiladas, fondo y paradas cerca del umbral) |

- **Lotes de ~20 fotos por sesión.** Todo queda en archivos (`datos/etiquetas/`, un registro de lotes y PRUEBAS_MODELO), así que cualquier sesión o máquina retoma donde quedó la anterior.
- **Imágenes livianas:** recortes de ~150 px en hojas, sin repetir lo ya revisado. El costo es tiempo de sesión, no dinero.

### 16.5 Herramientas a construir antes de la campaña

| Herramienta | Qué hace |
|---|---|
| `ml/revision/` | Genera los paquetes de §16.2, mantiene la **cola priorizada** (aprendizaje activo: margen bajo, rechazos cercanos, apariencias nuevas, pares confusos), registra la fuente de cada etiqueta, mide el acuerdo Claude–persona y exporta a formatos de entrenamiento (YOLO / COCO para cajas y rieles; galería) |
| Label Studio (rama `respaldo/anotacion-label-studio`) | Para la **persona**: validar la muestra y dibujar polígonos de riel y zona, que en el chat son incómodos |
| Registro de lotes | Qué fotos entraron, qué se revisó, quién, con qué versión de la cadena |

**Hecho (2026-11-18):** inventario, OCR de rieles, clasificación de zona, cadena por lote, paquetes por tanda, lupa, etiquetado por foto con fuente, galería ampliada y curada entre tandas, y medida de cada tanda (`ml/revision/README.md`). Faltan la cola priorizada entre lotes, el acuerdo Claude–persona y la exportación a formatos de entrenamiento.

### 16.6 Orden de trabajo

1. **Fichas** de las droguerías desde la liquidación de agosto, con cubo y mueble inferidos de las fotos y confirmados por el usuario.
2. **Motor ampliado** (Cuidado Oral, Today, rieles de Gripa Max y Sensodyne, Corega parada) y **`ml/cadena/` versión 1** (piloto interno): ficha por droguería con la zona confirmada. Se repite E7 con la regla de Corega del plan.
3. **`ml/revision/`** y registro de lotes.
4. **Campaña de fotos** → ciclo de §16.2 → datos para E3 (cajas), E4 (rieles), galería e E7.
5. **Entrenamientos en el equipo con GPU:** E3 (RF-DETR), E4 (rieles) y, si hace falta, la cabeza lineal (I6) → evaluación → errores.
6. **E5 contra el auditor**, con la medición de tiempo.
7. **Ciclo mensual:** cadena → auditor → correcciones → galería; reentrenamiento cuando la evaluación lo justifique.

### 16.7 Qué datos de entrenamiento produce el chat, y con qué límites

**Decidido por el usuario (2026-11-12):** el trabajo de imágenes para entrenar se hace aquí, con Claude en el chat, además del código que Claude escribe y corre en el equipo.

| Lo produce el código (sin costo por foto) | Lo produce Claude mirando las imágenes |
|---|---|
| Recortes de cada caja a resolución completa (galería, identidad) | Etiqueta de cada recorte: producto, grupo, competencia, no identificable |
| Exportación a YOLO / COCO (cajas y rieles) y carpetas por producto (galería) | Corrección de cajas propuestas: aceptar, borrar, unir las partidas, agregar las que faltan con coordenadas sobre un mapa con cuadrícula |
| Aumentos (reflejos, etiquetas de precio, desenfoque) y sintéticos con recortes reales pegados | Polígonos de rieles y zonas sobre mapas con cuadrícula |
| Entrenamientos en el equipo con GPU, lanzados desde una sesión allí | Estructura (apilada, parada, fondo), curaduría de la galería, negativos, análisis de errores |

**Límites:**
- Claude **no genera imágenes**: los sintéticos salen de código que pega recortes reales.
- Las cajas dibujadas desde cero son **aproximadas**: para el detector se corrigen las propuestas de la máquina. La precisión de las cajas agregadas a mano se mide con una muestra revisada por una persona.
- Claude **no cuenta** una foto completa sin propuestas.
- La suscripción tiene **límites de uso**: lotes de ~20 fotos por sesión, hojas livianas y todo guardado en archivos.
- Sigue haciendo falta la **validación humana** del 10–20 % (§16.3).
