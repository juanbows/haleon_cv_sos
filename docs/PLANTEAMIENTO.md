# Planteamiento — Sistema de Computer Vision para Góndolas de Farmacia

**Proyecto:** Haleon CV / Participación y Cumplimiento en Entrepaño
**Estado:** Definición — pre-desarrollo. No se ha entrenado ni escrito código.
**Última actualización:** 2026-10-13 (v7 — análisis del primer registro real, la liquidación de agosto de 2026: §2.9)
**Documento vivo:** se pule iterativamente antes de comprometer arquitectura.

---

## 0. Cómo leer este documento

| Sección | Para qué sirve |
|---|---|
| §0.1 **Resumen vigente** | **Leer primero.** El planteamiento actual en una página |
| §1 Objetivo | Qué problema resuelve y qué entrega |
| §2 Evidencia | Qué aprendimos de las fotos reales de muestra |
| §3 Estado del arte | Qué dice la literatura y qué decisiones cierra |
| §4 Arquitectura | El pipeline propuesto, etapa por etapa |
| §4.1 **Estrategia de modelado** | **Cómo se resuelve cada subproblema, alternativas, datos con 11 PDV, validación y ruta** |
| §4.2 **Análisis de fallas** | **Supuestos que pueden ser falsos, fallas por etapa, las 10 más peligrosas y los cambios de diseño que salen de ahí** |
| §5 **Inventario de componentes** | **Qué usamos tal cual, qué reentrenamos, qué construimos** |
| §6 Decisiones bloqueantes | Lo que el negocio debe definir antes de anotar |
| §7 Datos y anotación | Cómo conseguimos el dataset |
| §8 Métricas | Cómo sabemos si funciona |
| §9 Riesgos | Qué puede matar el proyecto |
| §10 Fases | Orden de ejecución propuesto |
| §11 Bitácora | Registro de decisiones, cambios de alcance y preguntas abiertas |

> Las secciones §2.1 a §2.7 son **evidencia histórica**: se escribieron antes de conocer el Plan Victoria. Sus hallazgos de geometría, resolución, apilamiento y tasa base siguen vigentes; lo que digan sobre "participación porcentual" o "mix" está superado.

---

## 0.1 Resumen vigente (v8, 2026-10-13) — leer primero

**Qué es.** Un **apoyo para el auditor** del Plan Victoria, el programa de fidelización de Haleon para droguerías independientes (11 PDV hoy). El sistema propone; el auditor decide.

**Qué recibe.**
- **Fotos originales (9–12 MP)** de cada zona Haleon: OTC, Cuidado Oral y Today.
- Las toma el equipo de campo y las envía a un grupo de WhatsApp **como documento**, que conserva la resolución y el EXIF. El usuario las descarga y las carga.
- La **ficha del PDV**: categoría, región, variante de cubo y tipo de mueble.

Las fotos de agosto (formulario, 0,44 MP, §2.9) fueron **solo ejemplo del formato**. Las 36 fotos de octubre fueron **ilustrativas** ([MODELO.md](MODELO.md) §2). Ninguna de las dos se usa para entrenar.

**Qué entrega.**
- **OTC:** por entrepaño y grupo, caras válidas, mínimo, cumple o no cumple, diferencias con el planograma, intrusos y partes no visibles.
- **Cuidado Oral:** caras de Sensodyne y Corega contra su mínimo.
- **Today:** completa o **alerta** con la referencia que falta.
- **En toda la medición:** novedades por sección, accionables y la liquidación prellenada, con **marcas de duda** donde el auditor debe mirar.

**Cómo, en 10 pasos:**

| # | Paso | Técnica | ¿Entrena? |
|---|---|---|---|
| 0 | Ingesta | HEIC; fecha y GPS del EXIF; orientación con chequeo por contenido; desenfoque de rostros; rechazo de capturas de pantalla y fotos comprimidas | Solo el chequeo de giro |
| 1 | Calidad | px/cm por la altura del riel, nitidez, reflejos, duplicados (avisa, no rechaza) | No |
| 2 | Rieles y zonas | Detector de rieles (Haleon, competencia, señalización) y **OCR del texto del riel**. Zona = tramo del riel; Today por su base o tira. Sin riel Haleon → "zona no encontrada" | Sí |
| 3 | Planograma de referencia | Ficha del PDV + tipo de entrepaño + cubo | No |
| 4 | Detectar las caras | Detector de 1 clase (pesos SKU-110K, ajuste fino), por mosaicos | Sí |
| 5 | Leer la estructura | Columnas, apilados, parados, fondo, por geometría | No al inicio |
| 6 | Identificar cada caja | Embeddings + galería + **OCR de la variante** → SKU → grupo; abstención; rechazo de no Haleon | Ajuste ligero |
| 7 | Desempatar con el planograma | Solo entre candidatos cercanos, con salvaguardas | No |
| 8 | Aplicar las reglas | Mínimos de OTC y Cuidado Oral, Today completa, diferencias, novedades, accionables | No |
| 9 | Revisión del auditor | Confirma lo marcado; sus correcciones alimentan el reentrenamiento | — |

**Decisiones firmes**

*Arquitectura*
- Detectar y reconocer por separado; el modelo entrega la **estructura** y el cumplimiento lo calcula un motor de reglas.
- Reconocimiento **a nivel SKU** (apariencia + OCR); el grupo sale del SKU. Las reglas cuentan Centrum, Scott, AdviTabs, Sensodyne, Corega y Today como grupo.
- El contenido se clasifica **sin suponer que coincide con el riel**. Solo cuenta lo que está dentro del tramo del riel: Scott y Centrum fuera de riel no cuentan.
- El planograma solo desempata. El **orden** es informativo, en OTC y en Cuidado Oral.
- Un VLM no cuenta caras.

*Reglas del plan*
- **Cuidado Oral se evalúa por caras.** Las opciones por ancho del plan son órdenes distintos (§2.8.10).
- **Today** no tiene mínimo. Está completa si tiene **todas las caras con todas las variedades** (7 caras de 6 referencias); si no, solo alerta.

*Datos y cómputo*
- **Datos:** campaña de captura propia con protocolo ([MODELO.md](MODELO.md) §2.5). Las droguerías fuera del programa entrenan la detección y el reconocimiento; las del programa sirven para evaluar el dictamen.
- **Cómputo:** el análisis y la inferencia corren en **CPU** en este equipo. El **entrenamiento** corre en **otro equipo con GPU**, con el mismo repositorio ([MODELO.md](MODELO.md) §6).

**Lo que más falta** (detalle en §11 y en [MODELO.md](MODELO.md) §11)
- Las **fotos definitivas**, separadas entre droguerías del programa y de fuera.
- **Verdad de campo:** la liquidación llenada, o el dictamen marcado por el auditor sobre las fotos nuevas.
- La fórmula del puntaje y si el orden puntúa (§6.13, §6.15).
- D4, D6 y D7. Si en Cuidado Oral Diamante con 110 cm el mínimo sube a 16. Cómo trata el plan el exhibidor Haleon de piso.
- Las reglas de criterio (pediátricos "si no caben", Voltaren "sin quitar espacio").
- Con qué teléfonos se captura, y el resto del protocolo.

**Construcción y analítica del modelo:** [MODELO.md](MODELO.md), con el pipeline, el protocolo, los datos, el entrenamiento, la evaluación, la analítica y la hoja de ruta M0–M4.

**Dónde está cada cosa:** reglas y planogramas en §2.8 · estrategia de modelado en §4.1 · **análisis de fallas en §4.2** · componentes en §5 · métricas en §8 · decisiones y preguntas en §11.

**Estado (2026-10-13)**
- **Modelo:** en definición, sin código de ML. Fase siguiente: M0, protocolo y campaña de fotos.
- **App web:** prototipo navegable en `web/`, con datos de demostración. Implementa:
  - el motor de reglas de OTC (C13);
  - el alineamiento con el planograma (C14);
  - el catálogo de planogramas (C19);
  - las fichas de PDV (C18);
  - el validador de calidad de foto (C1).

  Cuidado Oral y Today todavía no están en el motor. Ver `web/README.md`.
- **Datos:** fase D0 creada en Supabase, con RLS, Storage privado y la semilla del plan. La app aún no lee de la base. Ver [ARQUITECTURA_DATOS.md](ARQUITECTURA_DATOS.md) §11.

---

## 1. Objetivo

### 1.1 El problema real

El sistema audita la exhibición del **Plan Victoria**, el programa de fidelización de Haleon para droguerías independientes (detalle completo en §2.8). **Hoy hay 11 puntos de venta inscritos.**

Cada droguería está inscrita en una categoría — **Diamante, Oro, Plata o Bronce** — que define cuántos **entrepaños** debe dedicar a Haleon (5+, 4, 3 o 2). Para cada combinación de categoría, región (Costa / resto del país), variante de cubo y tipo de mueble, el programa define un **planograma**: qué grupos de producto van en cada entrepaño, el **mínimo de caras** por grupo, el **orden** de izquierda a derecha y qué va apilado o parado.

La auditoría mensual verifica ese planograma a partir de fotos. El resultado alimenta el indicador de **exhibición, que vale 50 de los 100 puntos** del programa; los otros 50 son la compra mínima mensual, que no es visible en una foto.

> La competencia es **Haleon contra Haleon**: se mide la ejecución del propio portafolio, no el share frente a terceros.
> La categoría **no la asigna el sistema**: es la de inscripción del PDV. El sistema dice si el PDV cumple la exhibición que su categoría exige.

### 1.2 Salidas del sistema

| # | Salida | Descripción |
|---|---|---|
| S1 | **Conteo de caras por grupo** | Caras válidas de cada grupo (Dolex Verdes, Dolex Rojos, Advil Adultos, Niños…) en cada entrepaño, aplicando las reglas de apilado |
| S2 | **Cumplimiento de mínimos** | Cada grupo contra su mínimo de caras según categoría y región: cumple / no cumple y cuántas faltan |
| S3 | **Cumplimiento de planograma** | Número de entrepaños, riel correcto, orden de izquierda a derecha, apilados y parados, comparados contra el planograma de referencia |
| S4 | **Alertas de intruso** | Producto no-Haleon dentro de un entrepaño asignado |
| S5 | **Voids / quiebres** | Huecos dentro del entrepaño asignado |
| S6 | **Puntaje de exhibición** | Aporte a los 50 puntos del indicador de exhibición (fórmula pendiente, §6.13) |

### 1.3 Delimitaciones explícitas del alcance

Esto define tanto lo que hay que hacer como lo que **no** hay que hacer:

| ✅ Dentro de alcance | ❌ Fuera de alcance |
|---|---|
| Detectar y clasificar SKUs Haleon dentro del entrepaño asignado | Clasificar productos de competencia por SKU |
| Marcar como **intruso** cualquier cosa que no sea de la marca dentro del entrepaño | Contar o hacer analítica sobre competencia |
| Nivel de granularidad: **SKU / variante**, agregado a **grupo** para el conteo | Distinguir **presentación** (20 vs 40 vs 200 tabletas) — con una posible excepción: Dolex Avanzado x10, por la regla de apilado (§6.12) |
| Detectar cubos exhibidores, apilados y productos parados | Inventario mínimo por SKU (no es observable en una foto frontal) |
| Solo los entrepaños asignados | El resto de la góndola |
| — | Productos recortados o en otras zonas fuera del entrepaño asignado |

### 1.4 Por qué este reencuadre simplifica el proyecto

1. **El denominador del share es cerrado y pequeño.** No hay que detectar exhaustivamente toda la categoría; basta el entrepaño asignado.
2. **No hace falta galería de competencia.** El reconocimiento de competencia se reduce a un problema binario de rechazo: "esto no es ninguno de mis SKUs".
3. **Se elimina el requisito más duro.** Distinguir presentaciones (20 vs 40 vs 200 tabletas) era el caso que exigía la resolución más extrema. Queda fuera.
4. **El catálogo objetivo es de decenas, no de miles.** Con presentaciones colapsadas, el universo de clases baja a un orden muy tratable.
5. **La contaminación de categoría deja de ser crítica.** Pañales, pilas y góndolas vecinas simplemente no entran al ROI.

### 1.5 Lo que este reencuadre hace *más* crítico

1. **Identificar correctamente cuál es el entrepaño asignado** pasa a ser la etapa de la que todo depende. Si se equivoca, todo lo demás es ruido.
2. **El umbral de rechazo open-set se convierte en una alarma de negocio.** Deja de ser un detalle técnico: es la salida S4 y tiene costo operativo si falla en cualquier dirección.
3. **El documento de participación objetivo es un insumo de primera clase.** Su taxonomía define las clases del modelo.
4. **La métrica que importa es el conteo exacto de caras por grupo** y, con él, el cumplimiento correcto de cada mínimo. Una cara de menos en un grupo con mínimo 3 puede tumbar el cumplimiento; el mAP y el top-1 no capturan eso.
5. **Cada PDV necesita su ficha** (categoría, región, variante de cubo, tipo de mueble) para saber contra cuál de los ~31 planogramas de referencia comparar.

---

## 2. Evidencia — análisis de las fotos de muestra

Se analizaron 3 fotografías reales de góndola proporcionadas como ejemplo representativo.

### 2.1 Características técnicas medidas

```
1.jpg   1600×1200   1.92 MP   267 KB   1.14 bits/píxel   sin EXIF
2.jpg   1288×1600   2.06 MP   357 KB   1.42 bits/píxel   sin EXIF
3.jpg    900×1600   1.44 MP   284 KB   1.61 bits/píxel   sin EXIF
```

**Hallazgo:** las tres topadas exactamente a 1600 px en el lado largo, sin EXIF, compresión agresiva. Firma de recompresión por WhatsApp. Un celular moderno captura ~12 MP; se pierde ~6× de información antes de que el modelo vea la imagen.

**Resolución efectiva estimada sobre la góndola**

| | Foto 1 (frontal) | Foto 3 (en ángulo) |
|---|---|---|
| Ancho útil góndola | ~1200 px / ~95 cm | ~500 px / ~95 cm |
| **Resolución** | **~12-13 px/cm** | **~5-6 px/cm** |
| Caja Dolex Niños (~8 cm) | ~100 px | ~45 px |
| Caja Centrum (~10 cm) | ~110×70 px | ~55×35 px |
| Palabra de variante ("FORTE", "ActivGel") | ~10-14 px de alto | ilegible |
| Texto "SILVER MEN +50" | ~6-8 px | ilegible |
| Texto "500 mg / 20 tabletas" | ilegible | ilegible |

**Impacto tras el reencuadre:** el requisito de resolución **baja**, porque ya no hay que leer la presentación. El nuevo listón es leer la **palabra de variante** en la cara frontal (FORTE, ActivGel, Avanzado, GRIPA MAX, ESPALDA Y CUELLO), que es tipografía mucho mayor. Aun así, a 10-14 px de alto está en el límite y en ángulo desaparece. **Arreglar la ingesta sigue siendo la acción de mayor ROI**, solo que ahora es "importante" y no "existencial".

### 2.2 Variabilidad geométrica observada

La premisa de "fotos muy parecidas" es **falsa en geometría** y **cierta en contenido**.

| | Foto 1 | Foto 2 | Foto 3 |
|---|---|---|---|
| Orientación | Apaisada | Vertical | Vertical |
| Aspect ratio | 4:3 | 4:5 | 9:16 |
| Ángulo de cámara | Casi frontal, leve contrapicado | Frontal, contrapicado fuerte | **~25-30° lateral** |
| Encuadre | Góndola + 2 vecinas | Recorte cercano | Góndola completa, lejana |
| Iluminación | Fluorescente, brillos en satinado | Pareja | Más oscura, sombra a la derecha |
| Entrepaños visibles | 4 (el inferior cortado) | 6 | 6 |

Constante y aprovechable: mismo portafolio, mismos empaques, mismos rieles, misma cadena.

### 2.3 Inventario de producto observado

**Portafolio Haleon — el universo de clases del modelo**
Dolex (Multi Síntomas, Rápida Acción, Avanzado, ActivGel, Forte, Bebés 1-24m, Niños 2+, Niños 7+) · Advil (Gripa, Gripa Max, Ultra, Espalda y Cuello, Max, FEM, TEENS, Children Suspensión) · Centrum (Advance, Men, Women, Silver +50, Silver Men, Silver Women) · Scott emulsión · Voltaren Emulgel · Caltrate

→ Del orden de **25-30 SKUs** una vez colapsadas las presentaciones. Muy tratable.

**Todo lo demás → intruso o fuera de ROI**
Dolofen · Dolicox · Apronax · X Ray Dol · Ibuflash · MK · Nosalgina · Cebión · Mucosina · Zin-Vit C · CDZ · Vick · Bisolvon · Broncochem · Bronsinex · Brontol · Flemalis · pañales · pilas · fórmulas en lata · antibióticos al fondo

No se clasifican. Solo importa si están **dentro** de un entrepaño asignado → alerta.

### 2.4 Rieles promocionales identificados — el marcador del entrepaño asignado

Bandas horizontales de alto contraste instaladas por la propia marca, que cruzan todo el ancho del módulo:

1. `EL PODER DE COMBATIR 9 SÍNTOMAS DE LA GRIPA` — azul, Dolex
2. `PRUEBA DOLEX 5X VECES MÁS RÁPIDO` — rojo/blanco, Dolex
3. `MÁXIMA POTENCIA ALIVIA DOLORES FUERTES DE ESPALDA Y CUELLO` — morado/amarillo, Advil
4. `ALIVIA LA FIEBRE Y EL DOLOR EN 15 MINUTOS` — verde, Dolex Niños
5. `22 VITAMINAS & MINERALES EN 1 SOLA TABLETA` — rosa, Centrum

Más cenefas de sección: `Comerciales` (azul) y `OTC` (naranja).

**Con el nuevo alcance, los rieles pasan de ser útiles a ser la pieza estructural del sistema.** Sirven para:

| Uso | Por qué |
|---|---|
| **Identificar el entrepaño asignado** | Un riel Haleon marca un entrepaño de la marca. Es la hipótesis a validar (§6.1) |
| Delimitar el ROI horizontal | El riel abarca exactamente el ancho del módulo asignado |
| Detectar la fila de estante | Más robusto que Hough sobre bordes de producto |
| Rectificar | Sus 4 esquinas forman un rectángulo de aspecto conocido |
| Escala px → cm | Largo físico conocido del riel → participación lineal en cm reales |
| Cumplimiento de POP | ¿Está instalado el riel correcto, en el entrepaño correcto? Es una salida en sí misma |

### 2.5 Fenómenos observados que condicionan el diseño

| # | Observación | Dónde se ve | Consecuencia **con el nuevo alcance** |
|---|---|---|---|
| O1 | Apilamiento vertical | Foto 3: bloque Advil Children 4×3 = 12 cajas. Foto 2: Dolex Niños ×2, Advil Ultra ×2 | Define la unidad de participación — ver §6.2 |
| O2 | Segunda fila al fondo | Foto 2: Cefalexina y Amoxicilina detrás de la fila de Advil | **Doble impacto:** infla el mix Y puede disparar falsas alertas de intruso |
| O3 | Contaminación de categoría | Foto 1: pañales, pilas, góndolas vecinas. Foto 3: latas de fórmula | **Degradado a bajo** — fuera del entrepaño asignado, se descarta sin procesar |
| O4 | Orden de rieles variable entre tiendas | Comparación foto 1 vs 2 vs 3 | El entrepaño asignado se identifica **por el riel**, no por posición fija |
| O5 | Cajas idénticas contiguas | 4× Advil Espalda y Cuello pegadas, bloque de 12 Advil Children | Caso patológico de NMS — afecta directo al conteo del mix |
| O6 | **Dolex vs Dolofen adyacentes** | Foto 3, estante C | **Reencuadrado:** ya no es clasificación sino **rechazo**. Si Dolofen está en el entrepaño Haleon → alerta. Confundirlo con Dolex = alerta perdida + mix inflado |
| O7 | Familia Centrum casi idéntica | Fotos 1, 2, 3 | Depende de §6.4: ¿son SKUs distintos en el documento de participación? |
| O8 | Etiquetas de precio **sobre el producto** | Advil Espalda y Cuello, Scott, Advil Gripa Max | Ocluyen packaging → riesgo de falsa alerta de intruso |
| O9 | Brillos en empaque satinado | Advil Gripa Max, foto 1 | Evitar flash; aumentar con glare |
| O10 | Huecos de anaquel reales | Foto 1: estante 1 (~25 cm), estante 3 (~35 cm) | Salida S5, medible en cm dentro del entrepaño |
| O11 | **Producto de competencia recortado en el borde** | Bordes de foto 1 y 3 | Nuevo: define regla de solape parcial con el entrepaño — §6.5 |

> **Lectura v6:** donde esta tabla dice "mix" o "unidad de participación", léase **conteo de caras por grupo** (§2.8.3). O7 ya no aplica: Centrum se mide como un solo grupo.

### 2.6 Casos adversariales — ahora divididos en dos tipos

**Tipo A — Confusión entre SKUs Haleon** (afecta el conteo por grupo y el orden: S1, S2, S3)
- Dolex Rápida Acción ↔ Dolex Avanzado ↔ Dolex ActivGel (los tres verdes)
- Advil Gripa ↔ Advil Gripa Max ↔ Dolex Multi Síntomas (los tres azules)
- ~~Centrum Men ↔ Women ↔ Silver +50 ↔ Silver Men ↔ Silver Women ↔ Advance~~ *(ya no aplica: se cuenta como Total Centrum)*
- Dolex Niños 2+ ↔ Dolex Niños 7+ ↔ Dolex Bebés 1-24m
- Advil Max ↔ Dolex Forte (ambos rojos)

**Tipo B — Fallo de rechazo: intruso aceptado como Haleon** (afecta la alerta S4)
- **Dolofen ↔ Dolex ActivGel** — verde, acetaminofén, diseño análogo. Caso #1
- Dolofen Xtra ↔ Dolex Forte
- Advil TEENS (verde, Haleon) ↔ cualquier competidor verde — riesgo inverso: falsa alerta sobre producto legítimo
- Genéricos de acetaminofén en caja blanca ↔ Centrum

Ambos tipos se reportan como métricas separadas. El Tipo B es más costoso: una alerta falsa manda a alguien a revisar un entrepaño que está bien.

---

## 2.7 Lectura del caso canónico

> El usuario confirma que **la foto 1 es representativa del formato esperado**: frontal, góndola completa, 3-4 entrepaños visibles. Esta sección la recorre bajo el alcance de §1 para hacer el problema concreto.

> ⚠️ **Contexto histórico:** este análisis es **anterior al documento del Plan Victoria** (§2.8). Sus conclusiones sobre geometría, apilamiento, resolución y tasa base de intrusos siguen vigentes. Las de participación porcentual (§2.7.2, §2.7.3) quedaron superadas: el programa mide caras contra mínimos, no porcentajes. El ejercicio sigue siendo útil como evidencia de por qué la unidad de medida tenía que venir del negocio y no de una decisión técnica.

### 2.7.1 Qué hay en cada entrepaño

| Entrepaño | Riel (POP) | Contenido observado | ¿Coherente con el riel? |
|---|---|---|---|
| **E1** | `9 SÍNTOMAS DE LA GRIPA` (Dolex) | Dolex Multi Síntomas · Advil Gripa · Advil Gripa Max ×3 · **hueco grande** · Centrum (Women, Men, Advance, Silver Men +50, Silver Women) · Scott ×2 | ❌ **No.** Hay Centrum y Scott sobre un riel de Dolex Gripa |
| **E2** | `PRUEBA DOLEX 5X` | Dolex Rápida Acción ×2 · Avanzado · ActivGel · Forte ×2 · Bebés · Niños 2+ ×3 · Niños 7+ · Advil Children ×2 | ⚠️ Casi. Solo los 2 Advil Children al final |
| **E3** | `MÁXIMA POTENCIA ESPALDA Y CUELLO` (Advil) | **hueco grande** · Advil Ultra · Espalda y Cuello ×4 · Max ×2 · FEM · Voltaren | ✅ Sí |
| **E4** | ninguno | Bisolvon · Flemalis · Notusin · Broncochem · COF-COF · Bronsinex · Brontol… | — No asignado a Haleon |

**Hallazgo 1 — el riel marca el entrepaño, pero no dicta qué SKUs van encima.**
En E1 hay Centrum y Scott sobre un riel de Dolex Gripa. Es decir: el riel es un buen **delimitador geométrico**, pero no es una regla de pertenencia. La pertenencia la define el documento de participación, no el POP.

Corolario: el riel sigue sirviendo para §6.1, pero **no se puede usar la marca del riel para validar qué hay encima**. Hacerlo generaría falsas alertas sobre Centrum y Scott, que son Haleon legítimo.

**Hallazgo 2 — E4 confirma el contraste.** Un entrepaño sin riel y con producto mayoritariamente no-Haleon. Es la evidencia a favor de la hipótesis "riel ⇒ entrepaño asignado", aunque con una sola foto no basta.

### 2.7.2 El riel como denominador

El riel de cada entrepaño abarca **de montante a montante**, el ancho completo del módulo. Los productos ocupan menos.

```
E3:  [◄──────────────── riel = ancho total del módulo ────────────────►]
     [──── hueco ~30% ────][Ultra][EyC ×4][Max ×2][FEM][Voltaren]
```

Esto da algo muy útil: **el riel define el 100% del espacio disponible**, y los productos el numerador. No hace falta estimar los límites del anaquel por otra vía.

Pero abre una pregunta de negocio que no estaba planteada:

> ¿La participación se calcula sobre el **ancho del riel** (espacio disponible) o sobre el **espacio efectivamente ocupado**?

- **Sobre el riel:** un hueco baja la participación de todos. Refleja "no estás llenando tu espacio". En E3 el hueco es ~30% → todos los Advil quedan penalizados.
- **Sobre lo ocupado:** la participación es relativa entre lo que hay. Los huecos se reportan aparte (S5).

Son dos sistemas de incentivos distintos. → nueva pregunta §6.9.

### 2.7.3 El problema medido: tres definiciones, tres respuestas incompatibles

Medición aproximada sobre **E2** (el entrepaño más limpio), en píxeles de esta foto:

| SKU | Facings | Ancho lineal (px) |
|---|---|---|
| Dolex Rápida Acción | 2 | 274 |
| Dolex Avanzado | 1 | 95 |
| Dolex ActivGel | 1 | 95 *(comparte x con Avanzado — ver 2.7.4)* |
| Dolex Forte | 2 | 170 |
| Dolex Bebés 1-24m | 1 | 70 |
| Dolex Niños 2+ | 3 | 210 |
| Dolex Niños 7+ | 1 | 78 |
| Advil Children | 2 | 144 |
| **Total** | **13** | **~1041 ocupado / ~1180 de riel** |

Participación resultante según la definición:

| SKU | Por **facings** | Por **lineal / ocupado** | Por **lineal / riel** |
|---|---|---|---|
| **Dolex Rápida Acción** | **15.4 %** | **26.3 %** | **23.2 %** |
| **Dolex Niños 2+** | **23.1 %** | **20.2 %** | **17.8 %** |

**Este es el hallazgo central de la sección.** No es que los números cambien un poco: **los dos SKUs intercambian el primer lugar.**

- Por conteo de facings, Dolex Niños 2+ es el SKU dominante del entrepaño (23.1 % vs 15.4 %).
- Por espacio lineal, el dominante es Dolex Rápida Acción (26.3 % vs 20.2 %).

Si el documento de participación dice *"Dolex Rápida Acción debe representar el 25 %"*, una definición dice **cumple** y la otra dice **está 10 puntos por debajo**. La misma foto, la misma tienda, dos categorías de cumplimiento distintas.

Por área (cm²) la divergencia sería aún mayor: las cajas de Rápida Acción son las más altas *y* las más anchas del entrepaño.

> **Conclusión:** §6.2 no es una decisión técnica que podamos tomar por criterio de ingeniería. Es la definición del producto. Hay que leerla del documento de participación **antes de anotar una sola imagen**, porque además determina qué se anota.

### 2.7.4 Problema nuevo: exhibidores escalonados (displays en grada)

Dos zonas de esta foto rompen el supuesto de "una fila de facings":

**Bloque Centrum (E1)** — no es una fila. Es una disposición 2D: Women arriba, Men en medio, Advance abajo, y a la derecha una segunda columna con Silver Men +50 y Silver Women. **Son SKUs distintos ocupando el mismo espacio lineal, a distintas alturas.**

**Zona Dolex Multi Síntomas / Advil Gripa (E1)** y **Dolex Avanzado / ActivGel (E2)** — hay una grada o riser: el producto de atrás está elevado y es plenamente visible. **No es back-stock, es un facing legítimo.**

Consecuencias, las tres adversas:

| Supuesto previo | Por qué se rompe | Corrección |
|---|---|---|
| "Un apilado vertical es el mismo SKU" → voto de columna en el re-ranking (§4 etapa 4) | En el bloque Centrum, la columna tiene Women encima de Men | **Anular el voto de columna** salvo que el embedding también coincida |
| "Más alto y más atrás = back-stock, no cuenta" (C6b) | El producto sobre una grada está elevado y sí cuenta | C6b debe distinguir **facing elevado en grada** de **back-stock detrás de una fila** |
| "Cada SKU ocupa un tramo lineal propio" | Centrum Women y Centrum Men comparten los mismos cm lineales | Definir si comparten el tramo, lo dividen, o si en grada se mide por área |

Esto vuelve a C6b bastante más difícil de lo escrito en v2, y agrega la pregunta §6.10.

### 2.7.5 Problema nuevo: la alerta de intruso sufre colapso de precisión

En esta foto, sobre los tres entrepaños asignados, **hay cero intrusos**. Todo es Haleon: Dolex, Advil, Centrum, Scott, Voltaren.

Eso es representativo, y es un problema. La alerta de intruso es un **evento raro**, y los eventos raros castigan brutalmente la precisión:

```
Supuestos:   ~40 facings por foto (3 entrepaños × ~13)
             intrusos reales en ~10 % de las fotos, ~1 por foto cuando ocurren
             → 0.1 alertas verdaderas esperadas por foto

Si la tasa de falso positivo por facing es 2 %:
             → 0.8 alertas falsas por foto
             → PRECISIÓN = 0.1 / (0.1 + 0.8) = 11 %
```

**Nueve de cada diez alertas serían falsas.** El sistema perdería la confianza del equipo de campo en la primera semana.

Para alcanzar una precisión del 80 % con esa tasa base, la tasa de falso positivo por facing debe bajar a **≈0.06 %** — un error cada ~1.700 facings. Es un requisito severo, muy por encima de lo que sugiere la intuición.

Implicaciones de diseño:
- El umbral de rechazo debe operar en un punto **muy conservador**: alta precisión, aceptando recall bajo. Es preferible perder intrusos que inundar de falsas alertas.
- Conviene una **verificación en dos etapas**: el umbral marca candidatos, y una segunda comprobación (OCR de la marca, o un segundo umbral más estricto) confirma antes de emitir.
- Preferir **abstención** ("no identificable") sobre alerta cuando hay duda. Un facing no identificado es una nota, no una alarma.
- Reportar la alerta con **evidencia visual** (el crop) para que el humano descarte en segundos.
- Reconsiderar el mecanismo: quizá no "alerta por facing" sino **"alerta por entrepaño"** cuando la evidencia agregada es fuerte.

### 2.7.6 Resolución — reevaluación sobre esta foto y el nuevo requisito

Con la presentación fuera de alcance, el listón es leer la **palabra de variante**. Verificación sobre esta imagen:

| Texto | Legible a esta resolución |
|---|---|
| `GRIPA MAX`, `ESPALDA Y CUELLO`, `MAX`, `ULTRA`, `FEM` (Advil) | ✅ Cómodo |
| `Rápida acción`, `Avanzado`, `ActivGel`, `Forte` (Dolex) | ✅ Legible |
| `Niños 2+`, `7+`, `Bebés 1-24 meses` | ✅ Cómodo |
| `WOMEN`, `MEN` (Centrum) | ⚠️ Al límite |
| `SILVER MEN +50`, `SILVER WOMEN`, `ADVANCE` | ⚠️ Muy al límite |

**Corrección honesta del diagnóstico de §2.1:** en una toma frontal como esta, la resolución actual es **marginalmente suficiente** para nivel de variante. No es el muro infranqueable que describía v1, porque ese diagnóstico apuntaba a la presentación, que ya no se pide.

Pero el margen es nulo:
- En una toma en ángulo (foto 3) desaparece.
- La familia Centrum queda justo en el borde, y es la que más SKUs aporta.
- Sin margen, cualquier degradación (sombra, desenfoque, sticker) empuja hacia el error — y un error de reconocimiento cerca del umbral se convierte en **falsa alerta de intruso**, que por §2.7.5 es el error más caro.

**Reencuadre de R4:** arreglar la ingesta deja de ser existencial y pasa a ser **la forma más barata de comprar margen de seguridad** para la alerta de intruso. Sigue siendo alta prioridad, por una razón distinta a la que se creía.

---

## 2.8 El documento de participación: Plan Victoria

> Fuente: *AV Plan Victoria SWAT 3, julio 2026 (Interno-Maestro)*, 25 páginas, vigente desde el 01-jul-2026. Documento de **uso interno con prohibición de reproducción**: no se versiona en el repo (ver `.gitignore`). Aquí solo se extraen las reglas que el sistema debe evaluar.
> **Hoy hay 11 puntos de venta en el programa.**

### 2.8.1 Qué es

Programa de fidelización de Haleon para **droguerías independientes**. Vigencia de 10 meses (feb–nov), medición y pago **mensual** al PDV vía tarjeta. El cumplimiento tiene **2 indicadores de 50 puntos cada uno**:

| Indicador | Qué mide | ¿Lo mide el sistema de CV? |
|---|---|---|
| **Transferencia** | Compra mensual mínima del PDV | ❌ No — es dato comercial |
| **Exhibición en entrepaños** | Número de caras y de entrepaños (planometría) | ✅ **Sí — este es el alcance del modelo** |

### 2.8.2 Categorías

La categoría **no la asigna el sistema**: es el nivel en el que está inscrita la droguería, y define cuántos entrepaños debe tener y qué exigencia de caras aplica.

| Categoría | Entrepaños** | Pago PDV mensual | Transferencia mínima mensual |
|---|---|---|---|
| Diamante | 5 o más | $212.000 | $2.400.000 |
| Oro | 4 | $169.000 | $2.020.000 |
| Plata | 3 | $127.000 | $1.460.000 |
| Bronce | 2 | $84.000 | $900.000 |

\*\* +1 entrepaño de Cuidado Oral (Sensodyne / Corega) y +1 de Today (preservativos), en el "entrepaño más caliente".

⚠️ **Inconsistencia en el documento:** la página de transferencias mínimas dice Bronce = 3 entrepaños; la de indicadores y el planograma de Bronce muestran **2**. Se asume 2.

### 2.8.3 La unidad de medida es el número de caras

**Resuelve §6.2:** no es lineal ni área. Cada entrepaño exige un **mínimo de caras por grupo**. Los grupos son familias de marca, no SKUs individuales — y en Dolex, **el grupo lo define el color del empaque** (Dolex Verdes vs Dolex Rojos).

Exigencia de caras por categoría y región (Total País sin Costa; Costa difiere donde se indica):

| Grupo | Diamante | Oro | Plata | Bronce |
|---|---|---|---|---|
| Dolex Verdes | 5 (Costa: **7**) | 5 (Costa: **6**) | 4 | 2 |
| Dolex Rojos | 3 | 3 | 2 | 1 |
| Total Voltaren | 2 | 1 | 1 | 1 |
| Total Advil Adultos | 6 (Costa: **4**) | 5 (Costa: **4**) | 3 | 2 |
| Advil Espalda y Cuello | 3 | 3 | 3 | 1 |
| Total Niños | 16 | 6 | 6 | 4 |
| Total Antigripales | 4 | 3 | 2 | 2 |
| Advil Gripa Max | 3 | 3 | 2 | 1 |
| Total AdviTabs | 3 | 3 | 2 | 2 |
| Total Scott | 5 | 3 | 2 | — |
| Total Centrum | 6 | 5 | 4 | 3 |

Todos los valores, incluidos los de Costa, están verificados contra las imágenes de las tablas de medición del documento.

### 2.8.4 Composición de cada entrepaño

Los entrepaños se numeran por **prioridad**, no por posición física. La composición **cambia según la categoría**:

| Prioridad | Diamante | Oro | Plata | Bronce |
|---|---|---|---|---|
| 1 | Dolex adultos + Voltaren | Dolex adultos + Voltaren | Dolex adultos + Niños | Dolex + Advil adultos + Voltaren |
| 2 | Advil adultos | Advil adultos | Advil adultos + Voltaren | Antigripales + Niños + Centrum |
| 3 | Niños | Niños + Scott + Centrum | Antigripales + Centrum + Scott | — |
| 4 | Antigripales | Antigripales | — | — |
| 5 | Scott + Centrum | — | — | — |

Cada entrepaño lleva su riel: *"5X Más Rápido / Alivio efectivo del dolor"* (Dolex), *"Alivia dolores fuertes de espalda y cuello"* (Advil), *"Eficaz contra la fiebre y el dolor"* (Niños), *"Alivio al instante del dolor de garganta"* (Antigripales), *"El multivitamínico más completo del mercado"* (Centrum).

**Corrige §2.7.1:** el riel **sí** está asociado a un tipo de entrepaño en el programa. La foto canónica tenía rieles de una campaña anterior (*"9 síntomas de la gripa"*, *"22 vitaminas"*) y un E1 mezclado, que bajo el Plan Victoria es simplemente un entrepaño fuera de norma. Consecuencia: el riel sirve para saber **qué tabla de exigencia aplicar** a ese entrepaño. Sigue sin servir para declarar intruso a un producto Haleon (ver 2.8.6).

Regla de expansión: con más de 5 entrepaños se mantiene la prioridad — con 6 se duplica la prioridad 1 (Dolex); con 7, la 1 y la 2 (Advil).

En **Costa**, Voltaren pasa del entrepaño 1 (Dolex) al 2 (Advil) en Diamante y Oro. Las variantes **con cubo** reordenan los entrepaños de Advil y antigripales. Todo el detalle está en §2.8.7.

### 2.8.5 Reglas de conteo — afectan directamente al modelo

| Regla | Implicación |
|---|---|
| **Caras apiladas solo valen** para Centrum, Dolex Activgel, Dolex Avanzado **x10**, Advil Fem y Advil Gripa Max; y en pediátricos solo si los 16 frascos no caben (solo Diamante y mueble multimarca) | Resuelve §6.10. El conteo de apiladas depende del **SKU**, no solo del grupo → el reconocimiento debe llegar a SKU para decidir si una cara apilada cuenta |
| Dolex Avanzado **x10** es la única presentación de Avanzado con apilado válido | ⚠️ **Choca con "sin presentación"**: para esta regla sí importa la presentación (x10 vs x100/x200). Ver §6.12 |
| **Cubos** (exhibidores de AdviTabs y Advil Gripa Max): valen como caras, **no** como inventario; con cubo se extiende la excepción de apilado a Advil Adultos, Gripa Max y AdviTabs | Nueva clase a detectar: `cubo_exhibidor`. Cambia la regla de apilado según su presencia |
| Voltaren: apilado válido si es frontal y no le quita espacio a analgésicos adultos | Requiere orientación y relación espacial |
| Sensodyne y Voltaren son las **únicas** que pueden exhibirse **paradas** | Nueva señal: orientación del empaque |
| Se pueden incluir referencias adicionales si se cumple el mínimo de caras | Un SKU Haleon fuera de la tabla **no es intruso** |

### 2.8.6 Qué resuelve y qué abre

| Pregunta | Estado tras el documento |
|---|---|
| §6.0 ¿"marca" = Haleon o cada marca? | ✅ **Haleon**, medido por **grupos** de familia dentro de entrepaños con composición definida |
| §6.2 Unidad de participación | ✅ **Número de caras** por grupo, contra un mínimo |
| §6.3 Desviación → categoría | ✅ Parcial: la categoría es de inscripción; el sistema aporta el indicador de exhibición (50 pts). **Abierto:** ¿cumplimiento binario o proporcional? |
| §6.4 Lista de SKUs | ✅ 25 SKUs OTC y vitaminas + 11 de Cuidado Oral + 6 Today. Centrum Men/Women/Silver son SKUs distintos pero se miden como **Total Centrum** |
| §6.6 ¿Orden o posición? | ✅ **Sí importa**: el planograma prescribe secuencia izquierda→derecha y posición vertical (ver §2.8.7) |
| §6.14 Grupos anidados | ✅ Son **disjuntos**: Espalda y Cuello, Gripa Max y AdviTabs se cuentan aparte (ver §2.8.7) |
| §6.9 Denominador | ✅ Deja de aplicar: no hay porcentajes, hay mínimos |
| §6.10 Exhibidores escalonados | ✅ Reglas explícitas de apilado por SKU |

**Cambio conceptual de fondo:** el problema ya no es estimar un *mix porcentual*, es **contar caras por grupo y verificar mínimos**. Es más simple de medir y más fácil de auditar, pero el error de conteo es ahora la métrica crítica: una cara de menos en Dolex Rojos (mínimo 3) puede tumbar el cumplimiento.

### 2.8.7 Planograma de referencia: orden y posición dentro del entrepaño

Además del mínimo de caras, cada planograma del documento muestra **qué SKUs van, en qué orden de izquierda a derecha y en qué posición vertical** (a ras de anaquel, apilado o parado). Es un planograma completo, no solo una tabla de conteos.

Notación: `×n` = caras de frente · `[apil.]` = apilado sobre el anterior · `[parado]` = exhibido de pie · `→` = siguiente posición a la derecha.

#### Diamante — Total País sin Costa (5 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X / Alivio efectivo del dolor** | Dolex Rápida Acción ×3 → Dolex Avanzado ×1 → Dolex ActivGel ×1 → Dolex Forte ×3 → Voltaren ×2 [parado] | Verdes 5 · Rojos 3 · Voltaren 2 |
| **2 · Alivia dolores fuertes de espalda y cuello** | Advil Ultra ×2 → Advil Espalda y Cuello ×3 → Advil Max ×3 → Advil Fem ×1 [apil. sobre el último Max] | Adultos 6 (Ultra 2 + Max 3 + Fem 1) · EyC 3 |
| **3 · Eficaz contra la fiebre y el dolor** | Dolex Bebés 1-24 ×3 → Dolex Niños 2+ frasco ×7 → Dolex Niños 2+ caja ×1 → Dolex Niños 7+ ×2 → Advil Children ×3 | Niños 16 |
| **4 · Alivio al instante del dolor de garganta** | Dolex Gripa Multi Síntomas ×2 → Dolex Gripa ×1 → Advil Gripa ×1 → Advil Gripa Max ×3 → AdviTabs ×3 (1 abajo + 2 [apil.]) | Antigripales 4 · Gripa Max 3 · AdviTabs 3 |
| **5 · El multivitamínico más completo** | Scott ×5 → Centrum ×6 (Advance, Women, Men, Silver, Silver Women, Silver Men) | Scott 5 · Centrum 6 |

#### Oro — Total País sin Costa (4 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X** | Dolex Rápida Acción ×3 → Dolex Avanzado ×1 → Dolex ActivGel ×1 → Dolex Forte ×3 → Voltaren ×1 [parado] | Verdes 5 · Rojos 3 · Voltaren 1 |
| **2 · Espalda y cuello** | Advil Ultra ×2 → Advil Espalda y Cuello ×3 → Advil Max ×2 → Advil Fem ×1 [apil. sobre el último Max] | Adultos 5 · EyC 3 |
| **3 · Fiebre y dolor** | Dolex Bebés 1-24 ×1 → Dolex Niños 2+ frasco ×1 → Dolex Niños 2+ caja ×1 → Dolex Niños 7+ ×1 → Advil Children ×2 → Scott ×3 → Centrum ×5 | Niños 6 · Scott 3 · Centrum 5 |
| **4 · Garganta** | Dolex Gripa Multi Síntomas ×2 → Advil Gripa ×1 → Advil Gripa Max ×3 → AdviTabs ×3 (1 abajo + 2 [apil.]) | Antigripales 3 · Gripa Max 3 · AdviTabs 3 |

#### Plata — Total País (3 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X** | Dolex Rápida Acción ×2 → Dolex ActivGel ×1 con Dolex Avanzado [apil. encima] → Dolex Forte ×2 → Dolex Bebés 1-24 ×1 → Dolex Niños 2+ ×2 → Dolex Niños 7+ ×1 → Advil Children ×2 | Verdes 4 · Rojos 2 · Niños 6 |
| **2 · Espalda y cuello** | Advil Ultra ×2 → Advil Espalda y Cuello ×3 → Advil Max ×1 → Advil Fem ×1 → Voltaren ×1 [parado] | Adultos ≥3 · EyC 3 · Voltaren 1 |
| **3 · Garganta** | Dolex Gripa Multi Síntomas ×1 → Advil Gripa ×1 → Advil Gripa Max ×2 [uno apil. sobre otro] → AdviTabs ×2 → Centrum ×4 (Women, Men, Silver Women, Silver Men) → Scott ×2 | Antigripales 2 · Gripa Max 2 · AdviTabs 2 · Centrum 4 · Scott 2 |

#### Bronce — Total País (2 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X** | Dolex Rápida Acción ×1 → Dolex ActivGel ×1 → Dolex Forte ×1 → Advil Ultra ×1 → Advil Espalda y Cuello ×2 → Advil Max ×1 → Voltaren ×1 [parado] | Verdes 2 · Rojos 1 · Adultos 2 · EyC ≥1 · Voltaren 1 |
| **2 · Garganta** | Dolex Gripa Multi Síntomas ×1 → Advil Gripa ×1 → Advil Gripa Max ×1 → AdviTabs ×2 [apil.] → Advil Children ×1 → Dolex Bebés 1-24 ×1 → Dolex Niños 2+ ×1 → Dolex Niños 7+ ×1 → Scott ×1 → Centrum ×3 [columna apilada: Silver, Women, Advance] | Antigripales 2 · Gripa Max 1 · AdviTabs 2 · Niños 4 · Centrum 3 |

#### Diamante — Costa (5 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X** | Dolex Rápida Acción ×4 → Dolex Avanzado ×1 → Dolex ActivGel ×2 → Dolex Forte ×3 | Verdes 7 · Rojos 3 |
| **2 · Espalda y cuello** | Advil Ultra ×2 → Advil Espalda y Cuello ×3 → Advil Max ×2 → Advil Fem ×1 [apil. sobre el último Max] → Voltaren ×2 [parado] | Adultos 5 (mín. 4) · EyC 3 · Voltaren 2 |
| **3 · Fiebre y dolor** | Igual que sin Costa: Dolex Bebés 1-24 ×3 → Dolex Niños 2+ frasco ×7 → Dolex Niños 2+ caja ×1 → Dolex Niños 7+ ×2 → Advil Children ×3 | Niños 16 |
| **4 · Garganta** | Igual que sin Costa: Dolex Gripa Multi Síntomas ×2 → Dolex Gripa ×1 → Advil Gripa ×1 → Advil Gripa Max ×3 → AdviTabs ×3 (1 abajo + 2 [apil.]) | Antigripales 4 · Gripa Max 3 · AdviTabs 3 |
| **5 · Multivitamínico** | Igual que sin Costa: Scott ×5 → Centrum ×6 | Scott 5 · Centrum 6 |

#### Oro — Costa (4 entrepaños)

| Prioridad · Riel | Secuencia izquierda → derecha | Verificación |
|---|---|---|
| **1 · Dolex 5X** | Dolex Rápida Acción ×4 → Dolex Avanzado ×1 → Dolex ActivGel ×1 → Dolex Forte ×3 | Verdes 6 · Rojos 3 |
| **2 · Espalda y cuello** | Advil Ultra ×2 → Advil Espalda y Cuello ×3 → Advil Max ×1 → Advil Fem ×1 → Voltaren ×1 [parado] | Adultos 4 · EyC 3 · Voltaren 1 |
| **3 · Fiebre y dolor** | Igual que sin Costa: Dolex Bebés 1-24 ×1 → Dolex Niños 2+ frasco ×1 → Dolex Niños 2+ caja ×1 → Dolex Niños 7+ ×1 → Advil Children ×2 → Scott ×3 → Centrum ×5 | Niños 6 · Scott 3 · Centrum 5 |
| **4 · Garganta** | Igual que sin Costa: Dolex Gripa Multi Síntomas ×2 → Advil Gripa ×1 → Advil Gripa Max ×3 → AdviTabs ×3 (1 abajo + 2 [apil.]) | Antigripales 3 · Gripa Max 3 · AdviTabs 3 |

**Qué cambia en Costa respecto al resto del país:**
- **Más Dolex verdes:** Rápida Acción sube de 3 a **4** caras, y en Diamante ActivGel sube a 2.
- **Menos Advil adultos:** el mínimo baja (Diamante 6 → 4, Oro 5 → 4).
- **Voltaren se muda al entrepaño de Advil** y deja de estar en el de Dolex, que queda solo con verdes y rojos.
- Niños, antigripales y vitaminas no cambian.

#### Variantes con cubo — vigentes desde julio 2026

Para Diamante, Oro y Plata el documento muestra, junto al plano actual, dos variantes alternativas: **con cubo AdviTabs** y **con cubo Advil Gripa Max**. Bronce no tiene variante con cubo.

Reglas de las variantes:
- Los cubos **sí** valen como caras, **no** como inventario.
- Con cubo se extiende la excepción de caras apiladas a **Advil Adultos, Advil Gripa Max y AdviTabs**.
- **Solo cambian dos entrepaños:** el de Advil adultos y el de antigripales. Dolex adultos, Niños y Multivitamínico quedan igual que en el plano actual de su categoría y región.
- El cubo siempre **abre el entrepaño por la izquierda**.

**Entrepaño de Advil adultos con cubo** (igual en ambas variantes de cubo):

| Categoría · Región | Secuencia izquierda → derecha |
|---|---|
| Diamante sin Costa | Exhibidor grande Advil Espalda y Cuello → EyC ×3 → columna Ultra ×2 [apil.] → columna Max ×2 [apil.] → columna Fem [arriba] / Max [abajo] *(Voltaren sigue en el entrepaño de Dolex)* |
| Diamante Costa | Exhibidor grande EyC → EyC ×2 [apil.] → Ultra ×2 → Max ×1 → columna Fem [arriba] / Max [abajo] → Voltaren ×2 [parado] |
| Oro sin Costa | Exhibidor grande EyC → EyC ×3 → columna Ultra ×2 [apil.] → columna Max ×2 [apil.] → Fem ×1 |
| Oro Costa | Exhibidor grande EyC → EyC ×3 → columna Ultra ×2 [apil.] → columna Fem [arriba] / Max [abajo] → Voltaren ×1 [parado] |
| Plata | Exhibidor grande EyC → 2 columnas EyC ×2 [apil.] → columna Ultra ×2 [apil.] → columna Max ×2 [apil.] → Fem ×1 → Voltaren ×1 [parado] |

> **Cambio de orden:** en el plano actual el orden es Ultra → Espalda y Cuello → Max → Fem. **Con cubo, Espalda y Cuello pasa adelante**: EyC → Ultra → Max → Fem.

**Entrepaño de antigripales con cubo** (Diamante y Oro, ambas regiones):

| Variante | Secuencia izquierda → derecha |
|---|---|
| **Cubo AdviTabs** | Cubo AdviTabs → AdviTabs ×2 [apil.] → Advil Gripa Max ×2 [apil.] → Advil Gripa Max ×1 → Advil Gripa ×1 → Dolex Gripa ×1 *(solo Diamante)* → Dolex Gripa Multi Síntomas ×2 |
| **Cubo Advil Gripa Max** | Cubo Gripa Max → Advil Gripa Max ×2 [apil.] → Advil Gripa ×1 → Dolex Gripa Multi Síntomas ×2 → Dolex Gripa ×1 *(solo Diamante)* → AdviTabs ×1 → AdviTabs ×2 [apil.] |

**Entrepaño de antigripales + vitaminas con cubo** (Plata):

| Variante | Secuencia izquierda → derecha |
|---|---|
| **Cubo AdviTabs** | Cubo AdviTabs → AdviTabs ×2 [apil.] → Advil Gripa Max ×2 [apil.] → Advil Gripa ×1 → Dolex Gripa Multi Síntomas ×1 → Scott ×2 → Centrum ×4 (2 columnas de 2 [apil.]: Women 50+ / Women, Men 50+ / Men) |
| **Cubo Advil Gripa Max** | Cubo Gripa Max → Advil Gripa Max ×2 [apil.] → Advil Gripa ×1 → Dolex Gripa Multi Síntomas ×1 → AdviTabs ×2 [apil.] → Scott ×2 → Centrum ×4 (2×2 [apil.]) |

> **Cambio de orden:** en el plano actual antigripales va de Dolex a Advil (Multi Síntomas a la izquierda, AdviTabs a la derecha). **Con cubo la secuencia se invierte en buena parte:** el cubo y los apilados de Advil abren por la izquierda y Dolex Multi Síntomas pasa al centro o a la derecha. En Plata, además, Centrum va **después** de Scott y en bloque apilado 2×2.

#### Mueble multimarca Haleon

Es un **mueble dedicado de Haleon**, con letrero HALEON en la base. Se usa por categoría y su planograma interno sigue la lógica de los planos de góndola, en general con más caras.

| Categoría | Medidas (ancho × alto × profundo) | Entrepaños, de arriba hacia abajo |
|---|---|---|
| Diamante sin Costa | 90 × 190 × 30 cm | Dolex adultos → Advil adultos → Antigripales → Niños → Scott + Centrum |
| Diamante Costa | 90 × 190 × 30 cm | Igual |
| Oro sin Costa | 80 × 180 × 30 cm | Dolex adultos → Advil adultos → Antigripales → Niños → Scott + Centrum |
| Oro Costa | 80 × 180 × 30 cm | Dolex adultos → Dolex Rápida Acción ×2 + Niños → Advil adultos + Voltaren → Antigripales → Scott + Centrum |
| Plata | 80 × 170 × 30 cm | Dolex adultos → Advil adultos → Antigripales → Niños → Scott + Centrum |

- Oro y Plata en mueble multimarca tienen **5 entrepaños**, no 4 ni 3 como en góndola. En mueble, Scott llega a 5 caras también en Oro y Plata.
- Hay variantes del mueble con cubo AdviTabs y con cubo Gripa Max, que siguen las reglas de arriba. En mueble multimarca **aplica además la excepción de apilado para Dolex y Advil Children**.
- **Ventaja para el modelo:** las medidas físicas son conocidas, así que el mueble es una referencia de escala perfecta. Y el entrepaño asignado es trivial de identificar: todo el mueble es Haleon.
- Las secuencias internas del mueble se leyeron a baja resolución; si se van a usar como referencia exacta hay que transcribirlas con el archivo fuente.

#### Catálogo de planogramas de referencia

El planograma que aplica a una medición depende de **cuatro claves**:

```
planograma = f(categoría, región, variante_cubo, tipo_mueble)

categoría      ∈ {Diamante, Oro, Plata, Bronce}
región         ∈ {Costa, Resto del país}          (Plata y Bronce: Total País)
variante_cubo  ∈ {sin cubo, cubo AdviTabs, cubo Gripa Max}   (Bronce: solo sin cubo)
tipo_mueble    ∈ {góndola de la droguería, mueble multimarca Haleon}
```

| | Góndola | Mueble multimarca |
|---|---|---|
| Diamante | 2 regiones × 3 variantes = 6 | 2 regiones × 3 variantes = 6 |
| Oro | 2 × 3 = 6 | 2 × 3 = 6 |
| Plata | 1 × 3 = 3 | 1 × 3 = 3 |
| Bronce | 1 × 1 = 1 | — |
| **Total** | **16** | **15** |

**~31 planogramas de referencia.** Más el entrepaño adicional de Cuidado Oral (3 opciones de ancho: 65 / 80 / 110 cm en Diamante; 60 / 75 en Oro; 35 / 60 en Plata; 26 / 40 en Bronce) y el de Today.

Consecuencias:
- **Cada PDV necesita un maestro** con su categoría, región, variante de cubo y tipo de mueble. Sin eso el sistema no sabe contra qué comparar. Con 11 PDV es trivial de mantener a mano.
- **La variante de cubo se puede inferir de la foto**: si hay un cubo de AdviTabs o de Gripa Max a la izquierda del entrepaño, aplica esa variante. Requiere la clase `cubo_exhibidor` en el detector (§2.8.5).
- Los planogramas son **datos, no código**: se cargan como secuencias estructuradas (grupo, SKU, caras, apilado, orientación) y el motor de cumplimiento los consume.

#### Discrepancias e inconsistencias del documento

| # | Discrepancia | Supuesto adoptado |
|---|---|---|
| D1 | Bronce: 3 entrepaños en la página de transferencias, 2 en la de indicadores y en el planograma | 2 |
| D2 | Oro Costa: la tabla de medición agrupa Voltaren con Dolex, pero el planograma lo ubica en el entrepaño de Advil | Vale la posición del planograma; el conteo de Voltaren no depende del entrepaño |
| D3 | El planograma a veces muestra **más** caras que el mínimo (Diamante Costa: Advil Adultos 5 vs mín. 4; Plata: Advil Adultos 4 vs mín. 3; Plata con cubo: EyC 5 vs mín. 3) | El mínimo es la regla de cumplimiento; el planograma es la referencia de orden |
| D4 | En las variantes con cubo, el entrepaño de Advil abre con un **exhibidor grande de Espalda y Cuello**, pero el texto solo nombra cubos de AdviTabs y Gripa Max | Sin resolver: ¿ese exhibidor cuenta como cara? |
| D5 | Plata en góndola: Centrum va antes que Scott; en Plata con cubo, Scott va antes que Centrum | Cada variante tiene su propio orden |
| D6 | El texto solo valida AdviTabs apilado **con cubo**, pero los planogramas **sin cubo** de Diamante, Oro y Bronce lo muestran apilado | Se cuenta y se marca para el auditor. *(Hallada en v6.1 al implementar el motor de reglas)* |

> **Verificación con el motor de reglas (v6.1):** se cargaron los 16 planogramas de góndola en el motor y se evaluó cada uno contra sí mismo. **Todos cumplen sus mínimos, pero solo si se aceptan D4 y D6.** Sin D4, las variantes con cubo de Diamante Costa no alcanzan el mínimo de Espalda y Cuello; sin D6, los planos sin cubo no alcanzan el de AdviTabs. Es evidencia fuerte de que ambos supuestos reflejan la intención del programa, pero hay que confirmarlos con Haleon.

#### Patrones constantes entre categorías

Son las reglas implícitas que el sistema puede verificar aunque cambie la cantidad de caras:

| Patrón | Detalle |
|---|---|
| **Bloques contiguos por grupo** | Nunca se intercalan grupos: todos los Dolex Verdes juntos, luego los Rojos |
| **Orden fijo dentro de Dolex adultos** | Rápida Acción → Avanzado → ActivGel → Forte. Verdes antes que Rojos |
| **Voltaren siempre al extremo derecho, parado** | En las 4 categorías. Su entrepaño cambia: Dolex en el resto del país, Advil en Costa y en Plata |
| **Orden fijo dentro de Advil adultos** | Sin cubo: Ultra → Espalda y Cuello → Max → Fem. **Con cubo: Espalda y Cuello → Ultra → Max → Fem.** Fem va apilado o al final |
| **Orden fijo en antigripales** | Sin cubo: Dolex Gripa → Advil Gripa → Advil Gripa Max → AdviTabs, con AdviTabs al extremo derecho y apilado. **Con cubo: el cubo abre a la izquierda y Dolex Multi Síntomas se desplaza al centro o a la derecha** |
| **El cubo abre el entrepaño** | Siempre en el extremo izquierdo |
| **Orden fijo en niños** | Dolex Bebés → Dolex Niños 2+ → Dolex Niños 7+ → Advil Children (excepto Bronce, donde Advil Children va primero) |
| **Vitaminas: Scott antes que Centrum** | Salvo en Plata, donde Centrum va antes que Scott |
| **Formatos grandes a la izquierda** | Las cajas altas (Rápida Acción, Multi Síntomas) abren el entrepaño |

#### Hallazgos que corrigen lo anterior

1. **El orden sí importa.** En §2.8.6 dije que solo importaba qué grupos van en qué entrepaño; es incorrecto. El planograma prescribe secuencia y posición vertical.
2. **Needleman-Wunsch vuelve a ser central**, no opcional. Cada entrepaño es una secuencia esperada de SKUs y se alinea contra la secuencia observada: gaps = faltantes, sustituciones = SKU equivocado, inserciones = referencias adicionales o intrusos. Es exactamente el caso de uso del sistema 7-Eleven (§3.5).
3. **Los grupos anidados son disjuntos (resuelve §6.14).** En Diamante, "Total Advil Adultos = 6" se cumple con Ultra 2 + Max 3 + Fem 1, **sin** Espalda y Cuello; y "Total Antigripales = 4" con Dolex Gripa 3 + Advil Gripa 1, **sin** Gripa Max ni AdviTabs. Espalda y Cuello, Gripa Max y AdviTabs se cuentan **aparte**.
4. **El reconocimiento debe llegar a SKU, no solo a grupo.** Para verificar el orden hay que distinguir Rápida Acción de Avanzado y de ActivGel, aunque los tres sean "Dolex Verdes".
5. **La posición vertical es parte del planograma**: Fem sobre Max, AdviTabs apilados, Centrum en columna en Bronce. Confirma que la cabeza de apilamiento de C6 no es accesoria.
6. **El planograma es una fuente de galería.** Las imágenes del documento muestran el frente de cada SKU; sirven para sembrar la galería de embeddings mientras llegan fotos reales (con la salvedad de que son renders, no fotos de anaquel).
7. **Dolex Niños 2+ tiene dos formatos** (frasco y caja de tabletas) que cuentan en el mismo grupo: dos entradas de galería bajo la misma etiqueta de grupo.

#### Cómo cambia la evaluación de un entrepaño

```
Para cada entrepaño detectado:
  1. Identificar el riel            → qué planograma de referencia aplica
  2. Secuencia observada            → SKUs ordenados por x, con nivel vertical
  3. Conteo por grupo vs mínimo     → cumple / no cumple (regla dura)
  4. Alineamiento con la secuencia  → faltantes, sustituciones, desorden (regla de orden)
  5. Validación de apilados/parados → caras válidas según §2.8.5
  6. No-Haleon dentro del entrepaño → alerta de intruso
```

Queda abierto si el orden **puntúa** o solo se reporta (§6.15).

### 2.8.8 Implicaciones del volumen: 11 puntos de venta

- **Pocas fotos, muchas instancias.** 11 PDV × medición mensual ≈ decenas de fotos al mes, pero cada foto trae 40-60 caras. No alcanza para entrenar un detector **desde cero**, pero sí para **ajustar** uno pre-entrenado en SKU-110K (§4.1.5).
- **Refuerza la arquitectura elegida:** detector pre-entrenado (SKU-110K) + galería de embeddings con pocos ejemplos por SKU. La galería puede arrancar con **packshots** y crops de los planogramas del propio documento.
- **Validación por tienda con 11 tiendas es estadísticamente frágil.** Hay que complementar con validación por foto y por grupo, y con revisión humana.
- **Human-in-the-loop desde el día 1:** con este volumen, revisar cada resultado es viable y produce las etiquetas que el modelo necesita. El sistema arranca como *asistente del auditor*, no como auditor automático.
- **El caso de negocio es la escala:** con 11 PDV un auditor humano alcanza; el valor del sistema aparece cuando el programa crezca.

### 2.8.9 Fuera del alcance de la CV

- **Inventario mínimo** por SKU (columna *Inv. Min*): no es observable desde una foto frontal (profundidad del anaquel). Se mide por otro canal.
- **Transferencia mínima**: dato comercial.

### 2.8.10 Cuidado Oral y Today: el "entrepaño más caliente" (leído el 2026-10-13)

Cada página de estrategia del documento (Total País y Costa, por categoría) trae a la derecha la **exhibición de Cuidado Oral y la de Today**. Las páginas de Costa repiten exactamente las de Total País.

**Cuidado Oral no tiene una tabla de "# caras" como el OTC.** Se especifica con **planogramas por ancho del entrepaño**: hay 2 o 3 opciones, todas sobre el riel Sensodyne "La mejor tecnología para la sensibilidad".

| Categoría | Opción (ancho) | Sensodyne | Corega | Acomodo de Sensodyne |
|---|---|---|---|---|
| Diamante | 65 cm | 9 | 5 | Parado (vertical) |
| Diamante | 80 cm | 9 | 5 | Acostado en 3 filas apiladas |
| Diamante | 110 cm | 16 | 5 | 12 acostados en 3 filas más 4 parados |
| Oro | 60 cm | 9 | 4 | Parado |
| Oro | 75 cm | 9 | 4 | Acostado en 3 filas |
| Plata | 35 cm | 6 | 2 | Parado |
| Plata | 60 cm | 6 | 2 | Acostado en 2 filas |
| Bronce | 26 cm | 5 | 1 | Parado |
| Bronce | 40 cm | 4 | 1 | Acostado en 2 filas |

- **Sensodyne:** las variantes son Protección Completa (x50 y x90), Repara y Protege (normal y blanqueadora), Rápido Alivio y Sensibilidad & Encías. Las dos últimas solo aparecen en Diamante y Oro.
- **Corega:** Tabs y cremas (sin sabor y menta, en dos tamaños).
- **Reglas que ya estaban escritas** y aplican aquí:
  - Sensodyne es, con Voltaren, la única marca que puede ir **parada**.
  - En Cuidado Oral el planograma **apila** los tubos acostados. La regla de "solo son válidas las caras apiladas en OTC" no lo limita, porque no es OTC.
- **El riel también cambia con el ancho:** en las opciones angostas (26 y 35 cm) el arte va en dos líneas ("La mejor tecnología / para la sensibilidad"); en las anchas, en una. El arte del riel ayuda a saber qué opción aplica.
- ⚠️ **D7 · Inconsistencia en Bronce:** la opción de 26 cm muestra 5 Sensodyne y la de 40 cm, 4. Supuesto mientras se confirma: el mínimo de Sensodyne en Bronce es **4**, el menor de las dos opciones.

**Cuidado Oral se evalúa por caras** (confirmado por el usuario el 2026-10-13). Como en OTC, se cuentan las caras de Sensodyne y de Corega contra un mínimo.

Las opciones por ancho son **órdenes distintos** de la misma exhibición, todos en el mismo documento. El orden es informativo, como en OTC (D3), y no cambia el dictamen.

**Mínimos para el motor:** las caras de la opción más pequeña de cada categoría.

| Categoría | Sensodyne | Corega |
|---|---|---|
| Diamante | 9 | 5 |
| Oro | 9 | 4 |
| Plata | 6 | 2 |
| Bronce | 4 (D7) | 1 |

Queda por confirmar si, cuando está instalada la opción de 110 cm en Diamante, el mínimo sube a 16 Sensodyne.

**Today (preservativos):** una **tira de ganchos con 7 caras de las 6 referencias**: Triple Pleasure, Punto G, Long Action, Hot Sensation, Real Sensation y Lubricado ×2. Es la misma en todas las categorías y no tiene tabla de caras.

- **Regla** (dada por el usuario, según el documento): no hay mínimo. Siempre debe estar completa; si no lo está, **solo se genera una alerta**.
- **"Completa"** (confirmado por el usuario el 2026-10-13): que estén **todas las caras con todas las variedades**, es decir, las 7 caras de las 6 referencias. Si falta una referencia o una cara, se genera la alerta.

---

## 2.9 Primer registro real: liquidación de agosto de 2026 (v7)

> **Nota (v7.2, 2026-10-13):** las fotos de agosto son **ejemplos del formato** con que llegan hoy las fotos; **no se usan para entrenar**. Las fotos de entrenamiento se capturarán con un protocolo propio. Un primer lote de 36 fotos originales (9–12 MP) cambia la premisa de resolución del punto 5 de §2.9.6; ver [MODELO.md](MODELO.md) §2.

**Fuente.** Archivo "08. AGOSTO – FORMATO LIQUIDACION PLAN VICTORIA" (xlsx), en `datos/registros/` (versionado desde el 2026-10-21; repositorio privado). Las fotos que enlaza se archivaron en `datos/fotos/2026-08/`. Esta sección solo resume hallazgos: **no incluye nombres de droguerías, personas, correos ni direcciones**. Las droguerías se identifican por categoría y región.

### 2.9.1 Qué es el archivo

Tres hojas:

| Hoja | Qué contiene | Filas |
|---|---|---|
| **LIQUIDACION** | Una fila por droguería y mes: regional, ciudad, usuario que captura, código de PDV, categoría, entrepaños OTC (sí/no y cantidad), **enlaces a 3 fotos** (OTC, *Today*, Cuidado Oral; la de Multivitamínicos va vacía), entrepaños Today y Cuidado Oral (sí, 1 cada uno) y las columnas del resultado | 12 droguerías |
| **COPI** | **Pedidos por transferencia a Copidrogas**: droguería (código Copidrogas), fecha, material, cantidad, precio, total con y sin IVA, transferencista, estado | 202 líneas, todas procesadas |
| **AXA** | **Facturas del distribuidor AXA** (CEDI farma) a droguerías del programa: código de barras, SKU, cantidades y valores | 24 líneas, 2 droguerías |

**Columnas del resultado (vacías en este archivo, es la plantilla):** objetivo de ventas, ventas depósitos, OTC, SDY (Sensodyne), TODAY, total entrepaños, novedad OTC, novedad Cuidado Oral, novedad Today, novedad final, accionable, **KPI ventas**, **KPI entrepaños**, total, **gana / no gana** y auditoría.

### 2.9.2 Cómo se liquida (lo que el formato deja ver)

- **Dos KPI:** ventas y entrepaños. Coincide con lo que ya sabíamos: la exhibición vale la mitad.
  - **KPI ventas:** las ventas por depósitos (Copidrogas y AXA, sin IVA) contra un objetivo. Al cruzarlas con la **transferencia mínima** de cada categoría (Diamante 2,40 M; Oro 2,02 M; Plata 1,46 M), 11 de las 12 droguerías la superan. La que no tiene ventas tampoco tiene fotos.
  - **KPI entrepaños:** OTC más Cuidado Oral (Sensodyne) más Today, con una "novedad" por sección.
- **La fórmula todavía no se ve:** las columnas del resultado están vacías. Sigue abierta la §6.13.
- **Las ventas se unen por código:** el código Copidrogas aparece como prefijo del nombre del PDV en la liquidación.

### 2.9.3 Las fotos: cómo llegan de verdad

| Medida | Valor | Supuesto anterior |
|---|---|---|
| **Canal** | Plataforma de formularios de campo, con enlaces firmados que vencen en marzo de 2027. Un enlace externo (otro servicio) **ya estaba caído** | Archivos enviados por un grupo de mensajería |
| **Fotos por droguería** | **3: una por sección** (OTC, Today, Cuidado Oral). **Todo el OTC (3 a 5 entrepaños) va en una sola foto** | Varias fotos por góndola, con solape (A1) |
| **Resolución** | **0,15 a 1,35 MP**; la mayoría de **765 × 573 px (0,44 MP)**. La más baja, 450 × 600 | ~1,4–2 MP (1600 px) |
| **Metadatos** | **Ninguno** (sin EXIF) | Igual |
| **Sello impreso** | Franja inferior con código y nombre de la droguería, dirección, fecha y hora, latitud, longitud, altitud y precisión del GPS | — |
| **Orientación** | **5 de las 11 fotos OTC están giradas 90°**: la góndola sale de lado y el sello queda horizontal | Fotos derechas |
| **Fecha de toma** | Repartidas del 6 al 31 de agosto | — |
| **Duplicados** | Una droguería subió **la misma foto** (recomprimida distinto) para Today y para Cuidado Oral. El hash exacto no la detecta; el **perceptual** sí (distancia 0) | — |

**Resolución efectiva sobre la góndola** (estimada con el ancho del entrepaño, ~95–100 cm):

| Caso | px/cm | Caja Dolex Niños (~8 cm) | Qué se distingue |
|---|---|---|---|
| Foto de 1147 px, frontal | ~10–11 | ~85 px | **SKU completo** (Bebés 1-24, Niños 2+, 7+, Children) |
| Foto típica de 765 px (girada o no) | ~5 | ~40 px | **Marca y familia** por color y forma; el texto de variante casi no se lee |
| Vitrina de mostrador, 450 px, tras vidrio | ~3 | ~25 px | Solo **marca** por color (Advil amarillo, Dolex verde) |

**Conclusión:** la resolución real está **por debajo de lo supuesto en §2.1**, y además todo el OTC va en una foto. Con 0,44 MP, reconocer el SKU es marginal: llegan la marca y el grupo, el SKU no siempre. **Conseguir las fotos originales es otra vez la acción de mayor retorno**: configurar la plataforma de formularios para que guarde la imagen completa, o capturar desde la app.

### 2.9.4 Lo que muestran las fotos

**Rieles: un mismo tipo de entrepaño tiene varios artes.** En agosto aparecen:

| Tipo de entrepaño | Artes vistos |
|---|---|
| Dolex adultos | "Prueba Dolex 5X veces más rápido"; "5x Más rápido · Alivio efectivo del dolor" |
| Niños (fiebre y dolor) | "Alivia la fiebre y el dolor en 15 minutos" |
| Advil adultos | "Máxima potencia · Alivia dolores fuertes de espalda y cuello" (con y sin "NUEVO") |
| Antigripales | "El poder de combatir 9 síntomas de la gripa"; "Alivio al instante del dolor de garganta" (con AdviTabs "NUEVO") |
| Multivitamínico | "Centrum · 22 vitaminas & minerales en 1 sola tableta" |
| Cuidado Oral | "Sensodyne · La mejor tecnología para la sensibilidad" |

Además aparecen **rieles de otras marcas** (por ejemplo, un riel rojo "TOS / GRIPA") y **señalización propia de la droguería** ("Analgésicos", "OTC", "Gripa – Tos", "Cuidado Oral") pegada a los entrepaños Haleon.

**El riel no cubre todo el entrepaño.** En varias fotos, los productos Haleon van sobre el tramo del riel y, en la misma repisa, a continuación, siguen productos de otras marcas. **La zona asignada la marca el largo del riel**, no el entrepaño.

**Muebles vistos:**
- góndola de pared;
- exhibidor de piso con paneles laterales de marca (Centrum, Advil MAX);
- vitrina de mostrador tras vidrio (reflejos, ángulo);
- Today en **ganchos** o dentro de vitrinas, sin entrepaño ni riel.

**Plan contra realidad, en una droguería Plata (la foto más legible):**
- El entrepaño de antigripales usa el **riel de Centrum**, no el de garganta, y mezcla antigripales, Centrum y Scott.
- **No hay AdviTabs** (mínimo 2) y Gripa Max tiene 1 cara (mínimo 2).
- Los entrepaños de Dolex y de Espalda y Cuello se ven completos.
- El segundo Advil Ultra está apilado sin cubo, así que no cuenta.

El planograma del documento es una guía. Lo que decide es el **mínimo por grupo** (D3), y los rieles reales pueden no coincidir con el tipo que dice el plan (SU3).

**Today y Cuidado Oral:**
- **Today** son preservativos. Se exhiben en ganchos o en vitrinas, junto a Durex y Piel, y casi siempre tras vidrio. Algunas exhibiciones llevan el aviso "NUEVA IMAGEN".
- **Cuidado Oral** va en entrepaño con riel Sensodyne: Sensodyne y Corega. Colgate aparece al lado o debajo. ChapStick aparece junto a Today; Haleon la vendió en 2024, así que hay que confirmar si cuenta.

**Datos maestros que no casan:**
- **Ciudad:** la liquidación anota la ciudad de la ruta y el GPS marca el municipio real (por ejemplo, un municipio vecino). En un caso la ciudad está mal.
- **Código:** en un caso, el código del sello no coincide con el del nombre ni con el de Copidrogas.
- **Una droguería tiene 3 códigos distintos** según la fuente: el de la plataforma de campo, el de Copidrogas y el NIT o cédula del distribuidor.

**Quién toma las fotos:** el usuario que sube las fotos de una droguería **parece ser la misma persona que figura como transferencista de Haleon** en sus pedidos. Si se confirma, quien vende también fotografía: más razón para validar fecha y GPS, y para la auditoría ciega (H1).

### 2.9.5 Supuestos contrastados (§4.2.1)

| Supuesto | Resultado |
|---|---|
| **A1 / SU1** · varias fotos por góndola, con solape | **Refutado para hoy:** 1 foto por sección. El agregador multi-foto deja de ser prioridad; la deduplicación entre fotos no hace falta |
| **SU2** · todo entrepaño asignado tiene riel | **Falso para Today** (ganchos, sin riel) y para algunas vitrinas |
| **SU3** · el riel indica qué exigir | **Matizado:** el riel real puede no ser el del plan, y un mismo tipo tiene varios artes |
| **SU8** · todo Haleon visible está en la galería | **Falso:** Corega y Caltrate (este en las ventas) no están en las ~24 clases; ChapStick, a confirmar |
| **SU9** · el detector de cajas cuenta frascos | Scott aparece en filas de 4 a 6 frascos solapados: **sigue siendo un riesgo** |
| **SU5** · las reglas escritas son las del auditor | **Sin evidencia todavía:** las columnas de novedades y puntaje están vacías |
| Resolución (§2.1) | **Peor de lo supuesto:** 0,44 MP típico, sin originales |

### 2.9.6 Qué cambia en el diseño del modelo

1. **Paso 0 nuevo · orientación.** Antes de cualquier detección se normaliza la rotación: se prueban las 4 orientaciones y se elige la que deja los rieles y las repisas en horizontal, con texto legible para el OCR. No se puede confiar en el sello ni en EXIF.
2. **Paso 0b nuevo · sello.** Se detecta la franja del sello y se lee con OCR: código de la droguería, fecha, hora y GPS.
   - **Validaciones:** que la fecha caiga en el período, que el GPS quede cerca de la ubicación registrada de la droguería y que el código coincida con su ficha. Así se reemplaza al EXIF ausente.
   - **Enmascarado:** la franja se tapa antes de detectar. Lo que queda debajo se marca como **no visible**, no como ausente. Hoy el sello tapa con frecuencia el riel de Espalda y Cuello.
3. **Zona asignada = tramo del riel.** Las cajas cuentan y los intrusos se buscan solo sobre la proyección del riel. Lo que sigue en la misma repisa más allá del riel no es intruso.
4. **Galería de artes de riel por campaña** (tabla `plan.arte_riel`, ya diseñada). Al menos 2 artes por tipo de entrepaño. Como **negativos**, los rieles de otras marcas y la señalización de la droguería.
5. **Reconocimiento jerárquico por resolución** *(superado en v7.2: con el archivo original hay ~18–25 px/cm y se lee la variante; ver [MODELO.md](MODELO.md) §2.2)*. Con ~5 px/cm se decide de forma confiable la **marca y el grupo**, por color, forma y arte. El SKU se propone con duda.
   - Como los mínimos son **por grupo**, el dictamen cumple / no cumple suele salir aunque el SKU sea dudoso.
   - El motor marca para el auditor solo cuando la duda cambia el grupo.
   - El paso 1 (validar la foto) estima los px/cm con la altura del riel y avisa cuando la foto no alcanza para SKU.
6. **Muebles y vidrio.** El entrenamiento y la validación incluyen exhibidores de piso, vitrinas con reflejos y fotos en ángulo, que en agosto fueron frecuentes.
7. **Alcance ampliado: Today y Cuidado Oral entran en la liquidación** (columnas SDY, TODAY y sus novedades).
   - **Cuidado Oral** se trata como un entrepaño más, con riel Sensodyne. Se evalúa **por caras** de Sensodyne y Corega contra los mínimos de §2.8.10. Las opciones por ancho son órdenes distintos y el orden es informativo. Los tubos acostados se apilan, y Sensodyne puede ir parado.
   - **Today** se trata como una zona de ganchos o vitrina sin riel. **Regla (dada por el usuario el 2026-10-13, según el documento del plan):**
     - Today **no tiene mínimo de caras**: siempre debe estar completo.
     - Si no está completo, **solo se genera una alerta** ("novedad Today").
     - No cuenta como grupo que cumple o no cumple, ni entra en el puntaje de grupos.
     - **"Completa"** = todas las caras con todas las variedades: las 7 caras de las 6 referencias (Lubricado ×2, Triple Pleasure, Punto G, Real Sensation, Long Action, Hot Sensation). El modelo encuentra la zona y reconoce cada referencia; la alerta dice cuál falta.
   - Hay que sumar a la galería **Sensodyne, Corega y Today** como grupos, y **Caltrate** (y ChapStick, si se confirma) como "otro Haleon", nunca como intrusos.
   - ~~Falta conocer los mínimos de estas dos secciones~~: Cuidado Oral, por caras (§2.8.10); Today, sin mínimo (completa o alerta).
8. **Duplicados:** el hash perceptual **avisa, no rechaza.** Una misma foto puede cubrir dos secciones a propósito cuando comparten vitrina.
9. **La evidencia se archiva al ingerir.** Los enlaces vencen y uno ya se perdió; la arquitectura ya guarda el original con su sha256.

### 2.9.7 Qué cambia en los datos (propuesta, sin aplicar)

| Cambio | Por qué |
|---|---|
| `core.pdv_codigo` (programa, pdv, **sistema**, código), con sistemas: plataforma de campo, Copidrogas, distribuidor, sello | Una droguería tiene 3 o 4 códigos según la fuente y a veces no coinciden |
| `captura.foto.seccion` (otc, today, cuidado-oral, multivitaminicos) y un origen nuevo, `formulario-campo`, con la URL de origen | Así llegan hoy: una foto por sección, desde la plataforma de campo |
| Campos del sello en `captura.foto` (código leído, fecha y GPS del sello) y un chequeo `sello` en `foto_chequeo` | Reemplazan al EXIF para validar lugar y fecha |
| `historico.venta` (pdv, período, fuente, EAN o material, cantidad, valor sin IVA) | El KPI de ventas se calcula con estas fuentes |
| Importador del formato de liquidación (3 hojas) | Primer formato real de verdad de campo |

### 2.9.8 Lo que este registro no resuelve

- **No trae conteos de caras ni novedades:** todavía no sirve para medir la coincidencia del dictamen con el auditor. Hace falta la versión **llenada**: con novedades, KPI y gana / no gana.
- ~~Mínimos de Today~~: no tiene; si está incompleto, solo alerta (§2.9.6).
- ~~Mínimos de Cuidado Oral~~: planogramas por ancho (§2.8.10).
- Cómo se convierten las "novedades" en el KPI de entrepaños.
- Si el **objetivo de ventas** es la transferencia mínima de la categoría u otro valor.
- Por qué hay 12 droguerías en agosto cuando el programa tenía 11.

---

## 3. Estado del arte — hallazgos que cierran decisiones

### 3.1 Detección densa en anaqueles

**SKU-110K** (CVPR'19) es el benchmark de referencia: 11.743 imágenes de góndola, 1.7 M cajas, ~147 productos por imagen. Es **de una sola clase a propósito** — la comunidad ya resolvió que detectar y reconocer son problemas separados.

- Aporte conceptual clave: **Soft-IoU + EM-Merger** para separar instancias idénticas contiguas donde el NMS estándar falla. Directamente aplicable a O5.
- Detectores vigentes 2025-2026: **RF-DETR** (primer real-time >60 mAP en COCO, líder en RF100-VL que mide transferencia de dominio, Apache 2.0), **YOLO26** (NMS-free end-to-end), D-FINE / DEIM / RT-DETRv3 (~48-49 AP en tamaño S).
- Referencia de producción: sistema de planograma en +7.000 tiendas 7-Eleven Taiwán. Con YOLOv8 reporta P=99,2 / R=98,9 / mAP@50=99,4 en **detección de filas** y **P=94,6 / R=93,0 / mAP@50=95,7 en detección de productos**. *(Corregido el 2026-10-22: antes se atribuían a los productos las cifras de las filas. Detalle en [INVESTIGACION_MODELO.md](INVESTIGACION_MODELO.md) §3.1.)*

**Decisión:** detector de **una sola clase** para facings, aplicado **solo dentro del entrepaño asignado**.

### 3.2 Reconocimiento — clasificación vs embeddings

Evidencia experimental (benchmark MIMEX, 28 categorías de producto):

| Enfoque | Accuracy |
|---|---|
| CLIP zero-shot con prompts de texto | 40-42 % |
| CLIP + captions generados (BLIP2) | 57-62 % |
| **Prototipos visuales + kNN (CLIP)** | **85-89 %** |
| **CLIP + DINOv2 ensemble + kNN** | **87-92 %** |
| Prototipos visuales con solo 50 muestras/clase | 89.9 % |

**Decisiones:**
- El **zero-shot por texto no sirve** para SKU fino. Descartado como motor principal.
- Los **prototipos visuales + kNN sí funcionan** y aguantan con pocas muestras por clase.

Sobre cómo entrenar el espacio de embeddings, la literatura 2025 converge en **pérdidas basadas en proxies** (ArcFace, Proxy-Anchor, ProxyNCA) sobre triplet/pair loss: cardinalidad extrema de clases, alta similitud inter-clase y alta variabilidad intra-clase hacen que las pérdidas por pares no escalen ni converjan de forma estable.

Backbones candidatos: **DINOv3** (+10.9 GAP en instance retrieval sobre DINOv2), **SigLIP2**, DINOv2 como baseline.

### 3.3 Por qué el reencuadre *refuerza* la elección de embeddings

Con el catálogo reducido a ~25-30 SKUs, un clasificador softmax cerrado vuelve a ser técnicamente viable. Aun así, la galería de embeddings gana por tres razones que ahora pesan más:

| | Softmax cerrado | Embeddings + galería |
|---|---|---|
| **Detección de intruso (S4)** | Siempre asigna a la clase más cercana. Hay que añadir una clase "otro" y entrenarla con ejemplos de competencia — que es justo lo que queríamos evitar | **Rechazo nativo por umbral de distancia.** No requiere ejemplos de competencia |
| **Presentaciones colapsadas** | Obliga al modelo a aprender que una caja de 20 y una de 200 son la misma clase pese a proporciones muy distintas | Se indexan ambas bajo la misma etiqueta. La varianza intra-clase se absorbe en la galería |
| SKU nuevo o rediseño de empaque | Reentrenar | Añadir crops al índice |

**Decisión:** arquitectura desacoplada con galería de embeddings. Confirmada y reforzada.

### 3.4 Open-set recognition — ahora es el núcleo, no un accesorio

La salida S4 (alerta de intruso) es literalmente un problema de open-set recognition. Lo relevante de la literatura:

- El reconocimiento open-set se formula como **umbralización**: se asigna etiqueta si la confianza supera un umbral, y se rechaza si no.
- **La probabilidad softmax es un score relativo** sobre el conjunto de etiquetas conocidas: mide qué clase conocida explica mejor la muestra, no si alguna clase conocida *tiene derecho* a aceptarla. Por eso el softmax es mal detector de desconocidos.
- Funciones de score alternativas: OpenMax, energía, entropía, MaxLogit, KL-matching. Sobre un espacio métrico entrenado con ArcFace, la **distancia coseno al prototipo más cercano** es el score natural y el más interpretable.
- Advertencia de la práctica industrial: sin ejemplos explícitos que mapeen a "rechazar", el modelo mapea todo al SKU conocido más cercano. **Conviene tener un set de negativos** (crops de competencia y de clutter) aunque no se clasifiquen — sirven para calibrar el umbral, no para entrenar clases.

**Decisión:** el umbral de rechazo se **calibra sobre un set de negativos curado**, y se reporta como curva precisión/recall de alerta, no como un número fijo.

### 3.5 Geometría

- **ShelfRectNet** (2025): homografía parametrizada por 4 puntos, backbone ConvNeXt-Nano, error medio de esquina 1.298 px (vs 1.49 clásico, 3.17 DeepHomographyNet). Dataset 11.423 imágenes reales.
- Detección de líneas de anaquel con **Deep Hough Transform** (VISAPP 2026).
- El sistema 7-Eleven usa **stitching multi-imagen** y **Needleman-Wunsch** para cumplimiento contra planograma.

**Ajuste propio:** con rieles visibles, la rectificación se hace **por entrepaño con geometría clásica** desde las 4 esquinas del riel, sin entrenar nada al inicio. ShelfRectNet queda como plan B.

**Nota sobre Needleman-Wunsch:** en v2 se degradó a opcional porque se creía que importaban proporciones y no orden. **El Plan Victoria lo contradice:** el planograma prescribe orden y posición (§2.8.7). Es central otra vez, aplicado por entrepaño y sobre columnas (§4.1.3).

**Ajuste v5 sobre los rieles:** la rectificación y la identificación del riel se hacen por **emparejamiento con plantilla** contra el arte del riel (§4.1.4), no detectando sus 4 esquinas.

### 3.6 Datos sintéticos

**SPS8k**: 16.224 imágenes sintéticas de anaquel, ~2 M bounding boxes, 8.112 productos, renderizado en Blender desde packshots. La síntesis **estructuralmente consciente** da **+10-15 % mAP** sobre domain randomization puro al evaluar en dominio real.

**Decisión:** refuerzo para SKUs con pocos ejemplos reales, nunca base. Con solo ~25-30 SKUs, probablemente innecesario.

### 3.7 Fuentes

- SKU-110K / Precise Detection in Densely Packed Scenes — https://arxiv.org/pdf/1904.00853
- Best Object Detection Models 2026 (RF-DETR, YOLOv12, YOLO26) — https://blog.roboflow.com/best-object-detection-models/
- Real-time retail planogram compliance with virtual shelves (Sci. Reports 2025, 7-Eleven) — https://www.nature.com/articles/s41598-025-27773-5
- ShelfRectNet — https://arxiv.org/abs/2511.20335
- Fine-grained Retail Product Discrimination with Zero-shot VLMs (MIMEX) — https://arxiv.org/html/2409.14963v1
- Proxy-Based Metric-Learning for Large-Scale SKU Recognition — https://link.springer.com/chapter/10.1007/978-3-032-29909-3_33
- RetailKLIP — https://arxiv.org/pdf/2312.10282
- DINOv3 — https://ai.meta.com/research/dinov3/
- Visual Product Search Benchmark — https://arxiv.org/pdf/2603.17186
- A Survey on Open Set Recognition — https://arxiv.org/html/2109.00893
- RP2K — https://arxiv.org/abs/2006.12634 · Products-10K — https://arxiv.org/pdf/2008.10545
- Domain-Adaptive Data Synthesis (SPS8k) — https://link.springer.com/chapter/10.1007/978-3-031-44237-7_23
- Co-Training Semi-Supervised para retail denso — https://arxiv.org/abs/2509.09750
- Retail Shelf Monitoring con Deep Hough Transform (VISAPP 2026) — https://www.scitepress.org/Papers/2026/143457/143457.pdf
- Tonioni & Di Stefano — Product recognition in store shelves as a sub-graph isomorphism problem (ICIAP 2017) — https://alessiotonioni.github.io/publication/planogram
- Computer Vision Based Planogram Compliance Evaluation (Applied Sciences 2023) — https://www.mdpi.com/2076-3417/13/18/10145
- SAM 3: Segment Anything with Concepts (Meta, 2025) — https://arxiv.org/pdf/2511.16719
- HoloCount: A Holistic Visual Counting Benchmark for MLLMs — https://arxiv.org/html/2607.06420v1
- CAPTURE: Evaluating Spatial Reasoning in VLMs (ICCV 2025) — https://openaccess.thecvf.com/content/ICCV2025/papers/Pothiraj_CAPTURE_Evaluating_Spatial_Reasoning_in_Vision_Language_Models_via_Occluded_ICCV_2025_paper.pdf
- CountGD: Multi-Modal Open-World Counting — https://arxiv.org/html/2407.04619
- T-Rex2: Generic Object Detection via Text-Visual Prompt Synergy — https://arxiv.org/pdf/2403.14610
- LightGlue: Local Feature Matching at Light Speed (ICCV 2023) — https://arxiv.org/pdf/2306.13643
- RoMa v2: Dense Feature Matching — https://arxiv.org/pdf/2511.15706

---

## 4. Arquitectura propuesta

```
Foto de góndola
        │
 [0] DETECCIÓN DE ESTRUCTURA
     · Rieles: emparejamiento con plantilla contra una galería de artes (sin entrenar, §4.1.4)
     · Montantes, cubos y letrero HALEON: detector ligero o entradas de galería
        │
 [1] IDENTIFICACIÓN DEL ENTREPAÑO ASIGNADO        ←── etapa de la que todo depende
     · Tipo de entrepaño (Dolex adultos, Advil, Niños, Antigripales, Vitaminas)
       = acuerdo entre el riel y el contenido; si discrepan, se marca (§4.2, B3)
     · Un riel Haleon ⇒ el entrepaño inmediatamente superior es asignado
     · Ficha del PDV del mes + tipo de entrepaño + cubo ⇒ planograma de referencia
       (§2.8.7, catálogo de ~31 planogramas)
     · Cuidado Oral y Today se tratan como exhibiciones aparte (§4.2, B4)
     · Definir el polígono del entrepaño: riel (abajo) × montantes (lados) × siguiente nivel (arriba)
     · TODO lo que quede fuera se descarta sin procesar
     · Rectificar cada entrepaño por separado (homografía desde las 4 esquinas del riel)
     · Escala px/cm desde el largo físico conocido del riel
        │
 [2] DETECCIÓN DE FACINGS — 1 clase, solo dentro del polígono del entrepaño
     · Supresión aprendida tipo Soft-IoU (bloques de cajas idénticas contiguas)
     · Estructura por geometría primero: columnas, nivel de apilado, parado, frente/fondo/grada
       (cabezas aprendidas solo si la geometría no alcanza)
     · Verificación de conteo por ancho de bloque (§4.2.4)
     · Regla de solape parcial para facings en el borde del entrepaño (§6.5)
        │
 [3] RECONOCIMIENTO CONTRA GALERÍA **SOLO-HALEON**
     · Backbone fine-tuneado con ArcFace/Proxy-Anchor
     · Embedding L2-normalizado → índice vectorial (~25-30 etiquetas)
     · Presentaciones múltiples indexadas bajo la MISMA etiqueta de SKU
     · Rama OCR sobre el crop → fusión tardía (palabra de variante, no presentación)
     ├── distancia ≤ umbral  →  SKU Haleon identificado
     └── distancia >  umbral  →  INTRUSO  →  alerta S4
        │
 [4] RE-RANKING GEOMÉTRICO  ⚠ es un prior: mismas salvaguardas que el planograma (§4.1.3)
     · Voto de vecinos en la fila (los productos van en bloques) — solo desempata
     · Voto de columna SOLO si el embedding también coincide
       ⚠ El bloque Centrum tiene Women sobre Men — la columna NO implica mismo SKU (§2.7.4)
     · NOTA: no aplicar el voto para suprimir una alerta de intruso aislada —
       un intruso es precisamente un elemento que rompe el bloque
        │
 [5] MOTOR DE CUMPLIMIENTO PLAN VICTORIA
     · Secuencia observada por entrepaño: SKUs ordenados por x, con nivel vertical
       (a ras / apilado / parado) y cubos
     · S1 — Caras válidas por grupo, aplicando reglas de apilado por SKU y de cubo (§2.8.5)
     · S2 — Cada grupo contra su mínimo (categoría × región)
     · S3 — Needleman-Wunsch contra la secuencia del planograma de referencia:
            faltantes, sustituciones, desorden, referencias adicionales
     · S4 — Alertas de intruso, con posición y evidencia
     · S5 — Voids dentro del entrepaño
     · S6 — Puntaje de exhibición (sobre 50), fórmula pendiente §6.13
```

### Notas de diseño

- **La etapa [1] es el nuevo punto crítico.** Antes era "delimitar ROI para limpiar ruido"; ahora define el universo completo del análisis. Un entrepaño mal identificado no degrada el resultado: lo invalida.
- **Rectificación por entrepaño, no global.** La góndola no es un plano perfecto y en la foto 3 una homografía única no ajusta todos los niveles.
- **El umbral de [3] es un parámetro de negocio.** Demasiado estricto → falsas alertas sobre producto Haleon legítimo mal iluminado u ocluido por un sticker. Demasiado laxo → Dolofen contado como Dolex, que es doble error (alerta perdida + caras de más en Dolex Verdes). Se calibra con curva, no con un número.
- **Degradación elegante.** Si la confianza no alcanza para "Dolex ActivGel", reportar "Dolex" con confianza declarada, o abstenerse. Nunca forzar.
- **El tamaño de la caja es señal solo entre clases que el plan trata como distintas.** Dolex Rápida Acción (caja grande) y Dolex Avanzado x10 (caja pequeña) son clases diferentes, y ahí el tamaño ayuda. Dentro de una misma clase, los formatos distintos (Advil Max x10 y x72) se indexan como entradas separadas de la galería bajo la misma etiqueta, y el tamaño no debe pesar.

---

## 4.1 Estrategia de modelado con el Plan Victoria (v5)

> Esta sección replantea **cómo se resuelve el modelo** ahora que se conocen las reglas del Plan Victoria (§2.8). El pipeline de §4 sigue siendo válido; aquí se decide qué técnica va en cada etapa, con qué datos y cómo se valida. No implica desarrollo todavía.

### 4.1.1 Qué hay que predecir realmente

El sistema no necesita "una etiqueta por caja". Para cada entrepaño necesita una **estructura**:

```
entrepaño = {
  riel:        tipo de riel (Dolex adultos, Advil, Niños, Antigripales, Vitaminas, CO, Today)
  columnas:    lista ordenada de izquierda a derecha
               cada columna = pila vertical de ítems (1 = a ras, 2+ = apilado)
               cada ítem    = clase visual | cubo | no-Haleon | no identificable
               atributos    = parado / acostado, frente / fondo
  huecos:      tramos vacíos
}
```

El conteo de caras, el cumplimiento de mínimos y la comparación con el planograma se **derivan de forma determinista** de esa estructura con el motor de reglas (C13/C14). Lo que aprende el modelo es la estructura, no el cumplimiento.

#### La granularidad la definen las reglas, no el catálogo

| La regla necesita… | Nivel de detalle | Ejemplos |
|---|---|---|
| Contar caras por grupo | **Grupo** | Dolex Verdes, Total Centrum, Total Scott |
| Validar si un apilado cuenta | **SKU** de la lista de apilado válido | Centrum, Dolex ActivGel, Dolex Avanzado x10, Advil Fem, Advil Gripa Max |
| Verificar el orden | **SKU dentro de cada grupo** | Rápida Acción → Avanzado → ActivGel → Forte |
| Nada | — | Centrum Men vs Women, sabores de Scott y AdviTabs, variantes de Sensodyne y Today |

**Consecuencia:** el caso que más preocupaba al inicio — distinguir Centrum Men, Women y las variantes Silver con texto de 6-8 px — **ya no hace falta**. Todo Centrum es un solo grupo y no tiene orden interno exigido.

#### Clases visuales propuestas (~24 + 3 estructurales)

| Familia | Clases visuales |
|---|---|
| Dolex (10) | Rápida Acción (caja grande) · Avanzado x10 (caja pequeña) · ActivGel · Forte · Gripa Multi Síntomas (caja grande) · Gripa (caja pequeña) · Bebés 1-24 · Niños 2+ frasco · Niños 2+ caja · Niños 7+ |
| Advil (8) | Ultra · Espalda y Cuello · Max · Fem · Gripa · Gripa Max · Children · AdviTabs |
| Otros Haleon (6) | Voltaren · Scott · Centrum · Sensodyne · Corega · Today |
| Estructurales (3) | Cubo AdviTabs · Cubo Gripa Max · Exhibidor Espalda y Cuello |
| Open-set (2) | Otro Haleon (referencia adicional, p. ej. Advil Teens, Caltrate) · No-Haleon |

**Propuesta para cerrar §6.12:** Dolex Avanzado x10 y Dolex Rápida Acción (Avanzado RA x100/x200) tienen **empaques distintos** — caja pequeña con banda azul frente a caja grande verde. No hay que leer la presentación: son dos clases visuales. A confirmar con Haleon.

### 4.1.2 Alternativas evaluadas contra este problema

| Enfoque | Cómo funcionaría | A favor | En contra | Veredicto |
|---|---|---|---|---|
| **A. Detector 1 clase + galería de embeddings + reglas** | Detecta todas las cajas, identifica cada recorte por similitud, aplica reglas | Alta de SKU sin reentrenar, rechazo open-set nativo, error separable por etapa | Requiere anotar cajas | ✅ **Núcleo** |
| **B. Reconocimiento condicionado por el planograma** | Usa la secuencia esperada como información previa para resolver recortes ambiguos | Sabemos qué debería haber: Tonioni y Di Stefano plantean el reconocimiento como emparejamiento con el planograma y reportan >90 % de precisión y recall, por encima de la detección sin restricciones | **Riesgo de sesgo de confirmación** (ver 4.1.3) | ✅ **Como desempate, con salvaguardas** |
| **C. Detección / conteo por ejemplar, sin entrenamiento** (SAM 3, T-Rex2, CountGD) | Se le da una imagen del producto y devuelve todas sus instancias | Cero entrenamiento, ideal con pocos datos. SAM 3 (Meta, nov-2025) acepta ejemplares de imagen y devuelve cada instancia | Confunde parecidos (los tres Dolex verdes); no garantiza conteo exacto en bloques densos | ⚙️ **Para pre-anotar y como línea base** |
| **D. VLM de punta a punta** (Gemini, Qwen-VL, Claude, GPT) | Se le pasa la foto y el planograma y se le pide el conteo | Rapidísimo de montar | En escenas densas el conteo exacto es muy pobre: en HoloCount, Qwen3.5-27B logra 20 % y Gemini 3.1 Pro 49 % de acierto exacto, con subconteo sistemático. No determinista | ❌ **Como contador**. ✅ Como asistente que explica resultados |
| **E. Detector multiclase** (~24 clases) | Un YOLO o RF-DETR que detecta y clasifica a la vez | Con ~24 clases fijas deja de ser absurdo; más simple de operar | Pocas muestras de clases raras; no rechaza intrusos; reentrenar con cada cambio de empaque | ⚙️ **Línea base de comparación** en la fase 1 |

### 4.1.3 La idea central: el planograma como información previa, con salvaguardas

Sabemos qué **debería** haber en cada entrepaño y en qué orden. Desaprovecharlo sería un error. Pero hay un riesgo serio que no aparece en la literatura académica y sí en este negocio: **a la droguería se le paga según el resultado.**

> **Sesgo de confirmación:** si el planograma pesa demasiado, el sistema "ve" el producto esperado aunque haya otro, y declara cumplimiento donde no lo hay. Eso convierte un error de modelo en un pago indebido.

Diseño propuesto:

1. **Dos pasadas.** Primero se etiqueta cada recorte **solo con la evidencia visual**. Después se alinea con el planograma.
2. **El planograma solo desempata.** Solo puede elegir entre candidatos que ya están visualmente cerca (top-k con margen entre el 1.º y el 2.º menor que un umbral). **Nunca cambia el grupo** de una detección con confianza visual alta.
3. **Toda discrepancia entre la evidencia visual y el planograma se registra** y va a revisión humana.
4. **Se mide aparte el desempeño en entrepaños que NO cumplen**, que es justo donde el sesgo haría daño. Las fotos de ejemplo sirven para eso: son góndolas con rieles de otra campaña y un entrepaño mezclado.
5. **Las mismas reglas valen para el voto de vecinos** del re-ranking (§4, etapa 4). Que los productos vayan en bloques también es un prior: un intruso o un faltante dentro de un bloque es justo lo que el voto de vecinos "corregiría".

> **Ajuste v6:** el sistema es un apoyo y no dictamina pagos (§4.1.6), pero el riesgo no desaparece: se traslada al **sesgo de automatización**. Si el auditor confía en la propuesta, el sesgo del sistema se vuelve el del dictamen. Ver §4.2, H1.

El alineamiento se hace por entrepaño con Needleman-Wunsch sobre **columnas**, no sobre cajas sueltas. Una columna es una pila vertical, así los apilados no rompen la secuencia. La similitud visual de cada columna con cada posición esperada es el puntaje de sustitución.

### 4.1.4 Cómo se resuelve cada subproblema

| # | Subproblema | Técnica propuesta | ¿Entrena? | Datos |
|---|---|---|---|---|
| 1 | Calidad de la foto | Reglas: resolución, desenfoque, ángulo, riel visible, firma de WhatsApp | No | — |
| 2 | **Rieles: cuál es, dónde está, escala** | **Emparejamiento con plantilla**: el riel es un gráfico impreso, plano y de diseño conocido. Se empareja la foto contra el arte de cada riel con SuperPoint + LightGlue (o RoMa, más preciso pero ~10× más lento). En un solo paso da identidad del riel, homografía para rectificar y escala en cm | **No** | El arte de cada riel |
| 3 | Mueble multimarca | Mismo emparejamiento sobre el letrero HALEON; las medidas del mueble son conocidas | No | Arte del letrero |
| 4 | **Cajas (caras)** | Detector de 1 clase con pesos de SKU-110K, ajustado con nuestras cajas. Supresión adaptada a bloques de cajas idénticas | Sí, ajuste fino | ~30-100 fotos (~1.500-5.000 cajas) |
| 5 | **Estructura vertical**: apilado, parado, fondo, grada | **Geometría sobre el entrepaño rectificado.** Columnas por solape horizontal; nivel de apilado por orden vertical dentro de la columna; parado por proporción y por la orientación del texto (OCR); fondo por la distancia del borde inferior al riel y por la escala | No al inicio; clasificador ligero si las reglas no alcanzan | — |
| 6 | **Identidad** | Embeddings (DINOv3 o SigLIP2) + kNN contra galería; OCR como desempate de la palabra de variante; salida jerárquica grupo → SKU | Ajuste fino con ArcFace cuando haya datos | Galería (ver 4.1.5) |
| 7 | Cubos y exhibidores | Entradas de galería (son cajas impresas grandes) o clases del detector de estructura | Opcional | Pocas fotos |
| 8 | Planograma esperado | Ficha del PDV + tipo de riel + cubo detectado → uno de los ~31 planogramas | No | Ficha C18 + catálogo C19 |
| 9 | Decodificación con planograma | §4.1.3 | No | — |
| 10 | Conteo y cumplimiento | Motor de reglas determinista | No | Reglas §2.8.5 |
| 11 | Intrusos | Umbral open-set conservador + cola de verificación humana | Calibración | Negativos |

**Observación clave sobre los rieles:** los rieles de las fotos de ejemplo (*"9 síntomas de la gripa"*, *"22 vitaminas"*, *"Alivia la fiebre en 15 minutos"*) **no son los mismos artes** del planograma del Plan Victoria (*"Alivio al instante del dolor de garganta"*, *"El multivitamínico más completo"*, *"Eficaz contra la fiebre y el dolor"*). **Los rieles rotan con las campañas.** Por eso:
- El reconocedor de rieles debe ser una **galería de artes actualizable**, no clases entrenadas.
- La correspondencia riel → planograma va por **tipo de entrepaño** (Dolex adultos, Advil, Niños, Antigripales, Vitaminas), no por arte exacto. Cada campaña nueva solo agrega artes a la galería.

### 4.1.5 Estrategia de datos con 11 PDV

**Las fotos son pocas, pero las instancias no.** Una foto tiene ~40-60 caras. Con 11 PDV y ~2 fotos por medición mensual salen ~22 fotos y **~1.100 caras al mes**. Para ajustar un detector de una sola clase desde SKU-110K, unas pocas decenas de fotos bien anotadas ya alcanzan.

Fuentes de datos, en orden de valor:

| Fuente | Qué aporta | Costo |
|---|---|---|
| **Histórico de auditorías manuales** del Plan Victoria (feb-sep 2026), si existe con fotos y conteos | Verdad de campo de cumplimiento, sin anotar nada | Cero — hay que preguntar si existe |
| **Fotos de droguerías fuera del programa** tomadas por el equipo de campo de Eficacia | Los productos Haleon están en casi todas las droguerías. Sirven para entrenar el detector y la galería (no para validar cumplimiento) | Bajo: ya visitan esas droguerías |
| **Jornada de captura de galería**: comprar 1 unidad de cada SKU (~30 productos) y fotografiarla desde varios ángulos, luces y distancias | ~50 vistas por SKU en una tarde. Galería inicial completa | Muy bajo |
| **Góndola de laboratorio**: con esos productos, armar en oficina un entrepaño que replique el planograma y fotografiar variantes controladas: cumple, falta 1, desorden, apilado inválido, intruso | Casos de **incumplimiento**, que en campo son raros y son justo los que importan para validar | Bajo |
| Imágenes de los planogramas del PDF | Semilla de galería (son renders, con brecha de dominio) | Cero |
| Packshots oficiales de Haleon | Galería limpia de alta resolución | Pedirlos |
| Pre-anotación con SKU-110K y SAM 3 | Acelera la anotación de cajas 5-10× | Bajo |

**Partición:** con 11 PDV, la validación por tienda se hace con **leave-one-store-out**: se entrena con 10 y se evalúa con la que queda, rotando. Los casos de la góndola de laboratorio son un conjunto de prueba aparte, dedicado al incumplimiento.

### 4.1.6 Cómo saber que funciona

> **Definido el 2026-10-02:** el sistema será un **apoyo para clasificar**. El auditor sigue tomando la decisión final; el sistema propone. No dictamina pagos por sí solo.

1. **Verdad de campo** = el conteo del auditor sobre la misma foto. Los registros de auditoría del plan son la primera fuente.
2. **Métricas** (§8): conteo exacto por grupo, coincidencia del dictamen cumple / no cumple, y desempeño separado en entrepaños que no cumplen.
3. **Fase de validación:** durante los primeros meses el sistema corre en paralelo a la auditoría manual y se compara mes a mes. Mide si la propuesta es útil, no si puede reemplazar al auditor.
4. **Criterio de utilidad**, a acordar: por ejemplo, que el auditor acepte sin cambios la mayoría de los grupos y que **nunca** se le proponga "cumple" sobre un entrepaño que no cumple sin marcarlo como dudoso.
5. **Modo de operación — asistente del auditor:** el sistema propone el conteo y el dictamen de cada grupo, y **destaca para revisión** los grupos con margen 0 o ±1 sobre el mínimo, los desacuerdos visual-planograma, las cajas no identificadas y las alertas de intruso.

**Qué cambia por ser un apoyo y no un dictamen automático:**

| Aspecto | Antes (si dictaminara pagos) | Ahora (apoyo para clasificar) |
|---|---|---|
| Punto de operación | Ultra conservador | Se puede **marcar más dudas**: es mejor que el auditor revise un caso de más que uno de menos |
| Alerta de intruso | Precisión crítica para no perder la confianza (§2.7.5) | Sigue importando, pero una alerta falsa cuesta un clic del auditor, no un pago |
| Sesgo hacia el planograma (§4.1.3) | Riesgo de pago indebido | Sigue siendo el riesgo principal: un auditor que confía en la propuesta puede aprobar un error. Las salvaguardas se mantienen |
| Datos | Había que conseguirlos aparte | **Cada corrección del auditor es una etiqueta nueva.** El uso diario alimenta el reentrenamiento |
| Métrica de valor | Exactitud | Exactitud **y tiempo ahorrado por auditoría** |

### 4.1.7 Ruta propuesta

| Fase | Qué | Sale con |
|---|---|---|
| **F0 · Insumos** (sin modelo) | Ficha de los 11 PDV · catálogo de planogramas como datos · protocolo de captura y canal sin compresión · artes de los rieles · histórico de auditorías · compra de productos | Todo lo que el modelo necesita para tener contra qué compararse |
| **F1 · Línea base sin entrenar** | Rieles por plantilla + detector SKU-110K + embeddings sin ajustar + galería de la jornada de captura + motor de reglas. Comparar contra: SAM 3 por ejemplar, un VLM y el detector multiclase (E) | Números reales: dónde falla — ¿conteo, identidad, estructura o selección de planograma? |
| **F2 · Ajuste** | Ajuste fino del detector y de los embeddings; decodificación con planograma y salvaguardas | Modelo candidato |
| **F3 · Validación en paralelo** | 11 PDV en paralelo con la auditoría manual, más auditoría ciega de una muestra | Evidencia de utilidad y medición del sesgo de automatización |
| **F4 · Asistente y escala** | El auditor revisa lo marcado; auditoría ciega periódica; más PDV | Producto |

> **Ajuste v6:** antes de F1, **medir cuánto tarda hoy una auditoría manual**. Y F1 debería apuntar a un MVP — entrepaños, conteo, identidad propuesta y mínimos — antes del pipeline completo (§4.2.4, punto 11).

### 4.1.8 Reevaluación honesta del riesgo

| Antes del Plan Victoria se creía que… | Ahora |
|---|---|
| El reto era el reconocimiento fino (Centrum, presentaciones) | Casi todo es distinguible por diseño y color a la resolución actual; Centrum se cuenta como grupo |
| La resolución era el techo del proyecto | Sigue importando para el margen, pero ya no bloquea |
| El riesgo principal era el modelo | Los riesgos principales son **contar exacto** en bloques densos y apilados, **elegir el planograma correcto** y **no sesgar el resultado hacia el cumplimiento** cuando hay dinero de por medio |

---

## 4.2 Análisis de fallas desde cero (v6)

> **Método:** se supone que el sistema ya está en uso y falló al tercer mes, y se pregunta por qué. Para eso se recorre una medición mensual completa de una droguería, de la foto al dictamen, y se revisa cada supuesto en el que se apoya el diseño.
> Las fallas peligrosas son las **silenciosas**: las que producen un dictamen equivocado sin que nada lo marque como dudoso.

### 4.2.1 Supuestos que damos por ciertos y pueden ser falsos

| # | Supuesto | Por qué podría ser falso | Qué se rompe | Cómo verificarlo |
|---|---|---|---|---|
| SU1 | **Una foto = una góndola completa** con todos los entrepaños Haleon | Encuadres parciales; varias tomas solapadas de la misma góndola; exhibición repartida en varios muebles | Caras contadas **dos veces**, o entrepaños reportados como ausentes | Las primeras fotos reales |
| SU2 | **Todo entrepaño asignado tiene un riel visible** | Rieles caídos o tapados por cajas altas; rieles de campañas anteriores (las 3 fotos de ejemplo los tienen); Today se exhibe en una tira colgante, no en un estante | El entrepaño no se encuentra | Primeras fotos + planogramas |
| SU3 | **El riel indica qué exigir en ese entrepaño** | Un riel puede estar instalado en el estante equivocado | Se aplica **el planograma equivocado** a todo el entrepaño, sin que nada lo marque | Fotos + registros |
| SU4 | **La ficha del PDV es estable** | Un PDV puede subir de Oro a Diamante, cambiar de mueble o poner un cubo entre un mes y otro | Mínimos equivocados | Registros de varios meses |
| SU5 | **Las reglas escritas son las que aplica el auditor** | La práctica de campo puede diferir del documento | El sistema "discrepa" del auditor sin estar mal, o coincide estando mal | **Registros de auditoría** |
| SU6 | **Las reglas son deterministas** | Tres no lo son: pediátricos apilados solo "si los 16 frascos no caben"; Voltaren apilado "sin quitar espacio a analgésicos"; parados "sin afectar la visibilidad de la marca" | El motor no puede decidirlas | Preguntar cómo las aplica hoy el auditor |
| SU7 | **Las reglas no cambian** | El documento es la edición **SWAT 3** (julio 2026); hubo ediciones anteriores, y los cubos valen "a partir de julio" | Comparar meses medidos con reglas distintas | Fecha de cada registro |
| SU8 | **Todo producto Haleon que aparezca está en la galería** | La foto 3 tiene **Advil Teens**, que no está en el plan. Hay empaques promocionales y ediciones especiales | **Falsa alerta de intruso** sobre producto Haleon legítimo | Portafolio Haleon completo |
| SU9 | **Un detector de cajas también cuenta frascos** | Scott son frascos redondos, brillantes y solapados entre sí | Subconteo de Scott | Primeras fotos |
| SU10 | **Las correcciones del auditor son verdad de campo** | Si el auditor acepta propuestas sin mirar (sesgo de automatización), el sistema se valida a sí mismo | El reentrenamiento **aprende sus propios errores** | Auditorías ciegas periódicas |
| SU11 | **Una cara es la cara frontal de una caja** | Cajas de lado, rotadas o de espaldas | El conteo no coincide con el del auditor | Preguntar |
| SU12 | **Más datos de entrenamiento resuelven lo que falle** | Con 11 PDV, varias fallas son de reglas, captura u operación, no de modelo | Se invierte en entrenar lo que no era el problema | Línea base F1 por etapa |

### 4.2.2 Fallas por etapa

Probabilidad: **A** alta · **M** media · **B** baja. "¿Se nota sola?" indica si el sistema puede marcarla como dudosa sin ayuda.

#### A. Captura e ingesta

| # | Falla | Efecto en el dictamen | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| A1 | Varias tomas solapadas de la misma góndola | Caras contadas dos veces → **"cumple" falso** | M | **No** | Protocolo: una foto por góndola o una por entrepaño, sin solape. Si llegan varias, se asocia cada una a los entrepaños que cubre y se deduplica |
| A2 | Un entrepaño queda fuera del encuadre | Grupos en cero → **"no cumple" falso** | A | Parcial | Comparar rieles detectados contra los que exige la ficha. Distinguir **"no visible"** de **"ausente"** |
| A3 | Exhibición repartida (Cuidado Oral o Today en el mostrador) | Falta un entrepaño | A | Parcial | La unidad de análisis es **la medición del PDV**, no la foto: varias fotos se agregan |
| A4 | Foto archivada en el PDV o mes equivocado | Planograma equivocado | B-M | **No** | Fecha EXIF contra el registro; convención de nombres (§7.1.1) |
| A5 | Reenvío comprimido | Pérdida de resolución | M | Sí | Rechazo automático: 1.600 px sin EXIF |
| A6 | Foto de otro mes reutilizada | Dictamen sobre una góndola vieja | B | Sí | Huella perceptual de la imagen + EXIF |
| A7 | Ángulo fuerte, desenfoque, poca luz, reflejo de vitrina | Detección y lectura degradadas | M | Sí | Validador de calidad |

#### B. Estructura: rieles y entrepaños

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| B1 | Riel tapado por cajas altas o caído | Entrepaño no encontrado | M | Parcial | El emparejamiento tolera oclusión parcial; respaldo: inferir el tipo por el contenido |
| B2 | Riel de una campaña anterior | No está en la galería de artes | **A** (pasa en las 3 fotos de ejemplo) | Sí | Galería con artes históricos + respaldo por contenido |
| B3 | **Riel instalado en el estante equivocado** | **Todo el entrepaño se evalúa contra otro planograma** | M | **No** | El tipo de entrepaño se decide por **acuerdo entre riel y contenido**; si discrepan, se marca. Además es un hallazgo de POP |
| B4 | Exhibición sin riel por diseño (Today en tira colgante, Cuidado Oral en otro mueble) | El método de rieles no aplica | A | — | Tratar Cuidado Oral y Today como exhibiciones aparte |
| B5 | 6 o 7 entrepaños (prioridad duplicada) | ¿Cada uno cumple el mínimo solo o se suman? | B | Sí | Regla a confirmar |
| B6 | Góndola confundida con mueble multimarca | Planograma equivocado (en mueble, Oro y Plata tienen 5 entrepaños) | B | Parcial | Ficha + detección del letrero HALEON |

#### C. Conteo

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| C1 | **Cajas idénticas pegadas: se fusionan o se parten** | ±1 cara → puede voltear el dictamen | **A** | **No** | Ajuste fino en bloques densos + **verificación por ancho** (ver 4.2.4) |
| C2 | Apilado cortado por el estante de arriba | Faltan caras apiladas | M | No | Si una columna toca el techo del entrepaño, marcar "posible apilado oculto" |
| C3 | Frascos solapados (Scott) | Subconteo | A | No | Incluir frascos en el ajuste fino; verificación por ancho |
| C4 | Producto del fondo contado, o producto en grada no contado | ±caras | M | No | Geometría + casos de laboratorio |
| C5 | Cajas de lado, rotadas o de espaldas | Conteo distinto al del auditor | M | Parcial | Regla de negocio (SU11) + clase "cara no frontal" |
| C6 | Productos cortados en el borde del entrepaño | ±1 cara | M | Sí | Regla de solape (§6.5) |

#### D. Identidad

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| D1 | **Producto Haleon fuera de la galería** (Advil Teens, Caltrate, ediciones especiales) | **Falsa alerta de intruso** | **A** | Parcial | Galería con el **portafolio Haleon completo** bajo la etiqueta "otro Haleon"; la alerta solo sale tras verificación |
| D2 | Empaque nuevo o promocional | Confianza baja o falsa alerta | M | Parcial | Abstención + alta rápida en la galería |
| D3 | Competidor parecido aceptado como Haleon (Dolofen como ActivGel) | Caras de más + alerta perdida | M | **No** | Umbral + OCR de la marca + conjunto adversarial |
| D4 | Confusión entre SKUs **del mismo grupo** (Rápida Acción ↔ Avanzado ↔ ActivGel) | Afecta el **orden**, no el conteo del grupo | M | No | Propiedad útil del diseño: el conteo por grupo es robusto a estos errores |
| D5 | Confusión **entre grupos** (Advil Max ↔ Fem; Gripa Max ↔ AdviTabs) | Mueve caras de un grupo a otro | B-M | No | Métrica de confusión por grupo |
| D6 | Brecha entre galería (renders, laboratorio) y tienda | Confianza baja al inicio | A al inicio | Sí | Priorizar recortes reales en la galería |

#### E. Planograma y decodificación

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| E1 | Ficha del PDV desactualizada | Mínimos equivocados | M | **No** | Ficha **versionada por mes**; validar número de entrepaños detectados contra la categoría |
| E2 | Variante de cubo mal inferida | Orden esperado equivocado en 2 entrepaños | M | Parcial | La ficha manda; la foto valida; la discrepancia se marca |
| E3 | **Sesgo hacia lo esperado por el planograma** | El sistema "ve" lo que debería haber | M | **No** | Salvaguardas §4.1.3 |
| E4 | **Sesgo hacia lo esperado por el voto de vecinos** (re-ranking de §4 etapa 4) | Un producto distinto dentro de un bloque se "corrige" al SKU del bloque — justo el caso de un intruso o un faltante | M | **No** | **El voto de vecinos es otra forma de prior**: se le aplican las mismas salvaguardas que al planograma |
| E5 | El planograma muestra más caras que el mínimo (D3 de §2.8.7) | El diff marca "faltantes" en un entrepaño que sí cumple → confunde | A | Sí | Separar en la salida **"cumple el mínimo"** de **"difiere del planograma"** |
| E6 | Alineamiento confuso con apilados y SKUs repetidos | Diferencias mal localizadas | M | Parcial | Alinear por columnas, con tolerancias |

#### F. Reglas

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| F1 | Reglas de criterio (SU6) | El motor no puede decidir | A | — | No se automatizan: se marcan siempre para el auditor |
| F2 | Fórmula del puntaje desconocida (§6.13) y orden sin definir (§6.15) | No se puede proponer un puntaje | A | — | Proponer conteo y dictamen por grupo; el puntaje lo pone el auditor hasta conocer la fórmula |
| F3 | Edición de reglas distinta según el mes | Comparación injusta entre meses | M | **No** | Catálogo de reglas y planogramas **versionado por vigencia** |
| F4 | Discrepancias del documento (D1, D2, D4 de §2.8.7) | Ambigüedad en 3 casos | A | — | Confirmar con Haleon |

#### G. Validación

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| G1 | La verdad de campo usa otra edición de reglas, o se tomó en otro momento que la foto | Discrepancias falsas | M | **No** | Comparar solo foto y conteo del mismo momento; registrar la edición de reglas |
| G2 | **Muestra pequeña** | Con 22 auditorías sin errores, el error real todavía podría ser de hasta **~13 %** (regla del tres: 3/22) | A | — | Reportar intervalos de confianza; sumar casos de laboratorio |
| G3 | Fuga entre entrenamiento y prueba (misma tienda, mismo mes) | Métricas infladas | M | **No** | Leave-one-store-out |
| G4 | La góndola de laboratorio es más fácil que la real | Optimismo | M | — | Reportarla por separado |

#### H. Operación

| # | Falla | Efecto | Prob. | ¿Se nota sola? | Mitigación |
|---|---|---|---|---|---|
| H1 | **Sesgo de automatización**: el auditor acepta sin mirar | Los errores del sistema se vuelven oficiales **y** el reentrenamiento aprende de ellos | **A** | **No** | **Auditoría ciega periódica**: una muestra de PDV cada mes se audita sin ver la propuesta. Vigilar tasas de aceptación sospechosamente altas |
| H2 | Cambian las reglas o los planogramas y el catálogo no | Evaluación contra reglas viejas | M | **No** | Responsable de actualizar el catálogo y versión explícita |
| H3 | **Esfuerzo desproporcionado para 11 PDV** | Se construye un sistema de 19 componentes que cuesta más que la auditoría manual | M | Sí | Medir cuánto tarda hoy una auditoría; empezar por un MVP (4.2.4) |

### 4.2.3 Las 10 fallas más peligrosas

Ordenadas por **efecto sobre el dictamen × probabilidad × que sean silenciosas**:

| # | Falla | Por qué está arriba |
|---|---|---|
| 1 | **H1 · Sesgo de automatización** | Silenciosa, probable, y **corrompe el ciclo de datos**: el sistema termina reentrenándose con sus propios errores |
| 2 | **A1 / A3 · Fotos solapadas o exhibición repartida** | Doble conteo o entrepaños "ausentes"; la unidad de análisis estaba mal definida (foto en vez de PDV) |
| 3 | **C1 · Cajas idénticas fusionadas o partidas** | Es la métrica central; una cara voltea el dictamen |
| 4 | **B3 · Riel en el estante equivocado** | Arruina el entrepaño completo sin marcar nada |
| 5 | **E3 / E4 · Sesgo hacia lo esperado** (planograma **y** vecinos) | El voto de vecinos tenía el mismo riesgo que el planograma y no tenía salvaguarda |
| 6 | **D1 · Producto Haleon fuera de la galería** | Ya pasó en una de las 3 fotos de ejemplo (Advil Teens) |
| 7 | **F1 / F2 · Reglas de criterio y fórmula desconocida** | Parte del dictamen no es automatizable hoy |
| 8 | **SU5 / G1 · Reglas escritas ≠ práctica del auditor** | Toda la validación depende de esto |
| 9 | **E1 · Ficha desactualizada** | Silenciosa; todos los mínimos salen mal |
| 10 | **D3 · Competidor parecido aceptado** | Caras de más y alerta perdida a la vez |

### 4.2.4 Cambios de diseño que salen de este análisis

1. **La unidad de análisis es la medición mensual del PDV, no la foto.** Varias fotos se asocian a los entrepaños que cubren, se deduplican, y la salida distingue **"no visible"** de **"ausente"**. *(A1, A2, A3)*
2. **El tipo de entrepaño se decide por acuerdo entre riel y contenido**, no solo por el riel. Si discrepan, se marca. *(B1, B2, B3)*
3. **Verificación de conteo por ancho, independiente del detector.** Si se conoce la clase de un bloque y el ancho típico de su caja, el ancho del bloque predice cuántas caras tiene. Si la predicción no coincide con lo detectado, se marca el bloque. Es una segunda opinión geométrica justo donde el detector es débil. *(C1, C3)*
4. **Toda información de contexto es un prior y se trata igual.** Esto vale para el planograma y para el voto de vecinos: solo desempata entre candidatos cercanos y nunca cambia el grupo de una caja segura. *(E3, E4)*
5. **La salida separa "cumple el mínimo" de "difiere del planograma".** Son dos preguntas distintas y el planograma a veces pide más que el mínimo. *(E5)*
6. **Las reglas de criterio siempre van al auditor.** El motor no las resuelve. *(F1)*
7. **Reglas, planogramas y fichas versionados por mes.** Edición SWAT, vigencia de cubos y categoría del PDV en cada medición. *(F3, E1, H2)*
8. **La galería cubre todo el portafolio Haleon OTC**, no solo los SKUs del plan. Lo que no está en el plan es "otro Haleon", no intruso. *(D1)*
9. **Auditoría ciega periódica** para medir el sesgo de automatización y conservar etiquetas independientes. *(H1, SU10)*
10. **Cuidado Oral y Today como exhibiciones aparte**, con su propio tratamiento. *(B4)*
11. **Un MVP antes del pipeline completo.** Con 11 PDV, la primera versión útil puede ser: encontrar entrepaños, contar cajas, proponer la identidad y aplicar los mínimos, con el auditor confirmando con un clic. La fusión con OCR, la calibración fina de intrusos y la decodificación con planograma se agregan cuando los datos muestren que hacen falta. Antes de construir, **medir cuánto tarda hoy una auditoría manual**: es la línea base del valor. *(H3, SU12)*

### 4.2.5 Qué pueden confirmar o refutar los registros de auditoría

Los registros que van a llegar atacan directamente varias de estas fallas:

| Pregunta | Falla o supuesto |
|---|---|
| ¿Cuentan caras por grupo como la tabla del documento? ¿Cómo tratan apilados, cajas de lado y reglas de criterio? | SU5, SU6, SU11, F1 |
| ¿Qué edición de reglas aplicaba en cada registro? ¿Antes o después de julio? | SU7, F3, G1 |
| ¿La categoría o el mueble de algún PDV cambió entre los dos registros? | SU4, E1 |
| ¿Cómo se calcula el puntaje de exhibición? ¿El orden resta? | F2, §6.13, §6.15 |
| ¿Traen fotos? ¿Del mismo momento que el conteo? ¿Cuántas por PDV? | A1, A3, G1 |
| ¿Qué grupos fallan más? ¿Cada cuánto aparece producto no-Haleon? | Priorización de C1, tasa base de §2.7.5 |

**Lo que respondió el registro de agosto (§2.9):**
- **Fotos:** sí trae, 3 por PDV, una por sección y sin solape (A1, A3).
- **Quién las toma:** el usuario parece ser el mismo transferencista de Haleon (G1).
- **Lo que sigue sin respuesta:** la forma de contar, la edición de reglas, el puntaje y los grupos que fallan. Las columnas de novedades y KPI vienen vacías.

---

## 5. Inventario de componentes — qué usamos, qué reentrenamos, qué construimos

| # | Componente | Base / punto de partida | Estrategia | Datos necesarios | Esfuerzo |
|---|---|---|---|---|---|
| C1 | **Validador de calidad de imagen** | — | **Construir** (reglas: resolución, blur, ángulo, riel visible) | Ninguno | Bajo |
| C2 | **Detector de estructura** (montantes, cubos, letrero HALEON) | Detector ligero pre-entrenado en COCO, o entradas de galería | **Reentrenar** solo si hace falta | Pocas decenas de fotos | Bajo |
| C3 | **Emparejador de rieles** (identidad, rectificación y escala) | SuperPoint + LightGlue (o RoMa) contra una galería de artes de rieles | **Usar tal cual**; la galería se actualiza por campaña | Arte de cada riel, actual e histórico | Bajo |
| C4 | **Delimitador de entrepaño asignado** | — | **Construir** (geometría: riel × montantes × nivel superior) | Reglas + validación manual | **Medio — crítico** |
| C5 | **Rectificación por entrepaño** | OpenCV, homografía de 4 puntos | **Usar tal cual** (geometría clásica) | Ninguno | Bajo |
| C5b | *Plan B rectificación* | ShelfRectNet | **Reentrenar** si C5 falla | ~1-2k imgs con esquinas | Medio |
| C6 | **Detector de facings** | Pesos pre-entrenados en **SKU-110K** | **Reentrenar** (fine-tune, 1 clase) | ~300-500 imgs anotadas | Medio |
| C6b | Estructura del entrepaño: **columnas, apilado, parado, frontal / grada / fondo** + verificación de conteo por ancho | Geometría sobre el entrepaño rectificado | **Construir** reglas; cabeza aprendida solo si las reglas no alcanzan | Etiquetas de estructura en F1 | **Medio** |
| C7 | **Backbone de embeddings** | **DINOv3** o SigLIP2 | Sin ajustar al inicio; **reentrenar** (ArcFace/Proxy-Anchor) cuando haya recortes reales | Galería de ~24 clases visuales + portafolio Haleon completo como "otro Haleon" | **Alto — núcleo del reconocimiento** |
| C8 | **Índice vectorial** | FAISS / HNSW | **Usar tal cual** | — | Muy bajo |
| C9 | **Calibrador de umbral de rechazo** | — | **Construir** (curva P/R sobre set de negativos) | **Set de negativos curado** (competencia + clutter) | Medio |
| C10 | **OCR sobre el crop** | PaddleOCR / DocTR / TrOCR | **Usar tal cual** al inicio | Opcional | Bajo |
| C11 | **Fusión visual + texto** | — | **Construir** (fusión tardía de embeddings) | Reusa datos de C7 | Medio |
| C12 | **Re-ranking geométrico** | — | **Construir** (reglas / voto de vecindad) | Ninguno | Bajo |
| C13 | **Motor de conteo y mínimos** (S1, S2) | — | **Construir** (reglas de apilado, cubos y orientación por SKU) | Reglas §2.8.5 + tabla de mínimos §2.8.3 | Medio |
| C14 | **Motor de planograma y puntaje** (S3, S6) | Needleman-Wunsch | **Construir** (alineamiento por entrepaño + fórmula de puntaje) | Catálogo C19 + respuesta a §6.13 y §6.15 | Medio |
| C15 | **Motor de alertas** (S4) | — | **Construir** (umbral + reglas de supresión de ruido) | Set de negativos de C9 | Medio |
| C16 | **Taxonomía de SKU y grupos** | — | **Construir** (artefacto de datos: SKU → grupo → entrepaño) | Plan Victoria §2.8 | Bajo — ya definida en el documento |
| C17 | *Generador de sintéticos* | Blender + packshots | **Construir**, solo si faltan ejemplos | Packshots de catálogo | Alto — probablemente innecesario |
| C18 | **Ficha de PDV**, versionada por mes | — | **Construir** (maestro de datos) | Categoría, región, variante de cubo y tipo de mueble de cada uno de los 11 PDV, por mes | Muy bajo |
| C19 | **Catálogo de planogramas y reglas**, versionado por vigencia | — | **Construir** (artefacto de datos: secuencias estructuradas + edición SWAT) | Los ~31 planogramas de §2.8.7 | Bajo — transcripción ya hecha |
| C20 | **Agregador de la medición del PDV** | — | **Construir**: asocia varias fotos a entrepaños, deduplica, distingue "no visible" de "ausente" | — | Medio |
| C21 | **Muestreo de auditoría ciega** | — | **Construir** (proceso + herramienta): una muestra mensual de PDV se audita sin ver la propuesta | — | Bajo |

### Resumen ejecutivo

- **Se usa tal cual:** emparejador de rieles (C3), rectificación clásica (C5), índice vectorial (C8), OCR (C10).
- **Se reentrena:** detector de facings (C6), **backbone de embeddings (C7)** cuando haya recortes reales; detector de estructura (C2) solo si hace falta.
- **Se construye desde cero:** validador de calidad (C1), **delimitador de entrepaño (C4)**, estructura del entrepaño (C6b), calibrador de umbral (C9), fusión visual-texto (C11), re-ranking (C12), los tres motores de negocio (C13, C14, C15), el agregador de la medición (C20), el muestreo de auditoría ciega (C21) y tres artefactos de datos: taxonomía (C16), ficha de PDV (C18) y catálogo de planogramas (C19).
- **MVP (§4.2.4):** C1, C3, C4, C5, C6, C6b, C7 sin ajustar, C13, C16, C18, C19, C20. El resto entra cuando los datos lo justifiquen.
- **No se entrena nada multiclase end-to-end. No se construye galería de competencia.**

### Componentes eliminados por el reencuadre

| Componente | Por qué ya no se necesita |
|---|---|
| Galería y clasificación de SKUs de competencia | La competencia solo se rechaza, no se identifica |
| Detección exhaustiva de toda la categoría | El denominador es el entrepaño asignado |
| Reconocimiento de presentación / conteo de tabletas | Fuera de alcance explícito |
| Delimitación de ROI por cenefa de sección | Superada por la delimitación por entrepaño, más precisa |
| Cálculo de participación porcentual (mix) | El Plan Victoria mide caras contra mínimos, no porcentajes (§2.8.3) |

> Needleman-Wunsch estuvo en esta lista en v2 y **se restableció en v4.1**: el planograma del Plan Victoria sí prescribe orden (§2.8.7). Ahora vive en C14.

---

## 6. Decisiones bloqueantes

> Estas definiciones condicionan el protocolo de anotación y el diseño de C4/C13/C14. Cambiarlas después implica retrabajo.

### 6.0 ¿Qué significa exactamente "la marca"? 🔴 fundacional

El enunciado del alcance dice *"la participación de la misma marca compitiendo con la misma marca"*. Hay dos lecturas y dan resultados opuestos.

Evidencia de la foto canónica:
- **E2**: riel de Dolex, once cajas Dolex, **más 2 Advil Children** al final.
- **E1**: riel de Dolex Gripa, y encima **Advil Gripa, Advil Gripa Max ×3, Centrum ×5, Scott ×2**.

| Lectura | ¿Advil Children en E2 es intruso? | Denominador de S1 | Forma del documento de participación |
|---|---|---|---|
| **(a) "marca" = Haleon** *(supuesto actual del documento)* | No | Todos los SKUs Haleon del entrepaño | Una tabla por entrepaño, con SKUs de varias marcas |
| **(b) "marca" = Dolex / Advil / Centrum por separado** | **Sí** | Solo los SKUs de esa marca | Una tabla por entrepaño-marca |

Bajo la lectura (b), la foto canónica dispararía alertas sobre Advil Children, Centrum y Scott — todos producto Haleon legítimo.

Afecta directamente: qué dispara S4, el denominador de S1, la taxonomía C16, y el diseño de C13.

**Estado:** ✅ resuelta en §2.8 — "marca" = portafolio Haleon, medido por grupos de familia. Advil Children, Centrum y Scott en un entrepaño Haleon no son intrusos.

### 6.1 ¿Cómo se identifica un entrepaño asignado? 🔴 máxima prioridad

Opciones:
- **(a) Por el riel promocional** — hipótesis actual. Un riel Haleon marca el entrepaño de encima. Elegante y autocontenido en la foto.
- **(b) Por posición fija documentada** — "entrepaños 2 y 3 desde arriba". Frágil: el orden de rieles varía entre tiendas (O4).
- **(c) Documentado por tienda** — requiere maestro por punto de venta.
- **(d) Híbrido** — riel como señal primaria, documento como validación.

Preguntas derivadas:
- ¿Siempre hay riel en un entrepaño asignado? ¿Qué pasa si falta o está mal instalado?
- ¿Un entrepaño sin riel puede seguir siendo asignado?
- ¿Puede haber un riel Haleon sobre un entrepaño **no** asignado?
- ¿La asignación es del **entrepaño completo** o de un **tramo horizontal** de él? *(En E1 de la foto canónica hay un hueco grande que podría ser el límite entre dos asignaciones, o simplemente un quiebre.)*

> ⚠️ **Evidencia de §2.7.1:** el riel **no dicta qué SKUs van encima**. En E1 hay Centrum y Scott sobre un riel de Dolex Gripa. El riel sirve como delimitador geométrico, pero **usar su marca para validar el contenido generaría falsas alertas sobre producto Haleon legítimo**.

**Estado:** 🟡 parcial — el Plan Victoria asocia cada riel a un tipo de entrepaño (§2.8.4) y en el mueble multimarca todo es Haleon. Sigue abierto: rieles ausentes o de otra campaña, riel en el estante equivocado, y Cuidado Oral / Today sin riel. Decisión v6: el tipo de entrepaño sale del **acuerdo entre riel y contenido** (§4.2.4).

### 6.2 ¿Cuál es la unidad de participación?

Caso real: bloque de Advil Children de 4 ancho × 3 alto = 12 cajas, que ocupan el mismo espacio lineal que 4.

| Opción | Definición | Apilado cuenta |
|---|---|---|
| **Lineal (cm)** | cm lineales del SKU / cm lineales del entrepaño | Una vez |
| **Facings** | Caras frontales visibles del SKU / total de caras | Todas |
| **Área (cm²)** | Área frontal del SKU / área del entrepaño | Proporcional |

El documento de participación objetivo probablemente ya implica una de estas. **Hay que leerlo y alinearse con él**, no elegir por criterio técnico.

> ⚠️ **Medido en §2.7.3:** sobre el entrepaño E2 de la foto canónica, Dolex Rápida Acción da **15.4 % por facings** vs **26.3 % por lineal**, y **intercambia el primer lugar** con Dolex Niños 2+. La definición no ajusta los números: cambia cuál SKU es el dominante, y con ello la categoría de la tienda.

**Estado:** ✅ resuelta en §2.8.3 — **número de caras** por grupo contra un mínimo.

### 6.3 ¿Cómo se convierte la desviación en categoría de cumplimiento?

- ¿Cuántas categorías y cómo se llaman? (¿Oro/Plata/Bronce? ¿A/B/C?)
- ¿El score es por entrepaño y luego se agrega, o es global de la góndola?
- ¿Qué peso tiene cada desviación? ¿Un SKU 5 puntos por debajo pesa igual que otro 5 puntos por encima?
- ¿Las alertas de intruso penalizan la categoría, o son una salida independiente?
- ¿Hay umbral de tolerancia? (ej. ±3 puntos porcentuales se considera cumplido)

**Estado:** 🟡 parcial — las categorías son Diamante, Oro, Plata y Bronce, y son **de inscripción**: el sistema no las asigna (§2.8.2). Lo que queda abierto pasó a §6.13 (fórmula del puntaje) y §6.15 (si el orden puntúa).

### 6.4 ¿Cuál es la lista exacta de SKUs del documento de participación?

Esto define literalmente las clases del modelo. Casos concretos a resolver:
- ¿Centrum Men, Women, Silver +50, Silver Men, Silver Women y Advance son **6 SKUs distintos** o un solo "Centrum"? *(Determina si hace falta OCR de alta resolución — O7)*
- ¿Dolex Niños 2+ y Dolex Niños 7+ son distintos o un solo "Dolex Niños"?
- ¿Advil Espalda y Cuello y Advil Max son distintos?
- ¿Qué pasa con un SKU Haleon presente en el entrepaño pero **ausente del documento**? ¿Cuenta en el denominador? ¿Genera alerta?

**Estado:** ✅ resuelta en §2.8 y §4.1.1 — Centrum se mide como un grupo; Niños 2+ y 7+ son SKUs distintos del mismo grupo; Espalda y Cuello y Max son grupos distintos; un SKU Haleon fuera del plan es **referencia adicional permitida**, no intruso.

### 6.5 ¿Qué se hace con un facing parcialmente dentro del entrepaño?

O11: hay productos recortados en los bordes. Un facing que cruza el límite lateral del entrepaño asignado:
- ¿Se cuenta si ≥50% de su ancho está dentro?
- ¿Se descarta siempre?
- ¿Se cuenta solo la porción de cm lineales que cae dentro?

Y en vertical: un producto que sobresale del entrepaño hacia arriba.

**Estado:** ⬜ pendiente

### 6.6 ¿El documento de participación especifica algo más que proporciones?

- ¿Orden de izquierda a derecha?
- ¿Contigüidad de bloque? (todos los Dolex juntos)
- ¿Posición vertical? (Advil a nivel de ojos)
- ¿Cantidad mínima de facings por SKU?

Si solo especifica proporciones, Needleman-Wunsch se descarta y C12 se simplifica.

**Estado:** ✅ resuelta en §2.8.7 — el planograma **sí** especifica orden de izquierda a derecha, contigüidad de bloques y posición vertical (apilado, parado). Lo que falta es si el orden **puntúa** (§6.15).

### 6.7 ¿Cuál es el costo relativo de cada tipo de error en la alerta de intruso?

Define el punto de operación del umbral de C9:
- **Falsa alerta** (Haleon legítimo marcado como intruso): manda a alguien a revisar un entrepaño correcto. Costo operativo, pérdida de confianza en el sistema.
- **Alerta perdida** (intruso contado como Haleon): suma caras falsas a un grupo y oculta un incumplimiento real.

¿Cuál duele más al negocio?

**Estado:** ⬜ pendiente

### 6.8 ¿Cuántas fotos por góndola y dónde corre la inferencia?

- Si los entrepaños asignados no caben en un encuadre → stitching o una foto por entrepaño.
- App móvil on-device vs batch en servidor: define latencia, tamaño de modelo, y si el validador de calidad (C1) puede rechazar la foto en sitio.

**Estado:** ⬜ pendiente

### 6.9 ¿El denominador es el ancho del riel o el espacio ocupado?

Derivada de §2.7.2. El riel abarca el módulo completo; los productos ocupan menos (en E3 de la foto canónica el hueco es ~30 %).

| Opción | Efecto | Incentivo que crea |
|---|---|---|
| **Sobre el ancho del riel** | Un hueco baja la participación de todos los SKUs | "Llena tu espacio" |
| **Sobre el espacio ocupado** | La participación es relativa entre lo presente; los huecos se reportan aparte (S5) | "Respeta las proporciones" |

Son sistemas de incentivos distintos y dan categorías distintas para la misma foto.

**Estado:** ✅ ya no aplica — el Plan Victoria mide caras contra mínimos, no porcentajes. Los huecos se reportan aparte (S5).

### 6.10 ¿Cómo se mide un exhibidor escalonado (grada)?

Derivada de §2.7.4. El bloque Centrum de la foto canónica tiene SKUs distintos a distintas alturas compartiendo el mismo tramo lineal (Women sobre Men sobre Advance).

- ¿Centrum Women y Centrum Men **comparten** los mismos cm lineales (ambos cuentan el tramo completo)?
- ¿Se **reparten** el tramo entre ellos?
- ¿En zonas de grada se cambia a medición por **área**?
- ¿Un producto elevado sobre una grada cuenta igual que uno a ras de anaquel?

Esto también define la etiqueta de anotación de C6b: hay que distinguir **facing elevado en grada** (cuenta) de **back-stock detrás de una fila** (no cuenta), que visualmente se parecen.

**Estado:** ✅ resuelta en §2.8.5 — el plan define qué SKUs pueden contarse apilados. Queda abierta la regla de criterio de pediátricos ("solo si los 16 frascos no caben"), que va al auditor (§4.2, F1).

### 6.11 ¿Cuál es la tasa base real de intrusos?

Derivada de §2.7.5. En la foto canónica hay **cero intrusos** en los tres entrepaños asignados. Si eso es lo normal, la alerta S4 sufre colapso de precisión.

- ¿En qué porcentaje de visitas aparece realmente un intruso?
- ¿Cuántos por entrepaño cuando ocurre?
- ¿Cuál es la precisión mínima aceptable para que el equipo de campo confíe en la alerta?

Sin este dato no se puede fijar el punto de operación del umbral (C9).

**Estado:** ⬜ pendiente — se estimará con los registros de auditoría que van a llegar. Al ser un apoyo, una alerta falsa cuesta una revisión, no un pago (§4.1.6).

### 6.12 ¿Hay que distinguir la presentación de Dolex Avanzado?

Derivada de §2.8.5. El alcance dice "sin presentación", pero el Plan Victoria solo valida el apilado de **Dolex Avanzado x10**. Opciones:
- Distinguir x10 de x100/x200 solo para este SKU (las cajas difieren mucho en tamaño, puede ser viable).
- No validar apilados de Dolex Avanzado y contarlos como una sola cara (conservador).

**Estado:** 🟡 propuesta en §4.1.1 — Avanzado x10 y Rápida Acción son empaques distintos (caja pequeña vs caja grande), así que se tratan como dos clases visuales sin leer la presentación. Falta confirmación de Haleon.

### 6.13 ¿El indicador de exhibición es binario o proporcional?

¿Los 50 puntos se ganan solo si **todos** los grupos cumplen su mínimo, o se otorgan en proporción a los grupos/entrepaños que cumplen? ¿Hay tolerancia? ¿Cuenta el entrepaño de Cuidado Oral / Today?

**Estado:** ⬜ pendiente — define el motor C14

### 6.14 ¿Cómo se relacionan los grupos anidados?

"Total Advil Adultos" y "Advil Espalda y Cuello" aparecen en el mismo entrepaño; igual "Total Antigripales" con "Advil Gripa Max" y "Total AdviTabs". ¿Espalda y Cuello **cuenta dentro** de Total Advil Adultos, o son caras adicionales? Cambia el mínimo real de caras del entrepaño.

**Estado:** ✅ resuelta en §2.8.7 — son disjuntos

### 6.15 ¿El orden dentro del entrepaño puntúa?

El planograma prescribe secuencia y posición (§2.8.7). ¿Un entrepaño con el conteo correcto pero en desorden pierde puntos, o el orden solo se reporta como recomendación? ¿Hay tolerancia (p. ej. bloques correctos pero invertidos)?

**Estado:** ⬜ pendiente — define si el alineamiento de secuencias es regla dura o diagnóstico

### Decisiones ya cerradas por el reencuadre

| Pregunta anterior | Resolución |
|---|---|
| ¿Alcance de categoría y denominador del SoS? | ✅ El entrepaño asignado. No la categoría completa |
| ¿Granularidad de identificación? | ✅ ~24 clases visuales fijadas por las reglas (§4.1.1). **Sin presentación** |
| ¿Hay que clasificar competencia? | ✅ No. Solo rechazo binario → alerta |
| ¿Existe planograma digital de referencia? | ✅ Sí — el Plan Victoria: ~31 planogramas con mínimos, orden y posición (§2.8.7) |
| ¿Tamaño del catálogo? | ✅ 25 SKUs OTC y vitaminas + 11 de Cuidado Oral + 6 Today en el plan, más el resto del portafolio Haleon como "otro Haleon" |

---

## 7. Datos y anotación

### 7.1 Protocolo de captura

1. **Sin recompresión.** App propia, envío como archivo, o carga directa. Mínimo 8 MP. **Nunca WhatsApp como foto.**
   > **Definido el 2026-10-02:** el equipo de campo enviará las fotos **como archivo** a un grupo, y luego se suben al proyecto. Si el grupo es de WhatsApp, deben enviarse con la opción **Documento**, no como foto o imagen; así llegan con la resolución original y con EXIF (fecha y hora de la toma), que sirve para enlazar cada foto con su registro de auditoría.
2. **Encuadre que cubra todos los entrepaños asignados**, cámara perpendicular al plano, a media altura del bloque asignado.
3. **El riel completo, de borde a borde, visible en cada toma.** Sin riel no hay identificación de entrepaño, ni rectificación, ni escala. Es requisito duro.
4. Si los entrepaños asignados no caben → una toma por entrepaño, o tomas con ~40% de solape.
5. **Sin flash** sobre empaques satinados.
6. **Test de aceptación en sitio:** ¿se lee la palabra de variante en una caja Dolex ("FORTE", "ActivGel", "Avanzado")? Si no, repetir la toma.

> El test de la palabra de variante reemplaza al antiguo test del Centrum, que era más exigente porque apuntaba a la presentación. Sigue siendo un criterio binario y verificable sin saber de ML. *(El Plan Victoria confirmó que Centrum se mide como un solo grupo, así que el listón no vuelve a subir.)*
7. **Todo lo de la marca en la foto:** cada toma debe incluir todos los entrepaños Haleon del PDV, incluido el de Cuidado Oral / Today si existe.

### 7.1.1 Organización de las fotos y los registros

Las fotos reales y los registros de auditoría son **datos**, no documentación. Viven en `datos/`. *(Actualizado 2026-10-21: el repositorio es privado y, por decisión del usuario, `datos/` se versiona para poder trabajar desde otra máquina. Contiene información de PDV y de pagos: el repositorio no se hace público.)*

```
datos/
  auditorias/          registros de auditoría tal como llegan
  fotos/
    <AAAA-MM>/         mes de medición
      <codigo_pdv>/    un directorio por PDV
        <codigo_pdv>_<AAAA-MM-DD>_<n>.jpg
```

- `codigo_pdv` es el mismo identificador del PDV que use el registro de auditoría, para poder cruzar foto y conteo del auditor sin ambigüedad.
- Se conservan los archivos originales sin editar. Cualquier recorte o anotación va en otra carpeta.

### 7.2 Estrategia de anotación por fases

> **Recalibrado en v6** al volumen real: 11 PDV ≈ 20-30 fotos al mes. Los volúmenes de v2 (300-500 imágenes) no son alcanzables con fotos del programa y no hacen falta para ajustar modelos pre-entrenados.

| Fase | Qué se anota | Volumen realista | Truco de eficiencia |
|---|---|---|---|
| F0 | **Rieles**: solo hace falta su arte, no anotarlos | 1 arte por riel, actual e histórico | Pedir los artes a Haleon; si no, recortarlos de fotos |
| F0b | **Entrepaños**: tipo y límites | Todas las fotos que lleguen (pocas) | Validación humana de §6.1 |
| F1 | **Cajas** dentro de los entrepaños, con su estructura (columna, nivel de apilado, parado, frente/fondo/grada) | 30-60 fotos ≈ 1.500-3.500 cajas en los primeros 2-3 meses, más laboratorio y droguerías fuera del programa | Pre-anotación con SKU-110K y SAM 3; el anotador solo corrige |
| F2 | **Galería**: ~24 clases + portafolio Haleon completo como "otro Haleon" | ~50 vistas por clase | Jornada de captura con productos comprados (§4.1.5) + recortes reales agrupados por similitud |
| F2b | **Negativos**: competencia y fondo | Unos cientos de recortes | Salen gratis de las fotos: todo lo que está fuera de los entrepaños Haleon |
| F3 | **Correcciones del auditor** + **auditoría ciega** | Continuo | Las correcciones entran como etiquetas; las de la auditoría ciega son las únicas independientes del sistema (§4.2, H1) |

**Nota sobre F2b:** este set es nuevo y es consecuencia directa del reencuadre. Sin él no hay forma de calibrar el umbral de intruso, y la literatura advierte que sin ejemplos que mapeen a "rechazar" el modelo asigna todo al SKU conocido más cercano.

### 7.3 Reglas de partición de datos

- **Split por tienda, NUNCA aleatorio por imagen.** Con fotos casi idénticas, el split aleatorio infla métricas y oculta el sobreajuste al layout.
- Con 11 PDV: **leave-one-store-out** (entrenar con 10, evaluar con la restante, rotando).
- Fotos de droguerías fuera del programa: solo en entrenamiento, nunca en la evaluación de cumplimiento.
- La góndola de laboratorio se reporta como conjunto aparte.
- Los sets adversariales **Tipo A** y **Tipo B** (§2.6) se reportan por separado.

### 7.4 Aumentos de datos requeridos por la evidencia

- Oclusión con rectángulos blancos/amarillos simulando **stickers de precio** (O8) — crítico: un sticker mal ubicado puede disparar una falsa alerta de intruso
- **Glare / reflejo especular** en superficies satinadas (O9)
- Variación de **temperatura de color** e iluminación
- **Perspectiva** hasta ~30°
- Degradación por **compresión JPEG** — robustez ante el canal
- **Variación de proporciones de caja** solo dentro de clases que agrupan varios formatos (Advil Max x10 y x72). **No** entre Dolex Rápida Acción y Avanzado x10, donde el tamaño sí distingue la clase (§4, notas de diseño)

---

## 8. Métricas

> La métrica que define el éxito es **si el sistema dictamina cumple / no cumple igual que el auditor, grupo por grupo**, y si le ahorra tiempo. No el mAP. *(La "categoría correcta" de v2 ya no aplica: la categoría es de inscripción.)*

| Capa | Métrica | Por qué |
|---|---|---|
| Estructura | **Accuracy de identificación del entrepaño asignado** | Si falla, todo lo demás es ruido |
| Detección | mAP@50 dentro del entrepaño | Estándar |
| Detección | **MAE del conteo de caras por entrepaño** | Propaga directo al dictamen por grupo |
| Reconocimiento | Top-1 sobre galería Haleon completa | — |
| Reconocimiento | **Accuracy en set adversarial Tipo A** | El top-1 global lo dominan los SKUs fáciles |
| **Alerta S4** | **Precisión y recall de alerta de intruso, medidos a la tasa base REAL** | Salida de negocio directa. Medirla sobre un set balanceado miente: a tasa base realista la precisión colapsa (§2.7.5) |
| **Alerta S4** | **Tasa de falso positivo por facing** | Es el número que hay que empujar a ~0.06 % para tener precisión útil |
| **Alerta S4** | **Curva P/R sobre set adversarial Tipo B** | Define el punto de operación del umbral |
| Reconocimiento | Tasa de abstención | Un sistema que abstiene 5% vale más que uno que adivina todo |
| Geometría | Error de escala px/cm por entrepaño | Solo para medir huecos en cm y el ancho del entrepaño de Cuidado Oral |
| Estructura | **% de entrepaños "no visibles" vs "ausentes" bien distinguidos** | Evita dictar "no cumple" por un encuadre (§4.2, A2) |
| Operación | **Tasa de aceptación sin cambios** y **discrepancia en la auditoría ciega** | Mide el sesgo de automatización (§4.2, H1) |
| Valor | **Minutos por auditoría**, antes y después | Justifica el sistema con 11 PDV (§4.2, H3) |
| **End-to-end** | **% de grupos con conteo de caras exacto** (y error medio en caras) | S1 — un error de una cara puede cambiar el cumplimiento |
| **End-to-end** | **Accuracy de cumple / no cumple por grupo + matriz de confusión** | **S2 — la métrica que define si el producto sirve** |
| **End-to-end** | Accuracy de la detección de faltantes, sustituciones y desorden contra el planograma | S3 |
| **End-to-end** | Error del puntaje de exhibición frente al auditor humano | S6 |
| Estructura | Accuracy de la selección del planograma de referencia (variante de cubo inferida) | Si se elige el planograma equivocado, todo el cumplimiento se evalúa contra la referencia equivocada |

**Criterio de referencia:** el sistema es útil si dictamina **cumple / no cumple igual que el auditor humano** para cada grupo, en un porcentaje alto de mediciones. Contar 6 caras donde hay 7 no importa si el mínimo es 5; sí importa si el mínimo es 7.

> Recomendación: reportar el dictamen de cada grupo junto con su **margen sobre el mínimo** (caras observadas − mínimo). Los grupos con margen 0 o ±1 son la zona de riesgo y conviene que el auditor los revise.

> Con 11 PDV, "un porcentaje alto" se mide sobre pocas decenas de mediciones al mes: hay que reportar intervalos de confianza, no solo el porcentaje.

---

## 9. Riesgos

| # | Riesgo | Impacto | Mitigación |
|---|---|---|---|
| R1 | **Entrepaño asignado mal identificado** | **Crítico — invalida todo el análisis** | Validación humana en F0b; regla de rechazo si no hay riel claro |
| R2 | **Umbral de intruso mal calibrado** | Crítico — falsas alertas o incumplimientos ocultos | Set de negativos F2b + curva P/R + decisión de negocio §6.7 |
| R3 | Confusión Dolofen ↔ Dolex (Tipo B) | Alto — alerta perdida + caras de más | Set adversarial Tipo B en validación desde día 1 + OCR |
| R4 | Canal de ingesta comprime las fotos | Medio (antes crítico, luego alto) | **Mitigado:** las fotos se enviarán como archivo (§7.1). Verificar con las primeras fotos que lleguen: resolución > 1600 px y EXIF presente |
| R5 | Segunda fila contada como facing | Alto — infla el conteo **y** puede disparar falsas alertas | Geometría frente/fondo/grada (C6b) |
| R6 | ~~Documento de participación con taxonomía no distinguible visualmente~~ | Cerrado | El Plan Victoria fijó una granularidad distinguible (§4.1.1) |
| R7 | Sobreajuste a una cadena/layout | Alto | Split por tienda, holdout de cadena nunca vista |
| R8 | ~~Definición de unidad de participación cambia tras anotar~~ → **las reglas cambian entre ediciones SWAT** | Medio | Catálogo de reglas versionado por vigencia (C19) |
| R9 | Ausencia o mala instalación del riel en la foto | Medio-alto — sin riel no hay entrepaño ni escala | Validador de calidad rechaza en sitio; definir fallback §6.1 |
| R10 | Sticker de precio oculta la variante | Medio — falsa alerta | Aumento con oclusiones sintéticas |
| R11 | Cajas idénticas contiguas mal separadas por NMS | **Alto** (subió en v6: es la métrica central, §4.2 C1) — ±1 cara voltea el dictamen | Supresión aprendida tipo Soft-IoU + verificación por ancho |
| R12 | Catálogo Haleon rota (rediseño de empaque) | Bajo-medio | Arquitectura desacoplada lo mitiga; definir proceso de alta en galería |
| R13 | **Colapso de precisión de la alerta por tasa base baja** | Alto (antes crítico: al ser un apoyo, una alerta falsa cuesta un clic, no un pago) | Punto de operación conservador, verificación en 2 etapas, abstención por defecto, evidencia visual en la alerta (§2.7.5) |
| R14 | **Exhibidores escalonados mal interpretados** | Alto — sesga el conteo y rompe el re-ranking | Etiqueta de 3 valores en C6b; anular voto de columna sin acuerdo del embedding (§2.7.4) |
| R15 | Usar la marca del riel para validar el contenido del entrepaño | Alto — falsas alertas sobre Centrum y Scott, que son Haleon legítimo | Prohibido por diseño: el riel delimita, no dicta pertenencia (§2.7.1) |
| R16 | ~~Asignación por tramo horizontal y no por entrepaño completo~~ | Cerrado | El Plan Victoria asigna entrepaños completos |
| R17 | **Sesgo de automatización** del auditor | **Crítico** — silencioso y corrompe el reentrenamiento | Auditoría ciega periódica (C21) — §4.2, H1 |
| R18 | **Doble conteo por fotos solapadas** o entrepaños fuera de encuadre | **Alto** | Agregador de la medición del PDV (C20) — §4.2, A1-A3 |
| R19 | **Riel en el estante equivocado** | Alto — silencioso | Tipo de entrepaño por acuerdo riel + contenido — §4.2, B3 |
| R20 | **Producto Haleon fuera de la galería** marcado como intruso | Alto — ya ocurrió en una foto de ejemplo | Galería con el portafolio completo — §4.2, D1 |
| R21 | **Sistema desproporcionado para 11 PDV** | Medio | Medir tiempo actual de auditoría; MVP — §4.2, H3 |

> El análisis completo de fallas, con probabilidad y detectabilidad, está en **§4.2**.

---

## 10. Fases propuestas

> **Superada en v5.** La ruta vigente está en **§4.1.7**, con los ajustes de v6 en §4.2.4: medir antes el tiempo actual de auditoría y apuntar F1 a un MVP.

Estado de la antigua Fase 0:
- ✅ Documento de participación obtenido y transcrito (Plan Victoria, §2.8)
- 🟡 Identificación del entrepaño: parcial (§6.1)
- ✅ Taxonomía de SKU y grupos definida (§4.1.1)
- 🟡 Canal de ingesta: definido (archivo), falta verificar con fotos reales

---

## 11. Bitácora

### Cambios de alcance

| Fecha | Versión | Cambio |
|---|---|---|
| 2026-09-22 | v1 | Planteamiento inicial: SoS de Haleon vs competencia sobre la categoría completa |
| 2026-09-22 | **v2** | **Reencuadre:** la competencia es Haleon vs Haleon dentro de entrepaños asignados. La competencia externa solo genera alerta de intruso, no se clasifica ni se cuenta. Se elimina el requisito de presentación. Salida principal pasa a ser una categoría de cumplimiento contra un documento de participación objetivo |
| 2026-11-23 | **v10.11** | **Caso para presentar: F11** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.7). De las 33 fotos revisadas, nueve salen perfectas con la revisión de Claude Code; F11 es la que tiene más caras: 63 caras Haleon en 12 grupos, todos exactos, dictamen 43 de 43 y ninguna caja por revisar. Es de la prueba ciega (tanda 1), se tomó con un teléfono de gama de entrada y no tiene marca de agua. `ml/revision/presentacion.py` arma tres láminas de 16:9 con la identidad visual: la foto, lo que ve el modelo y el dictamen. Es el mejor caso, no el promedio (98,9 % de dictamen en el lote), y la verdad sigue sin validación humana |
| 2026-11-20 | **v10.10** | **Cuentas otra vez y web en Vercel** ([ACCESO_Y_SEGURIDAD.md](ACCESO_Y_SEGURIDAD.md) §9). `CON_CUENTAS = true` y despliegue en https://plan-victoria.vercel.app con la CLI desde `web/`, sin integración con GitHub. Con HTTPS, la captura guiada ya puede usar la cámara de teléfonos reales. Se creó una cuenta de ejemplo (supervisor) desde Vercel, tras borrar la única cuenta previa, que era la del administrador: el proyecto queda sin administrador. El registro abierto ya está en internet |
| 2026-11-19 | **v10.9** | **Versión 3 de la revisión con Claude Code y prueba ciega** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.6). Claude dice cuántos productos encierra cada recorte. En el código, un `UNK` sobre un rechazo no va al auditor, las medias cajas vecinas cuentan como uno y **Claude identifica y el detector ubica** (su caja se reemplaza por la del detector si son el mismo objeto). La medida ya no castiga dos veces una media caja. En la **tanda 1**, que nunca se usó para ajustar, el dictamen igual a la verdad pasa de 93,6 % a 98,2 % (99,3 % tras corregir errores de la verdad que Claude encontró: F06 #91–95 AdviTabs y #130–131 Centrum, rechazos lejanos aceptados sin mirar, y F17 #50 con dos Voltaren). En las 33 fotos: de 90,5 % a 98,9 %, con 29 cajas por revisar en lugar de 557. El lote queda con 923 cajas Haleon. Validación humana: 74 casillas |
| 2026-11-19 | **v10.8** | **Revisión con Claude Code en toda la tanda 2** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.6). 16 fotos, una llamada a `claude -p` por foto, 41 min y ~US$ 6,7 equivalentes. Frente a la cadena sola: grupos exactos de 56 % a 94 %, dictamen igual a la verdad de 87,5 % a 98,7 %, Haleon encontradas de 84 % a 97 % y cajas por revisar de 315 a 54. Ajustes: en fotos comprimidas la región se amplía hasta 3 veces con cuadrícula fina, y las cajas de los recortes se marcan para que no se repitan. Una caja nueva que se solapa con una ya revisada no se suma. El límite de 5 horas de la suscripción cortó la corrida tras 13 fotos. Comparación circular: se prepararon 48 casillas para la validación humana (34 cambios de Claude y 14 discrepancias con la verdad) |
| 2026-11-18 | **v10.7** | **Revisión con Claude Code en consola sobre la cadena, en fotos de campo** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.6, [MODELO.md](MODELO.md) §13.1). La ficha por foto (`ml/revision/ficha_lote.py`) mostró que en fotos de campo los errores de la cadena sin entrenar son sobre todo cajas que el detector no ve o une, no de identidad. Una llamada a `claude -p` por foto revisa las dudas con recortes y la región Haleon con cuadrícula: señala productos sin caja, cajas dobles y no Haleon; las reglas las aplica el código. F20: de 7 a 10 de 10 grupos exactos. F31 (la más difícil): de 2 a 11 de 12, con 43 de 43 dictámenes iguales. Encontró un error de la verdad (F31#147, Caltrate etiquetado `NH` sin mirar), corregido: el lote queda con 915 cajas Haleon. Dos fotos y comparación circular: falta la tanda completa y la validación humana (E8) |
| 2026-11-18 | **v10.6** | **Tanda 2 y galería ampliada** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.5). Claude etiquetó la tanda 2 (16 fotos, 1.858 cajas): el lote 01 queda con 3.960 cajas etiquetadas y 914 Haleon. Sumar a la galería lo revisado en la tanda 1 sube las cajas Haleon aceptadas de 78 % a 86 %, pero sin curar baja el grupo correcto de 84 % a 59 %: dos recortes malos atraían 217 de 258 falsos. **Con la galería curada** (se quitan las cajas que atraen no Haleon conocidos): 84,5 % de Haleon aceptadas con 84,5 % de grupo correcto, la misma precisión que solo el banco. La curación queda por defecto. La tanda 2 trae góndolas enteras con Advil de lado (DC-18), Corega parada en todas las fotos de Cuidado Oral y Advil Teens dentro del riel. Herramientas nuevas: `medir_tanda.py` y `--archivo` para las correcciones |
| 2026-11-17 | **v10.5** | **Nueva medición para el seguimiento del analista** ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md) §5.4). Fotos **por sección**, pocas, para rectificar el cumplimiento (usuario). La pantalla pide primero la droguería, el mes y la **ficha obligatoria** confirmada. Luego ofrece dos puertas a la misma medición: **tomar la foto en el punto** (la captura guiada dentro de la pantalla, sin descargas) o **cargarla**. Cada foto lleva sección obligatoria y su nombre estándar. La carga también mide nitidez y luz con los umbrales calibrados. Sin cuentas, la ficha y las fotos quedan en el navegador hasta la fase D1 |
| 2026-11-17 | **v10.4** | **Dos flujos de fotos** (usuario): el **equipo de campo** (Android) toma las fotos de **entrenamiento** y las envía por WhatsApp como documento. Un **analista** sube a la web **una foto por droguería al mes** para el **seguimiento** del Plan Victoria: la toma en el punto con la captura guiada o la carga. La foto de seguimiento no pasa por WhatsApp ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md) §5.2) |
| 2026-11-17 | **v10.3** | **Captura guiada en la app** ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md)). Fase 1, sin modelo: cámara en vivo con recuadro y guías de riel, línea de nivel e indicadores reales de nivel, de frente, quieto (sensores del teléfono), nitidez y luz (imagen). También revisa cada foto (resolución, nitidez, luz, nivel y ángulo al disparar) y le pone el nombre estándar. **Nitidez direccional** calibrada con las 34 originales de octubre (`ml/captura/calibrar_calidad.py`): con umbral 100 pasa el 97 % de las originales (solo cae la movida conocida) y ninguna versión desenfocada o movida. El laplaciano clásico no detecta las movidas. En Android la foto sale a resolución completa (`ImageCapture`); en iPhone, del video, y se ofrece la cámara del teléfono. Fase 2: rieles en vivo con el detector de E4. Prueba con cámara falsa: `npm run probar:captura` |
| 2026-11-12 | **v10.2** | **Primera tanda de etiquetas de la campaña** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11.3–§11.4). La cadena sin entrenar corrió sobre las 33 fotos con zona (3.913 cajas) y Claude revisó en el chat la tanda 1 (17 fotos, 2.102 cajas). La cadena aceptó el 88 % de las 456 cajas Haleon y acertó el producto en el 92 % de las aceptadas sin duda. La duda concentra los errores: el 38 % no era Haleon. Fallas principales: variantes con pocos ejemplos (Dolex Niños masticables, Sensodyne Sensibilidad & Encías, cubo AdviTabs), pilas unidas por el detector, fotos impresas de producto, Today tras el vidrio, cajas al revés y Advil Teens fuera de la galería (falsa alerta de intruso). Decisiones DC-16 a DC-18 en el catálogo. Herramienta nueva `ml/revision/lupa.py` |
| 2026-11-12 | **v10.1** | **Lote 01 de la campaña** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §11): 91 fotos nuevas del grupo de WhatsApp (5 capturadores, 64 visitas, teléfonos nuevos de 37,5 y 49,9 MP; 6 comprimidas; ninguna con GPS). La máquina propuso la zona por OCR y Claude la revisó en el chat: **33 fotos con zona Haleon** (21 OTC, 7 Cuidado Oral, 6 Today); el OCR acertó 33 de 37 y sus 4 falsas son avisos de AdviTabs. Herramientas en `ml/revision/` |
| 2026-11-12 | **v10** | **Decisiones para construir la versión 1** ([MODELO.md](MODELO.md) §15) tras releer el plan completo: Bronce tiene 2 entrepaños (D1 resuelto); pediátricos apilados solo en Diamante o multimarca y como criterio; **Corega parada no cuenta** (solo Sensodyne y Voltaren pueden ir paradas); el mínimo es por entrepaño; el exhibidor de piso no es el mueble multimarca. Siguen abiertos D4, D6, D7, el puntaje y el orden. Fichas de 12 droguerías desde la liquidación de agosto (7 Plata, 4 Diamante, 1 Oro). Técnica: zona confirmada por el auditor, YOLO solo como piloto interno y RF-DETR para producción, SigLIP2 con galería, base inclinada, un solo motor de reglas, `ml/cadena/` local en CPU. **Plan de trabajo con Claude en el chat** (§16): revisa propuestas de la máquina en hojas, cura la galería y analiza errores; no cuenta desde cero; validación humana del 10–20 % y evaluación separada y en parte a ciegas |
| 2026-10-27 | **v9.9** | **Opción: Claude como revisor de dudas con Claude Code en consola** (`claude -p` con la suscripción del usuario, sin API; [MODELO.md](MODELO.md) §13.1), guardada como alternativa, no como decisión. **Prueba de humo** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §10) en una foto: 23 recortes en duda, 53 s, ~US$ 0,40 equivalentes, JSON válido, pasan los 5 criterios funcionales. De forma informativa y circular, coincide con el banco en las 11 Haleon (corrige N2C y DG) y rechaza las 4 `NH` que la cadena había aceptado. Con eso los 12 grupos de la foto quedarían exactos, frente a 9 sin revisión. No distingue frente de fondo con el recorte. E8 real pide validación humana |
| 2026-10-26 | **v9.8** | **E7, caras válidas** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §9): estructura marcada a mano en 287 cajas (42 apiladas, 33 paradas, 6 del fondo), geometría de la cadena y la regla `evaluarCaja` del motor de la app llamada desde el banco (`web/scripts/evaluar-cajas.ts`). Las reglas cambian el 24 % de las celdas de la verdad. La cadena: 83,3 % de celdas exactas (contra 66,7 % contando cajas visibles), estructura 92,1 %, dictamen 92,5 % con revisión: **no pasa el criterio de 95 %**. El error dominante es la repisa inclinada en una foto en ángulo; con una base inclinada (exploratorio) sube a 88,5 % exactas, 95,1 % de dictamen y 97,5 % de estructura |
| 2026-10-26 | **v9.7** | **Ficha por foto** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §8.10, `ml/experimentos/ficha.py`): la cadena sin entrenar como la vería el auditor, con la zona confirmada, las cajas en colores y la tabla por grupo con la verdad y los mínimos; sirve también para la validación humana. **Duda por grupo** (exploratorio): medir el margen contra el mejor producto de otro grupo baja la carga de revisión de 20 % a 11 % con el mismo acierto (91,2 % exactas con revisión, dictamen 97,1 %) |
| 2026-10-26 | **v9.6** | **Revisión independiente de las pruebas** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §8). Las cifras de E1, E6a y E6b se reproducen exactas (0 decisiones distintas). El indicador del dictamen no está inflado: la línea base "nada cumple" acierta 40–45 %, y a ±1 del mínimo la cadena sigue en 91–95 %; con remuestreo por visita, E6b-1 da 96,7 % [94,0 %, 99,0 %]. El banco tiene 11 visitas, no 12. El 90 % de las etiquetas con propuesta del texto se aceptó tal cual, así que "solo texto 97,6 %" es optimista. **Intrusos:** 36 de los 56 eran de una foto con la zona mal cerrada y casi todos del fondo; se corrigió la zona y se definió **intruso = competencia dentro del tramo y al frente** (16 en el banco). La cadena los encuentra todos (recall 100 %); la precisión es 31 % con todas las cajas rechazadas y 76 % con una regla exploratoria de primera fila. Propuestas: validación humana antes, zona confirmada por el auditor antes de entrenar E4, y anotar la campaña con herramienta |
| 2026-10-26 | **v9.5** | **Hoja de ruta de mejoras del modelo** tras las pruebas ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §7), con evidencia, cómo hacerlo, qué necesita y cómo medirlo. Mejoras: zona del riel (Z1–Z5), caras válidas (C1–C6, prueba E7), detector (D1–D4), identidad (I1–I7), rechazo (R1–R4) y validez de la medición. Orden: campaña de fotos → E7 y exploratorios de zona en CPU → anotación → E4 y E3 en GPU → repetir pruebas → E5 contra el auditor → app. Además, se versionan las salidas de las pruebas (`ml/.salidas/`), las capturas (`web/.pruebas/`) y `supabase/.temp/` |
| 2026-10-22 | **v9.4** | **E6b, conteo dentro de la zona del riel** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §6). Con 27 zonas marcadas a mano (**E6b-1**) la cadena sin entrenar **cumple todos los criterios**: 86,2 % de celdas exactas (90,0 % con revisión), error medio de 0,19, dictamen de 96,7 % e intrusos con recall de 91 % y precisión de 85 %. Con la zona automática por OCR (**E6b-2**) encuentra 74 % de las zonas y produce 3 falsas: no pasa. Fallan Sensodyne, Today y los cabezotes. El **detector de rieles (E4)** pasa a ser la prioridad |
| 2026-10-22 | **v9.3** | **E6a, conteo por grupo con la cadena completa sin zona** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §5). Cadena: detector, SigLIP2 y umbrales calibrados en validación anidada. Resultado: 71,4 % de celdas foto×grupo exactas, error medio de 0,5 cajas e indicador del dictamen de 93,8 % automático y 96,0 % con revisión. No pasa el criterio con revisión: 79,6 % frente a 85 %, con carga de 26 %. Mayor error: 37 cajas de la competencia aceptadas, casi todas fuera de la zona del riel. Siguiente: E6b con la zona |
| 2026-10-22 | **v9.2** | **Primeras pruebas del planteamiento** ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md)). Banco de 16 fotos, 12 visitas y 1.551 cajas verificadas (341 Haleon). **E1 pasa:** SigLIP2 congelado con galería y 1-NN, partición por visita, sin entrenar, logra grupo 98,5 %, producto 95,2 %, 99,6 % con cobertura 80 %, AUROC 0,992 y 98,4 % con 5 fotos por producto. DINOv2 queda en 92,3 %. **E2 no pasa:** el texto empeora si pisa al embedding. Los 5 errores de grupo vienen de fotos movidas, cajas lejanas o parciales. **E3 preliminar:** el detector encuentra el 97,4 % de las cajas Haleon (techo) y el 3,3 % de sus cajas no son producto. SigLIP2 tarda ~216 ms por recorte en CPU |
| 2026-10-22 | **v9.1** | **Documento de investigación completo**: [INVESTIGACION_MODELO.md](INVESTIGACION_MODELO.md). Incluye contexto del problema, metodología de búsqueda, estado del arte por subproblema con cifras y grado de verificación, aplicación a nuestro caso, solución por piezas, experimentos E1–E5, licencias y 36 referencias. Se corrige §3.1: las cifras 99,2/98,9/99,4 de 7-Eleven son de detección de filas; la de productos es 94,6/93,0/95,7 |
| 2026-10-22 | **v9** | **Recapitulación y solución recomendada** ([MODELO.md](MODELO.md) §14) tras revisar el estado del arte 2025–2026. Un sistema desplegado en más de 7.000 tiendas 7-Eleven (Scientific Reports, 2025) valida la misma arquitectura: filas, detector de una clase, embeddings (98 % con 5 ejemplos por producto) y Needleman–Wunsch. Se recomiendan: galería con DINOv3 congelado y cabeza lineal (ICRA 2026); OCR que decide en los casi duplicados; detector de producción con licencia Apache (RF-DETR) o entrenado por nosotros; triaje por riesgo de confusión. Próximo experimento: **E1, identidad sin entrenar sobre recortes de las 36 fotos, en CPU** |
| 2026-10-21 | **v8.5** | **Todo al repositorio privado** (decisión del usuario): se versionan `datos/` (PDF del plan, registro de agosto, fotos, pesos), `mock de fotos/` y `web/.env.local`, para trabajar desde otra máquina. El repositorio no se hace público ni se comparte. Los documentos siguen sin nombres de droguerías ni personas |
| 2026-10-13 | **v8.4** | El usuario descarta pagar la API de Claude: la lista de productos se cierra **revisando las fotos en el chat**. [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md) pasa a la versión 2 con 10 decisiones provisionales (DC-4 a DC-13). Las principales: Rápida Acción y Avanzado se separan por el título y la banda azul, no por el tamaño; N2 es el jarabe de 90 mL y N2C las masticables; Sensodyne viene en español y en inglés; y como Dexex y Dolivium repiten los nombres de Today y de Advil, siempre se exige la marca |
| 2026-10-13 | **v8.3** | **Analista provisional con la API de Claude** (decisión del usuario): Claude Opus 5.5 analiza las fotos de ejemplo (vista completa + 4 mosaicos a resolución completa, salida estructurada) para cerrar por partes la lista de productos. No cuenta caras. Registro de decisiones de la lista en CATALOGO_PRODUCTOS §11; detalle en MODELO §13 |
| 2026-10-13 | **v8.2** | **Lista de productos propuesta** en [CATALOGO_PRODUCTOS.md](CATALOGO_PRODUCTOS.md): 33 productos (21 OTC con los códigos de la app, 6 de Cuidado Oral, 6 de Today), otro Haleon (Advil Teens, Caltrate), estructurales, los pares Haleon que cambian de grupo y los confusores de la competencia (por ejemplo, Dolivium usa "Max", "Fem" y "Forte"). Pendiente de revisar con el usuario |
| 2026-10-13 | **v8.1** | **Primera prueba en CPU** con modelos preentrenados, sin entrenar ([MODELO.md](MODELO.md) §12, código en `ml/prueba_cpu/`). El OCR lee **29 de 29 rieles** Haleon por su frase con el original y **16 de 29 a 765 px**; las lecturas de marca y variante bajan de **633 a 154** y las variantes (Niños, Gripa, Max, Children, Sensodyne) casi desaparecen a 765 px. Los avisos de mostrador repiten la frase del riel, así que hace falta el detector de rieles. El detector de SKU-110K sirve como preanotador, con mosaicos que se adapten al tamaño de los productos. Today se reconoce por apariencia. Unos 7 s por foto en CPU |
| 2026-10-13 | **v7.3** | Respuestas del usuario: el lote de octubre mezcla droguerías del programa con otras que sirven para entrenar la detección de productos; se separó en `programa/` (16) y `fuera-del-programa/` (20), con 3 dudosas. Las fotos llegan por un grupo de WhatsApp y el usuario las descarga: el protocolo pide **enviarlas como documento** (conservan resolución y EXIF), con la ubicación activa, y la validación pasa a hacerse en lote al cargar. Scott y Centrum fuera de riel no cuentan. Ver [MODELO.md](MODELO.md) §2.1 y §2.5 |
| 2026-10-13 | **v7.2** | **Fotos de captura propia** (36, octubre, Samsung A05, 9–12 MP), analizadas en [MODELO.md](MODELO.md) §2. Las fotos de agosto quedan como ejemplo del formato y no se entrena con ellas. Con el original hay ~18–25 px/cm y se lee la variante: el reconocimiento pasa a nivel SKU con apariencia y OCR. Los problemas son de escena: ~18 fotos sin zona Haleon con riel, ~15 tras vidrio, rieles que no coinciden con su contenido, rieles de la competencia, etiquetas de precio, personas, marca de agua. Se propone un **protocolo de captura** (una foto frontal por zona, archivo original, vitrina abierta, sin marca de agua), tipo de riel por OCR de su texto, desenfoque de rostros al ingerir y una campaña inicial de ~200 fotos en ≥ 20 droguerías. MODELO.md pasa a la versión 2 |
| 2026-10-13 | **v7.1** | **Plan de construcción y analítica del modelo** en [MODELO.md](MODELO.md): tres ramas por sección (OTC, Cuidado Oral, Today), paso 0 de orientación y sello, reconocimiento jerárquico con abstención, 5 fuentes de datos, inferencia en CPU, métricas por etapa y de punta a punta, analítica en 4 capas (liquidación prellenada, accionables, exhibición frente a ventas, confianza en la evidencia) y hoja de ruta M0–M4 |
| 2026-10-13 | **v7** | **Primer registro real** (liquidación de agosto de 2026, §2.9). Fotos: 3 por PDV, una por sección, todo el OTC en una; 0,44 MP típicos, sin EXIF, con sello de fecha y GPS, la mitad giradas 90°. Liquidación: KPI de ventas (Copidrogas y AXA contra la transferencia mínima) y KPI de entrepaños (OTC, Sensodyne, Today) → gana / no gana. En la realidad: varios artes por tipo de riel, la zona Haleon la marca el tramo del riel, Today va en ganchos o vitrina sin riel, hay rieles de competencia, el plan de Plata no coincide con lo instalado y los códigos de PDV no casan entre fuentes. Nuevo paso 0 del pipeline (orientación y sello); el alcance se amplía a Today y Cuidado Oral |
| 2026-10-06 | **v6.3** | **Base de datos creada** en Supabase (fase D0 de [ARQUITECTURA_DATOS.md](ARQUITECTURA_DATOS.md) §11): esquema completo con RLS, Storage, hook de token y las reglas del Plan Victoria SWAT 3 cargadas desde el dominio. 52 pruebas de comportamiento pasan |
| 2026-10-05 | **v6.2** | **Arquitectura de datos** ([ARQUITECTURA_DATOS.md](ARQUITECTURA_DATOS.md)): Supabase como plataforma, esquemas por dominio, evidencia inmutable, resultados versionados, propuesta y decisión humana separadas, trabajador de visión con GPU fuera de Supabase, región us-east-1 por la Ley 1581. Diseño sin implementar |
| 2026-10-05 | **v6.1** | Repositorio reorganizado (`docs/`, `web/`, `datos/`). **Primer desarrollo de la app web** con datos de demostración. Al implementar el motor de reglas se verificó que los 16 planogramas cumplen sus mínimos solo con los supuestos D4 y D6; D6 es una discrepancia nueva del documento. El análisis de fallas de v6 queda pendiente de validar |
| 2026-10-05 | **v6** | **Análisis de fallas desde cero** (§4.2): 12 supuestos que pueden ser falsos, ~45 fallas por etapa y las 10 más peligrosas. Cambios de diseño: la unidad de análisis es la medición del PDV y no la foto; tipo de entrepaño por acuerdo riel + contenido; verificación de conteo por ancho; el voto de vecinos es un prior con las mismas salvaguardas; separar "cumple el mínimo" de "difiere del planograma"; reglas de criterio siempre al auditor; reglas y fichas versionadas; galería con el portafolio completo; auditoría ciega; MVP primero. **Consolidación del documento:** resumen vigente (§0.1) y corrección de ~20 afirmaciones de versiones anteriores que ya no eran ciertas |
| 2026-10-02 | **v5.1** | El sistema será un **apoyo para clasificar**, no un dictamen automático. Las fotos llegarán como archivo (sin recompresión). Se compartirán los 2 últimos registros de auditoría como primera verdad de campo. Se define la carpeta `datos/` fuera de Git |
| 2026-10-02 | **v5** | Estrategia de modelado con el Plan Victoria (§4.1): la salida del modelo es la **estructura** del entrepaño y el cumplimiento se deriva por reglas; la granularidad visual la fijan las reglas (~24 clases); el planograma se usa como información previa **solo para desempatar**, con salvaguardas contra el sesgo de confirmación; rieles por emparejamiento de plantillas; estrategia de datos más allá de los 11 PDV; modo sombra antes de afectar pagos |
| 2026-10-02 | **v4.2** | Se transcriben los planogramas de **Costa** (Diamante, Oro), las **variantes con cubo** (AdviTabs y Gripa Max: cambian el orden de los entrepaños de Advil y antigripales) y el **mueble multimarca**. Se define el catálogo de ~31 planogramas de referencia indexados por categoría × región × variante de cubo × tipo de mueble. Se alinean §1, §4, §5 y §8 con el Plan Victoria: salen el mix porcentual y la asignación de categoría; entran conteo de caras, mínimos, planograma y puntaje de exhibición. Nuevos componentes C18 (ficha de PDV) y C19 (catálogo de planogramas) |
| 2026-10-02 | **v4.1** | Se transcriben los planogramas de Diamante, Oro, Plata y Bronce (Total País): secuencia izquierda→derecha, apilados y parados por entrepaño (§2.8.7). El orden **sí** importa; Needleman-Wunsch vuelve a ser central; grupos anidados son disjuntos; el reconocimiento debe llegar a SKU para verificar el orden |
| 2026-10-02 | **v4** | Se recibe el documento del **Plan Victoria** (§2.8). La medición es por **número de caras por grupo** contra mínimos por categoría (Diamante/Oro/Plata/Bronce) y región (Costa / resto del país), no por porcentajes. La categoría es de inscripción, no la asigna el sistema; el sistema alimenta el indicador de exhibición (50 de 100 pts). Reglas de apilado por SKU, cubos y orientación. 11 PDV en el programa hoy |
| 2026-09-23 | **v3** | Se confirma el formato canónico de foto y se analiza bajo el alcance v2 (§2.7). Tres hallazgos nuevos: el riel delimita pero no dicta pertenencia; los exhibidores escalonados rompen supuestos de fila y de columna; la alerta de intruso sufre colapso de precisión por tasa base baja. Se reevalúa a la baja la criticidad de la resolución y se reencuadra R4 |

### Decisiones tomadas

| Fecha | Decisión | Sustento |
|---|---|---|
| 2026-09-22 | Arquitectura **desacoplada**: detector 1-clase + reconocimiento por embeddings | §3.3 — rechazo open-set nativo, presentaciones colapsadas, alta de SKU sin reentrenar |
| 2026-09-22 | **Descartado** zero-shot por texto como motor principal | §3.2 — 40-62% vs 87-92% |
| 2026-09-22 | **Descartado** detector multiclase end-to-end | §3.3 |
| 2026-09-22 | **Descartada** galería de competencia | §1.3 — la competencia solo se rechaza |
| 2026-09-22 | **Descartado** reconocimiento de presentación | §1.3 — fuera de alcance explícito |
| 2026-09-22 | Rieles como marcador del **entrepaño asignado**, y como fiducial de rectificación y escala | §2.4 — hipótesis a validar en §6.1 |
| 2026-09-22 | Rectificación **por entrepaño**, no global | §4 — la góndola no es plano perfecto |
| 2026-09-22 | El **umbral de rechazo se calibra con un set de negativos**, se reporta como curva P/R | §3.4 — el softmax es mal detector de desconocidos |
| 2026-09-22 | Sintéticos: refuerzo opcional, probablemente innecesario con ~25-30 SKUs | §3.6 |
| 2026-09-22 | Needleman-Wunsch **degradado a opcional** *(revertida el 2026-10-02)* | §3.5 — importan proporciones, no orden |
| 2026-10-05 | La unidad de análisis es la **medición mensual del PDV** (varias fotos agregadas y deduplicadas), no la foto. La salida distingue "no visible" de "ausente" | §4.2 — A1, A2, A3 |
| 2026-10-05 | El tipo de entrepaño se decide por **acuerdo entre riel y contenido** | §4.2 — B1, B2, B3 |
| 2026-10-05 | **Verificación de conteo por ancho de bloque**, independiente del detector | §4.2 — C1, C3 |
| 2026-10-05 | El **voto de vecinos** del re-ranking es un prior y lleva las mismas salvaguardas que el planograma | §4.2 — E4 |
| 2026-10-05 | La salida separa **"cumple el mínimo"** de **"difiere del planograma"** | §4.2 — E5 |
| 2026-10-05 | Las **reglas de criterio** (pediátricos, Voltaren, parados) no se automatizan: van al auditor | §4.2 — F1 |
| 2026-10-05 | Reglas, planogramas y fichas **versionados por vigencia** | §4.2 — F3, E1 |
| 2026-10-05 | La galería cubre el **portafolio Haleon completo**; lo que no está en el plan es "otro Haleon", no intruso | §4.2 — D1 (Advil Teens en la foto 3) |
| 2026-10-05 | **Auditoría ciega periódica** sobre una muestra de PDV | §4.2 — H1 |
| 2026-10-05 | **MVP antes del pipeline completo**, y medir el tiempo actual de auditoría como línea base | §4.2 — H3 |
| 2026-10-05 | **Supabase** como plataforma de datos; el cómputo de visión corre en un **trabajador con GPU externo** que consume una cola pgmq | ARQUITECTURA_DATOS §2 — las Edge Functions tienen 2 s de CPU y 256 MB |
| 2026-10-05 | **Región us-east-1**, no São Paulo, pendiente de validación legal | ARQUITECTURA_DATOS §6.2 — Brasil no está en la lista de países adecuados de la SIC (Circular 005 de 2017) |
| 2026-10-05 | El motor de reglas TypeScript se vuelve un **paquete compartido**: una sola implementación para la evaluación oficial y la app | ARQUITECTURA_DATOS §2.2 |
| 2026-10-13 | **Paso 0: normalizar la orientación y leer el sello** *(superada el 2026-10-13: con el original, la fecha y el GPS salen del EXIF; el paso 0 es la ingesta)* (OCR de código, fecha y GPS; enmascarar la franja y marcar lo de abajo como no visible) | §2.9.3, §2.9.6 |
| 2026-10-13 | La **zona asignada es el tramo del riel**, no el entrepaño entero | §2.9.4 |
| 2026-10-13 | **Reconocimiento jerárquico por resolución** *(superada el 2026-10-13: con el original se lee la variante; reconocimiento a nivel SKU con OCR)*: marca y grupo confiables; SKU con duda bajo ~8 px/cm | §2.9.3, §2.9.6 |
| 2026-10-13 | **Today y Cuidado Oral entran al alcance** del modelo (secciones propias en la liquidación) | §2.9.6 |
| 2026-10-13 | Hash perceptual de duplicados: **avisa, no rechaza** | §2.9.3 |
| 2026-10-13 | **Cuidado Oral se evalúa con los planogramas por ancho del plan** *(corregida el 2026-10-13: se evalúa por caras; las opciones son órdenes distintos)*: mínimos implícitos de Sensodyne y Corega por categoría; Sensodyne puede ir parado y, en Cuidado Oral, los tubos acostados se apilan | Documento del plan, láminas de estrategia (§2.8.10) |
| 2026-10-13 | **Today no tiene mínimo de caras:** siempre debe estar completo; si no, solo genera alerta. No entra en el cumple / no cumple por grupo | Usuario, según el documento del plan (§2.9.6) |
| 2026-10-13 | **Archivo original por WhatsApp como documento**; las fotos de agosto y el lote de octubre no se usan para entrenar | MODELO §2 — con el original hay ~18–25 px/cm |
| 2026-10-13 | **Reconocimiento a nivel SKU** con apariencia y OCR; el tipo de riel se lee por su texto; el contenido se clasifica sin suponer que coincide con el riel | MODELO §2.3, §2.4 |
| 2026-10-13 | **Cuidado Oral por caras**; las opciones por ancho son órdenes distintos | Usuario |
| 2026-10-13 | **Today completa** = todas las caras con todas las variedades (7 caras de 6 referencias) | Usuario |
| 2026-11-12 | **Corega parada no es cara válida** (el plan solo permite paradas a Sensodyne y Voltaren); se marca para el auditor | Documento del plan; MODELO §15.1 |
| 2026-11-12 | **Bronce = 2 entrepaños** (D1 resuelto: indicadores y planograma) | Documento del plan, p. 3 |
| 2026-11-12 | **Claude en el chat** revisa, cura y analiza las imágenes del entrenamiento; cada etiqueta registra su fuente; validación humana del 10–20 % y evaluación aparte | Usuario — MODELO §16 |
| 2026-10-26 | **Intruso = caja de la competencia dentro del tramo del riel y al frente.** Lo del fondo (detrás de la primera fila) no es una cara y no alerta | PRUEBAS_MODELO §8.5 — 29 de las 45 `NH` en zona eran del fondo |
| 2026-10-22 | **SigLIP2 base (Apache-2.0) como base de identidad**, congelado, con galería de ≥ 5 recortes por apariencia; el texto no pisa al embedding | PRUEBAS_MODELO §2.6 — E1 y E2 |
| 2026-10-13 | **API de Claude como analista provisional** para cerrar la lista de productos *(reemplazada el mismo día: por costo, el análisis se hace en el chat; el script queda inactivo)* | Usuario — MODELO §13, CATALOGO_PRODUCTOS §10–§11 |
| 2026-10-13 | **Inferencia en CPU** en este equipo; **entrenamiento en otro equipo con GPU** con el mismo repositorio | Usuario — MODELO §6; reemplaza al "trabajador con GPU" de ARQUITECTURA_DATOS |
| 2026-10-05 | "Modo sombra antes de afectar pagos" pasa a **validación en paralelo**: el sistema es un apoyo y no dictamina pagos. Corrige la decisión del 2026-10-02 | §4.1.6 |
| 2026-10-02 | El modelo predice la **estructura** del entrepaño (columnas, pilas, clases, huecos); el cumplimiento lo calcula un motor de reglas determinista | §4.1.1 |
| 2026-10-02 | Granularidad visual fijada por las reglas: ~24 clases + 3 estructurales. **No** se distinguen variantes de Centrum, Scott, AdviTabs, Sensodyne ni Today | §4.1.1 |
| 2026-10-02 | El planograma se usa como información previa **solo para desempatar** entre candidatos visualmente cercanos; nunca cambia el grupo de una detección segura; toda discrepancia va a revisión | §4.1.3 — riesgo de sesgo de confirmación con pagos de por medio |
| 2026-10-02 | **Descartado** el VLM como contador; permitido como asistente que explica | §4.1.2 — HoloCount: 20-49 % de conteo exacto en escenas densas |
| 2026-10-02 | Rieles por **emparejamiento con plantilla** (SuperPoint + LightGlue) contra una galería de artes actualizable por campaña; riel → planograma por tipo de entrepaño | §4.1.4 — los artes de los rieles rotan entre campañas |
| 2026-10-02 | Estructura vertical (apilado, parado, fondo) **por geometría** sobre el entrepaño rectificado antes de entrenar nada | §4.1.4 |
| 2026-10-02 | **Modo sombra** obligatorio antes de que el sistema afecte pagos *(corregida el 2026-10-05: validación en paralelo)* | §4.1.6 |
| 2026-10-02 | Needleman-Wunsch **restablecido como central**, por entrepaño, contra la secuencia del planograma del Plan Victoria. Revierte la decisión del 2026-09-22 | §2.8.7 — el planograma prescribe orden y posición |
| 2026-10-02 | El riel **sí** identifica qué planograma aplica al entrepaño; sigue sin usarse para declarar intruso a un producto Haleon. Matiza la decisión del 2026-09-23 | §2.8.4 |
| 2026-09-23 | **Prohibido** usar la marca del riel para validar qué SKUs hay encima | §2.7.1 — E1 tiene Centrum y Scott sobre un riel de Dolex Gripa |
| 2026-09-23 | **Anulado** el voto de columna en el re-ranking salvo acuerdo del embedding | §2.7.4 — el bloque Centrum tiene Women sobre Men |
| 2026-09-23 | C6b pasa de binario a **3 valores**: frontal / elevado en grada / back-stock | §2.7.4 — la grada produce facings legítimos elevados |
| 2026-09-23 | La alerta S4 opera en punto **conservador** con verificación en 2 etapas y abstención por defecto | §2.7.5 — a tasa base realista, 2 % de FP por facing da 11 % de precisión |
| 2026-09-23 | R4 (ingesta) reencuadrado: de "existencial" a **"margen de seguridad para la alerta"** | §2.7.6 — la resolución actual es marginalmente suficiente para nivel de variante en toma frontal |
| 2026-11-17 | **Captura guiada en el navegador**, fase 1 sin modelo: los chequeos que no necesitan el modelo se hacen en el teléfono, en vivo y al tomar cada foto | CAPTURA_GUIADA §1–§5 |
| 2026-11-17 | **Nitidez direccional** (la menor varianza de la segunda derivada horizontal o vertical) en lugar del laplaciano, que no detecta las fotos movidas | CAPTURA_GUIADA §4.1 — calibración con 34 originales |
| 2026-11-17 | Los chequeos de la captura **avisan, no bloquean**: la foto con fallas se puede usar, marcada | CAPTURA_GUIADA §5.1 |
| 2026-11-17 | **Entrenamiento por WhatsApp; seguimiento mensual en la web:** un analista sube una foto por droguería al mes, tomada en el punto o cargada, directo a la medición | Usuario — CAPTURA_GUIADA §5.2 |
| 2026-11-17 | El equipo de campo usa **Android**: la captura guiada toma la foto a resolución completa | Usuario — CAPTURA_GUIADA §3 |
| 2026-11-17 | La foto sale de la captura con el **nombre estándar** y se sigue enviando por WhatsApp **como documento**; no se ofrece "Compartir", que la comprime | CAPTURA_GUIADA §5.2 |

### Preguntas abiertas

**Nuevas (v10.3) — captura guiada ([CAPTURA_GUIADA.md](CAPTURA_GUIADA.md) §7)**
- [x] ~~¿Qué teléfonos usa el equipo de campo?~~ → Android (usuario, 2026-11-17)
- [x] ~~¿Se sigue enviando por WhatsApp o se sube desde la app?~~ → WhatsApp para entrenar; la web para el seguimiento mensual del analista (usuario, 2026-11-17)
- [x] ~~"Una foto por droguería" en el seguimiento: ¿solo OTC o una por sección?~~ → **por sección**, pocas, para que el analista rectifique el cumplimiento (usuario, 2026-11-17)
- [ ] Calibrar en el teléfono de campo los umbrales en vivo de nitidez, nivel, de frente y quieto
- [ ] ¿Se guardan las medidas de cada foto para la analítica de calidad de captura?

**Nuevas (v7) — salen del registro de agosto (§2.9)**
- [x] ~~¿Se pueden obtener las fotos originales de la plataforma?~~ → ya no hace falta: el equipo de campo envía el original como documento por WhatsApp (2026-10-13)
- [x] ~~Mínimos de Today~~ → **no tiene**: siempre debe estar completo; si no, solo alerta (usuario, 2026-10-13)
- [x] ~~¿Qué significa que Today esté "completo"?~~ → todas las caras con todas las variedades: 7 caras de 6 referencias (usuario, 2026-10-13)
- [x] ~~Mínimos de Cuidado Oral~~ → planogramas por ancho del entrepaño, con Sensodyne y Corega por opción (§2.8.10)
- [x] ~~¿Cuidado Oral contra la opción por ancho o contra un mínimo?~~ → **por caras**; las opciones son órdenes distintos (usuario, 2026-10-13). Falta saber si Diamante con 110 cm exige 16 Sensodyne
- [ ] **D7:** en Bronce, ¿son 5 Sensodyne (opción de 26 cm) o 4 (opción de 40 cm)?
- [ ] ¿Cómo se convierte la "novedad" de cada sección en el KPI de entrepaños?
- [ ] ¿El **objetivo de ventas** es la transferencia mínima de la categoría? ¿Cómo se combinan los dos KPI en "gana / no gana"?
- [ ] La **versión llenada** de la liquidación de agosto (o de septiembre), con novedades y resultado.
- [ ] ¿Quién toma las fotos: el transferencista de Haleon o un auditor independiente?
- [ ] ¿Por qué 12 droguerías en agosto si el programa tenía 11?
- [ ] ¿ChapStick (vendida por Haleon en 2024) cuenta como Haleon en la exhibición?
- [ ] ¿Qué hacer cuando el riel instalado no es el del plan (p. ej., antigripales sobre riel de Centrum en Plata)?

**Nuevas (v6.1) — salen de implementar el motor de reglas**
- [ ] **D6** — ¿AdviTabs apilado sin cubo cuenta? Los planogramas sin cubo lo muestran, el texto no lo permite
- [ ] Confirmar **D4** — los planogramas con cubo solo cumplen si el exhibidor de Espalda y Cuello cuenta como cara
- [ ] ¿Una cara de un grupo **fuera de su entrepaño** (p. ej. Centrum en el entrepaño de Dolex) suma al mínimo del grupo? Hoy el motor no la suma y la marca

**Nuevas (v6) — salen del análisis de fallas (§4.2)** *(pendientes: se validan con los registros de auditoría)*
- [ ] ¿Cuántas fotos se toman por PDV? ¿Se solapan? ¿Cubren una góndola o varios muebles? *(A1, A3)*
- [ ] ¿Dónde y cómo se exhiben **Cuidado Oral y Today**? ¿Today va en tira colgante? ¿Tienen riel? *(B4)*
- [ ] ¿Una caja **de lado, rotada o de espaldas** cuenta como cara? *(SU11, C5)*
- [ ] Con **6 o 7 entrepaños**, ¿el entrepaño duplicado cumple el mínimo por sí solo o se suma al original? *(B5)*
- [ ] ¿Cómo aplica hoy el auditor las **reglas de criterio**: pediátricos apilados "si no caben", Voltaren "sin quitar espacio", parados "sin afectar visibilidad"? *(SU6, F1)*
- [ ] ¿Qué **edición de reglas** (SWAT 1, 2, 3…) aplicaba en cada registro de auditoría? *(SU7, G1)*
- [ ] ¿La categoría, el mueble o el cubo de un PDV **pueden cambiar** entre meses? *(SU4, E1)*
- [ ] ¿Cuál es el **portafolio Haleon OTC completo** que puede aparecer en una droguería (Advil Teens, Caltrate, etc.)? *(SU8, D1)*
- [ ] **¿Cuánto tarda hoy una auditoría manual** por PDV? *(H3)*
- [ ] ¿Es viable una **auditoría ciega** mensual sobre una muestra de PDV? *(H1)*

**Resueltas por el Plan Victoria (§2.8)**
- [x] §6.0 — "marca" = Haleon, medido por grupos de familia
- [x] §6.2 — unidad = número de caras
- [x] §6.4 — lista de SKUs y grupos
- [x] §6.6 — el planograma **sí** prescribe orden y posición (§2.8.7). *(Corregido en v6: antes decía lo contrario)*
- [x] §6.9 — no aplica (mínimos, no porcentajes)
- [x] §6.10 — reglas de apilado explícitas por SKU

**Nuevas (v5) — insumos para el modelo**
- [x] ¿Existe histórico de auditorías? → **Sí**: se compartirán los 2 últimos registros de auditoría del plan
- [x] ¿Cómo llegarán las fotos? → El equipo las envía **como archivo** a un grupo y se suben al proyecto
- [ ] ¿El equipo de campo de Eficacia puede tomar fotos en droguerías **fuera** del programa?
- [ ] ¿Los registros de auditoría traen fotos asociadas, o solo los conteos?
- [ ] ¿Se pueden comprar unidades de cada SKU para la jornada de galería y la góndola de laboratorio?
- [ ] ¿Haleon puede entregar packshots oficiales y los **artes de los rieles** en alta resolución?
- [ ] ¿Cada cuánto rotan los artes de los rieles?
- [x] ¿Afecta pagos directamente o es apoyo? → **Apoyo para clasificar**: el auditor decide (§4.1.6)
- [ ] Confirmar con Haleon que Avanzado x10 y Rápida Acción son clases distintas (§6.12)

**Nuevas (v4)**
- [ ] §6.12 — ¿Distinguir Dolex Avanzado x10 para validar su apilado?
- [ ] §6.13 — ¿Indicador de exhibición binario o proporcional?
- [x] §6.14 — grupos anidados: son disjuntos (§2.8.7)
- [ ] §6.15 — ¿El orden dentro del entrepaño puntúa o solo se reporta?
- [x] Transcribir planogramas de Costa, variantes con cubo y mueble multimarca (§2.8.7)
- [x] Validar visualmente la tabla de caras de Costa
- [ ] D1 — Bronce: ¿2 o 3 entrepaños? (se asume 2)
- [ ] D2 — Oro Costa: ¿Voltaren pertenece al entrepaño de Dolex (tabla) o al de Advil (planograma)?
- [ ] D4 — ¿El exhibidor grande de Advil Espalda y Cuello de las variantes con cubo cuenta como cara?
- [ ] Transcribir en detalle las secuencias del mueble multimarca desde el archivo fuente (se leyeron a baja resolución)
- [ ] ¿Cómo se sabe la región (Costa / resto) y la categoría de cada PDV? → maestro de los 11 PDV

**Bloqueantes previas**
- [ ] §6.1 — Identificación del entrepaño: 🟡 parcial (acuerdo riel + contenido; faltan Cuidado Oral, Today y rieles ausentes)
- [x] §6.2 — Unidad: número de caras
- [x] §6.3 — Categoría: de inscripción. Lo abierto pasó a §6.13 y §6.15
- [x] §6.4 — Lista de SKUs y grupos
- [x] Documento de participación: Plan Victoria, transcrito en §2.8
- [x] §6.9 — No aplica
- [x] §6.10 — Reglas de apilado por SKU

**Importantes**
- [ ] §6.5 — Regla de solape parcial en el borde del entrepaño
- [ ] §6.7 — ¿Qué error duele más: falsa alerta o alerta perdida? *(menos crítico al ser un apoyo)*
- [ ] §6.8 — Fotos por PDV e inferencia en el teléfono o en servidor
- [ ] §6.11 — Tasa base real de intrusos *(se estimará con los registros)*

**Operativas**
- [ ] ¿Quién anota y con qué herramienta?
- [x] ~~¿Largo físico del riel?~~ → menos relevante: se cuentan caras, no cm. Solo sirve para medir huecos y el ancho de Cuidado Oral
- [x] ~~¿Cuántas cadenas y formatos?~~ → droguerías independientes; formatos: góndola o mueble multimarca
- [x] ~~¿Cuántos entrepaños por góndola?~~ → lo fija la categoría (§2.8.2)
- [x] ~~¿Histórico de auditorías?~~ → llegan los 2 últimos registros

### Ideas parqueadas

- VLM como capa conversacional sobre eventos ya estructurados ("muéstrame tiendas que cayeron de categoría este mes"). El patrón que funciona: detectores estructurados producen eventos → el VLM busca, resume y explica. No como clasificador.
- Detección open-vocabulary / por ejemplar (OWLv2, DINO-X, T-Rex2) para bootstrap de anotación. No como motor de producción.
- Stitching multi-imagen (depende de §6.8).
- Cumplimiento de material POP: ¿está instalado el riel correcto en el entrepaño correcto? Sale casi gratis de C3 y es una salida de negocio adicional.
- Seguimiento temporal: comparar el conteo por grupo de la misma tienda entre meses para detectar deterioro de la ejecución.
