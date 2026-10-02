# Planteamiento — Sistema de Computer Vision para Góndolas de Farmacia

**Proyecto:** Haleon CV / Participación y Cumplimiento en Entrepaño
**Estado:** Definición — pre-desarrollo. No se ha entrenado ni escrito código.
**Última actualización:** 2026-10-02 (v4.2 — reglas y planogramas del Plan Victoria, ver §2.8 y §11)
**Documento vivo:** se pule iterativamente antes de comprometer arquitectura.

---

## 0. Cómo leer este documento

| Sección | Para qué sirve |
|---|---|
| §1 Objetivo | Qué problema resuelve y qué entrega |
| §2 Evidencia | Qué aprendimos de las fotos reales de muestra |
| §3 Estado del arte | Qué dice la literatura y qué decisiones cierra |
| §4 Arquitectura | El pipeline propuesto, etapa por etapa |
| §5 **Inventario de componentes** | **Qué usamos tal cual, qué reentrenamos, qué construimos** |
| §6 Decisiones bloqueantes | Lo que el negocio debe definir antes de anotar |
| §7 Datos y anotación | Cómo conseguimos el dataset |
| §8 Métricas | Cómo sabemos si funciona |
| §9 Riesgos | Qué puede matar el proyecto |
| §10 Fases | Orden de ejecución propuesto |
| §11 Bitácora | Registro de decisiones, cambios de alcance y preguntas abiertas |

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

### 2.6 Casos adversariales — ahora divididos en dos tipos

**Tipo A — Confusión entre SKUs Haleon** (afecta el mix S1/S2)
- Dolex Rápida Acción ↔ Dolex Avanzado ↔ Dolex ActivGel (los tres verdes)
- Advil Gripa ↔ Advil Gripa Max ↔ Dolex Multi Síntomas (los tres azules)
- Centrum Men ↔ Women ↔ Silver +50 ↔ Silver Men ↔ Silver Women ↔ Advance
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

- **Volumen de datos muy bajo.** 11 PDV × medición mensual × pocas fotos ≈ decenas de fotos al mes. No alcanza para entrenar un detector ni un backbone desde datos propios en el corto plazo.
- **Refuerza la arquitectura elegida:** detector pre-entrenado (SKU-110K) + galería de embeddings con pocos ejemplos por SKU. La galería puede arrancar con **packshots** y crops de los planogramas del propio documento.
- **Validación por tienda con 11 tiendas es estadísticamente frágil.** Hay que complementar con validación por foto y por grupo, y con revisión humana.
- **Human-in-the-loop desde el día 1:** con este volumen, revisar cada resultado es viable y produce las etiquetas que el modelo necesita. El sistema arranca como *asistente del auditor*, no como auditor automático.
- **El caso de negocio es la escala:** con 11 PDV un auditor humano alcanza; el valor del sistema aparece cuando el programa crezca.

### 2.8.9 Fuera del alcance de la CV

- **Inventario mínimo** por SKU (columna *Inv. Min*): no es observable desde una foto frontal (profundidad del anaquel). Se mide por otro canal.
- **Transferencia mínima**: dato comercial.

---

## 3. Estado del arte — hallazgos que cierran decisiones

### 3.1 Detección densa en anaqueles

**SKU-110K** (CVPR'19) es el benchmark de referencia: 11.743 imágenes de góndola, 1.7 M cajas, ~147 productos por imagen. Es **de una sola clase a propósito** — la comunidad ya resolvió que detectar y reconocer son problemas separados.

- Aporte conceptual clave: **Soft-IoU + EM-Merger** para separar instancias idénticas contiguas donde el NMS estándar falla. Directamente aplicable a O5.
- Detectores vigentes 2025-2026: **RF-DETR** (primer real-time >60 mAP en COCO, líder en RF100-VL que mide transferencia de dominio, Apache 2.0), **YOLO26** (NMS-free end-to-end), D-FINE / DEIM / RT-DETRv3 (~48-49 AP en tamaño S).
- Referencia de producción: sistema de planograma en +7.000 tiendas 7-Eleven Taiwán reporta P=99.2 / R=98.9 / mAP@50=99.4 con YOLOv8 fine-tuneado.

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

**Nota sobre Needleman-Wunsch:** con el nuevo alcance su utilidad baja. El objetivo no es que los SKUs estén en un orden exacto, sino que las **proporciones** se cumplan. El alineamiento de secuencias pasa a ser opcional, útil solo si el documento de participación también especifica orden o contigüidad.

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

---

## 4. Arquitectura propuesta

```
Foto de góndola
        │
 [0] DETECCIÓN DE ESTRUCTURA
     Detector 4 clases: riel_promocional | cenefa_sección | montante_vertical | cubo_exhibidor
        │
 [1] IDENTIFICACIÓN DEL ENTREPAÑO ASIGNADO        ←── etapa de la que todo depende
     · Clasificar cada riel detectado (¿cuál de los 5 rieles del Plan Victoria es?)
     · Un riel Haleon ⇒ el entrepaño inmediatamente superior es asignado
     · El tipo de riel + la ficha del PDV + el cubo detectado ⇒ planograma de referencia
       que aplica a ese entrepaño (§2.8.7, catálogo de ~31 planogramas)
     · Definir el polígono del entrepaño: riel (abajo) × montantes (lados) × siguiente nivel (arriba)
     · TODO lo que quede fuera se descarta sin procesar
     · Rectificar cada entrepaño por separado (homografía desde las 4 esquinas del riel)
     · Escala px/cm desde el largo físico conocido del riel
        │
 [2] DETECCIÓN DE FACINGS — 1 clase, solo dentro del polígono del entrepaño
     · Supresión aprendida tipo Soft-IoU (bloques de cajas idénticas contiguas)
     · Cabeza auxiliar: frontal | fondo          → evita inflar el mix y falsas alertas
     · Cabeza auxiliar: índice de apilamiento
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
 [4] RE-RANKING GEOMÉTRICO
     · Voto de vecinos en la fila (los productos van en bloques)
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
- **El umbral de [3] es un parámetro de negocio.** Demasiado estricto → falsas alertas sobre producto Haleon legítimo mal iluminado u ocluido por un sticker. Demasiado laxo → Dolofen contado como Dolex, que es doble error (alerta perdida + mix inflado). Se calibra con curva, no con un número.
- **Degradación elegante.** Si la confianza no alcanza para "Dolex ActivGel", reportar "Dolex" con confianza declarada, o abstenerse. Nunca forzar.
- **No confiar en el tamaño de la caja como señal.** Al colapsar presentaciones, las dimensiones del empaque pasan de ser señal a ser ruido. El modelo debe apoyarse en diseño gráfico y texto, no en proporciones.

---

## 5. Inventario de componentes — qué usamos, qué reentrenamos, qué construimos

| # | Componente | Base / punto de partida | Estrategia | Datos necesarios | Esfuerzo |
|---|---|---|---|---|---|
| C1 | **Validador de calidad de imagen** | — | **Construir** (reglas: resolución, blur, ángulo, riel visible) | Ninguno | Bajo |
| C2 | **Detector de estructura** (rieles, cenefas, montantes, cubos) | Detector ligero pre-entrenado en COCO | **Reentrenar** (fine-tune, 4 clases) | ~200-300 imgs anotadas | Bajo |
| C3 | **Clasificador de riel** (¿cuál de los N Haleon?) | Embeddings del backbone C6 | **Usar tal cual** + galería de plantillas | 5-10 crops por riel | Muy bajo |
| C4 | **Delimitador de entrepaño asignado** | — | **Construir** (geometría: riel × montantes × nivel superior) | Reglas + validación manual | **Medio — crítico** |
| C5 | **Rectificación por entrepaño** | OpenCV, homografía de 4 puntos | **Usar tal cual** (geometría clásica) | Ninguno | Bajo |
| C5b | *Plan B rectificación* | ShelfRectNet | **Reentrenar** si C5 falla | ~1-2k imgs con esquinas | Medio |
| C6 | **Detector de facings** | Pesos pre-entrenados en **SKU-110K** | **Reentrenar** (fine-tune, 1 clase) | ~300-500 imgs anotadas | Medio |
| C6b | Cabeza de profundidad: **facing frontal / facing elevado en grada / back-stock** | Cabeza auxiliar sobre C6 | **Construir + entrenar** | Etiqueta de 3 valores en C6 | **Medio** — subió de Bajo tras §2.7.4 |
| C7 | **Backbone de embeddings** | **DINOv3** o SigLIP2 | **Reentrenar** (fine-tune con ArcFace/Proxy-Anchor) | Galería de crops de ~25-30 SKUs Haleon | **Alto — núcleo del proyecto** |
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
| C18 | **Ficha de PDV** | — | **Construir** (maestro de datos) | Categoría, región, variante de cubo y tipo de mueble de cada uno de los 11 PDV | Muy bajo |
| C19 | **Catálogo de planogramas** | — | **Construir** (artefacto de datos: secuencias estructuradas) | Los ~31 planogramas de §2.8.7 | Bajo — transcripción ya hecha |

### Resumen ejecutivo

- **Se usa tal cual:** rectificación clásica (C5), índice vectorial (C8), OCR (C10), clasificador de riel por galería (C3).
- **Se reentrena:** detector de estructura (C2), detector de facings (C6), **backbone de embeddings (C7 — el grueso del esfuerzo de ML)**.
- **Se construye desde cero:** validador de calidad (C1), **delimitador de entrepaño (C4)**, calibrador de umbral (C9), fusión visual-texto (C11), re-ranking (C12), los tres motores de negocio (C13, C14, C15) y tres artefactos de datos: taxonomía (C16), ficha de PDV (C18) y catálogo de planogramas (C19).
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

**Estado:** ⬜ pendiente — bloquea C4, que bloquea todo lo demás

### 6.2 ¿Cuál es la unidad de participación?

Caso real: bloque de Advil Children de 4 ancho × 3 alto = 12 cajas, que ocupan el mismo espacio lineal que 4.

| Opción | Definición | Apilado cuenta |
|---|---|---|
| **Lineal (cm)** | cm lineales del SKU / cm lineales del entrepaño | Una vez |
| **Facings** | Caras frontales visibles del SKU / total de caras | Todas |
| **Área (cm²)** | Área frontal del SKU / área del entrepaño | Proporcional |

El documento de participación objetivo probablemente ya implica una de estas. **Hay que leerlo y alinearse con él**, no elegir por criterio técnico.

> ⚠️ **Medido en §2.7.3:** sobre el entrepaño E2 de la foto canónica, Dolex Rápida Acción da **15.4 % por facings** vs **26.3 % por lineal**, y **intercambia el primer lugar** con Dolex Niños 2+. La definición no ajusta los números: cambia cuál SKU es el dominante, y con ello la categoría de la tienda.

**Estado:** ⬜ pendiente — depende del documento de participación. **Máxima urgencia junto con §6.1**

### 6.3 ¿Cómo se convierte la desviación en categoría de cumplimiento?

- ¿Cuántas categorías y cómo se llaman? (¿Oro/Plata/Bronce? ¿A/B/C?)
- ¿El score es por entrepaño y luego se agrega, o es global de la góndola?
- ¿Qué peso tiene cada desviación? ¿Un SKU 5 puntos por debajo pesa igual que otro 5 puntos por encima?
- ¿Las alertas de intruso penalizan la categoría, o son una salida independiente?
- ¿Hay umbral de tolerancia? (ej. ±3 puntos porcentuales se considera cumplido)

**Estado:** ⬜ pendiente — define C14 por completo

### 6.4 ¿Cuál es la lista exacta de SKUs del documento de participación?

Esto define literalmente las clases del modelo. Casos concretos a resolver:
- ¿Centrum Men, Women, Silver +50, Silver Men, Silver Women y Advance son **6 SKUs distintos** o un solo "Centrum"? *(Determina si hace falta OCR de alta resolución — O7)*
- ¿Dolex Niños 2+ y Dolex Niños 7+ son distintos o un solo "Dolex Niños"?
- ¿Advil Espalda y Cuello y Advil Max son distintos?
- ¿Qué pasa con un SKU Haleon presente en el entrepaño pero **ausente del documento**? ¿Cuenta en el denominador? ¿Genera alerta?

**Estado:** ⬜ pendiente — bloquea C16 y la anotación de la galería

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

**Estado:** ⬜ pendiente

### 6.7 ¿Cuál es el costo relativo de cada tipo de error en la alerta de intruso?

Define el punto de operación del umbral de C9:
- **Falsa alerta** (Haleon legítimo marcado como intruso): manda a alguien a revisar un entrepaño correcto. Costo operativo, pérdida de confianza en el sistema.
- **Alerta perdida** (intruso contado como Haleon): infla el mix y oculta un incumplimiento real.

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

**Estado:** ⬜ pendiente — debería estar implícito en el documento de participación

### 6.10 ¿Cómo se mide un exhibidor escalonado (grada)?

Derivada de §2.7.4. El bloque Centrum de la foto canónica tiene SKUs distintos a distintas alturas compartiendo el mismo tramo lineal (Women sobre Men sobre Advance).

- ¿Centrum Women y Centrum Men **comparten** los mismos cm lineales (ambos cuentan el tramo completo)?
- ¿Se **reparten** el tramo entre ellos?
- ¿En zonas de grada se cambia a medición por **área**?
- ¿Un producto elevado sobre una grada cuenta igual que uno a ras de anaquel?

Esto también define la etiqueta de anotación de C6b: hay que distinguir **facing elevado en grada** (cuenta) de **back-stock detrás de una fila** (no cuenta), que visualmente se parecen.

**Estado:** ⬜ pendiente

### 6.11 ¿Cuál es la tasa base real de intrusos?

Derivada de §2.7.5. En la foto canónica hay **cero intrusos** en los tres entrepaños asignados. Si eso es lo normal, la alerta S4 sufre colapso de precisión.

- ¿En qué porcentaje de visitas aparece realmente un intruso?
- ¿Cuántos por entrepaño cuando ocurre?
- ¿Cuál es la precisión mínima aceptable para que el equipo de campo confíe en la alerta?

Sin este dato no se puede fijar el punto de operación del umbral (C9).

**Estado:** ⬜ pendiente — pedir histórico de auditorías manuales

### 6.12 ¿Hay que distinguir la presentación de Dolex Avanzado?

Derivada de §2.8.5. El alcance dice "sin presentación", pero el Plan Victoria solo valida el apilado de **Dolex Avanzado x10**. Opciones:
- Distinguir x10 de x100/x200 solo para este SKU (las cajas difieren mucho en tamaño, puede ser viable).
- No validar apilados de Dolex Avanzado y contarlos como una sola cara (conservador).

**Estado:** ⬜ pendiente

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
| ¿Granularidad de identificación? | ✅ Nivel SKU/variante. **Sin presentación** |
| ¿Hay que clasificar competencia? | ✅ No. Solo rechazo binario → alerta |
| ¿Existe planograma digital de referencia? | ✅ Sí — el documento de participación. Pero especifica proporciones, no posiciones (a confirmar en §6.6) |
| ¿Tamaño del catálogo? | ✅ ~25-30 SKUs Haleon tras colapsar presentaciones |

---

## 7. Datos y anotación

### 7.1 Protocolo de captura

1. **Sin recompresión.** App propia, envío como archivo, o carga directa. Mínimo 8 MP. **Nunca WhatsApp como foto.**
2. **Encuadre que cubra todos los entrepaños asignados**, cámara perpendicular al plano, a media altura del bloque asignado.
3. **El riel completo, de borde a borde, visible en cada toma.** Sin riel no hay identificación de entrepaño, ni rectificación, ni escala. Es requisito duro.
4. Si los entrepaños asignados no caben → una toma por entrepaño, o tomas con ~40% de solape.
5. **Sin flash** sobre empaques satinados.
6. **Test de aceptación en sitio:** ¿se lee la palabra de variante en una caja Dolex ("FORTE", "ActivGel", "Avanzado")? Si no, repetir la toma.

> El test de la palabra de variante reemplaza al antiguo test del Centrum, que era más exigente porque apuntaba a la presentación. Sigue siendo un criterio binario y verificable sin saber de ML. *(Si §6.4 confirma que las variantes de Centrum son SKUs distintos, el listón vuelve a subir.)*

### 7.2 Estrategia de anotación por fases

| Fase | Qué se anota | Volumen estimado | Truco de eficiencia |
|---|---|---|---|
| F0 | Rieles, cenefas, montantes | ~200-300 imgs | Objetos grandes y pocos → rápido |
| F0b | **Polígono del entrepaño asignado** | mismo set | Validación humana de la hipótesis §6.1 |
| F1 | Cajas de facings dentro del entrepaño | ~300-500 imgs | Pseudo-labels de modelo SKU-110K, solo corregir → 5-10× más rápido |
| F1b | Atributo frontal/fondo | mismo set | Binario sobre F1 |
| F2 | **Galería Haleon** (~25-30 SKUs) | ~50 crops por SKU | Clustering de embeddings sin entrenar → el anotador valida clusters completos |
| F2b | **Set de negativos** | ~500-1000 crops | Competencia + clutter + fondo. **No se etiquetan por SKU**, solo como "no-Haleon". Sirven para calibrar C9 |
| F3 | Active learning | continuo | Priorizar crops cerca del umbral de rechazo y detecciones de score bajo |

**Nota sobre F2b:** este set es nuevo y es consecuencia directa del reencuadre. Sin él no hay forma de calibrar el umbral de intruso, y la literatura advierte que sin ejemplos que mapeen a "rechazar" el modelo asigna todo al SKU conocido más cercano.

### 7.3 Reglas de partición de datos

- **Split de validación por tienda/cadena, NUNCA aleatorio por imagen.** Con fotos casi idénticas, el split aleatorio infla métricas y oculta el sobreajuste al layout.
- Holdout de tienda nunca vista para medir generalización real.
- Los sets adversariales **Tipo A** y **Tipo B** (§2.6) se reportan por separado.

### 7.4 Aumentos de datos requeridos por la evidencia

- Oclusión con rectángulos blancos/amarillos simulando **stickers de precio** (O8) — crítico: un sticker mal ubicado puede disparar una falsa alerta de intruso
- **Glare / reflejo especular** en superficies satinadas (O9)
- Variación de **temperatura de color** e iluminación
- **Perspectiva** hasta ~30°
- Degradación por **compresión JPEG** — robustez ante el canal
- **Variación de proporciones de caja** dentro de una misma etiqueta de SKU, para que el modelo no se apoye en el tamaño (presentaciones colapsadas)

---

## 8. Métricas

> La métrica que define el éxito es **si la tienda recibe la categoría correcta**, no el mAP.

| Capa | Métrica | Por qué |
|---|---|---|
| Estructura | **Accuracy de identificación del entrepaño asignado** | Si falla, todo lo demás es ruido |
| Detección | mAP@50 dentro del entrepaño | Estándar |
| Detección | **MAE del conteo de facings por entrepaño** | Propaga directo al mix |
| Reconocimiento | Top-1 sobre galería Haleon completa | — |
| Reconocimiento | **Accuracy en set adversarial Tipo A** | El top-1 global lo dominan los SKUs fáciles |
| **Alerta S4** | **Precisión y recall de alerta de intruso, medidos a la tasa base REAL** | Salida de negocio directa. Medirla sobre un set balanceado miente: a tasa base realista la precisión colapsa (§2.7.5) |
| **Alerta S4** | **Tasa de falso positivo por facing** | Es el número que hay que empujar a ~0.06 % para tener precisión útil |
| **Alerta S4** | **Curva P/R sobre set adversarial Tipo B** | Define el punto de operación del umbral |
| Reconocimiento | Tasa de abstención | Un sistema que abstiene 5% vale más que uno que adivina todo |
| Geometría | Error de escala px/cm por entrepaño | Afecta el mix si se mide en lineal |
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
| R3 | Confusión Dolofen ↔ Dolex (Tipo B) | Alto — alerta perdida + mix inflado | Set adversarial Tipo B en validación desde día 1 + OCR |
| R4 | Canal de ingesta comprime las fotos | Alto (antes crítico) | Arreglar ingesta; el listón bajó al no requerir presentación |
| R5 | Segunda fila contada como facing | Alto — infla el mix **y** puede disparar falsas alertas | Cabeza frontal/fondo explícita |
| R6 | Documento de participación con taxonomía no distinguible visualmente | Alto | Cerrar §6.4 antes de anotar; negociar granularidad si hace falta |
| R7 | Sobreajuste a una cadena/layout | Alto | Split por tienda, holdout de cadena nunca vista |
| R8 | Definición de unidad de participación cambia tras anotar | Alto — obliga a re-anotar | Cerrar §6.2 leyendo el documento, antes de F1 |
| R9 | Ausencia o mala instalación del riel en la foto | Medio-alto — sin riel no hay entrepaño ni escala | Validador de calidad rechaza en sitio; definir fallback §6.1 |
| R10 | Sticker de precio oculta la variante | Medio — falsa alerta | Aumento con oclusiones sintéticas |
| R11 | Cajas idénticas contiguas mal separadas por NMS | Medio — sesga el mix | Supresión aprendida tipo Soft-IoU |
| R12 | Catálogo Haleon rota (rediseño de empaque) | Bajo-medio | Arquitectura desacoplada lo mitiga; definir proceso de alta en galería |
| R13 | **Colapso de precisión de la alerta por tasa base baja** | **Crítico — mata la confianza del equipo de campo** | Punto de operación conservador, verificación en 2 etapas, abstención por defecto, evidencia visual en la alerta (§2.7.5) |
| R14 | **Exhibidores escalonados mal interpretados** | Alto — sesga el mix y rompe el re-ranking | Etiqueta de 3 valores en C6b; anular voto de columna sin acuerdo del embedding (§2.7.4) |
| R15 | Usar la marca del riel para validar el contenido del entrepaño | Alto — falsas alertas sobre Centrum y Scott, que son Haleon legítimo | Prohibido por diseño: el riel delimita, no dicta pertenencia (§2.7.1) |
| R16 | Asignación por tramo horizontal y no por entrepaño completo | Alto — cambia el denominador | Resolver §6.1; el hueco de E1 en la foto canónica es la señal ambigua |

---

## 10. Fases propuestas

### Fase 0 — Definición (actual)
- **Obtener y leer el documento de participación objetivo** — es el insumo que cierra §6.2, §6.3, §6.4 y §6.6
- Cerrar §6.1 (identificación del entrepaño) — es lo que bloquea el diseño de C4
- Construir taxonomía de SKU (C16)
- Definir protocolo de captura y arreglar canal de ingesta

### Fase 1 — Validación de hipótesis
Objetivo: confirmar con evidencia, no con suposición, que el enfoque se sostiene.
- ¿El riel identifica de forma fiable el entrepaño asignado? → revisar sobre un lote de fotos reales
- ¿El backbone off-the-shelf separa los SKUs Haleon entre sí? (Tipo A)
- ¿Rechaza Dolofen frente a Dolex? (Tipo B)
- ¿La escala px/cm desde el riel es consistente entre fotos?

Salida: saber si el cuello de botella es la identificación del entrepaño, el reconocimiento o el rechazo.

### Fase 2 — Dataset
- Anotación F0 → F0b → F1 → F2 → F2b según §7.2
- Congelar splits y sets adversariales Tipo A y Tipo B

### Fase 3 — Modelos
- C2 detector de estructura · C6 detector de facings · C7 backbone de embeddings

### Fase 4 — Motores de negocio
- C4 delimitador · C9 calibrador de umbral · C13 participación · C14 categorización · C15 alertas

### Fase 5 — Robustez y escala
- Active learning, nuevas cadenas, proceso de alta de SKUs

---

## 11. Bitácora

### Cambios de alcance

| Fecha | Versión | Cambio |
|---|---|---|
| 2026-09-22 | v1 | Planteamiento inicial: SoS de Haleon vs competencia sobre la categoría completa |
| 2026-09-22 | **v2** | **Reencuadre:** la competencia es Haleon vs Haleon dentro de entrepaños asignados. La competencia externa solo genera alerta de intruso, no se clasifica ni se cuenta. Se elimina el requisito de presentación. Salida principal pasa a ser una categoría de cumplimiento contra un documento de participación objetivo |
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
| 2026-09-22 | Needleman-Wunsch **degradado a opcional** | §3.5 — importan proporciones, no orden |
| 2026-10-02 | Needleman-Wunsch **restablecido como central**, por entrepaño, contra la secuencia del planograma del Plan Victoria. Revierte la decisión del 2026-09-22 | §2.8.7 — el planograma prescribe orden y posición |
| 2026-10-02 | El riel **sí** identifica qué planograma aplica al entrepaño; sigue sin usarse para declarar intruso a un producto Haleon. Matiza la decisión del 2026-09-23 | §2.8.4 |
| 2026-09-23 | **Prohibido** usar la marca del riel para validar qué SKUs hay encima | §2.7.1 — E1 tiene Centrum y Scott sobre un riel de Dolex Gripa |
| 2026-09-23 | **Anulado** el voto de columna en el re-ranking salvo acuerdo del embedding | §2.7.4 — el bloque Centrum tiene Women sobre Men |
| 2026-09-23 | C6b pasa de binario a **3 valores**: frontal / elevado en grada / back-stock | §2.7.4 — la grada produce facings legítimos elevados |
| 2026-09-23 | La alerta S4 opera en punto **conservador** con verificación en 2 etapas y abstención por defecto | §2.7.5 — a tasa base realista, 2 % de FP por facing da 11 % de precisión |
| 2026-09-23 | R4 (ingesta) reencuadrado: de "existencial" a **"margen de seguridad para la alerta"** | §2.7.6 — la resolución actual es marginalmente suficiente para nivel de variante en toma frontal |

### Preguntas abiertas

**Resueltas por el Plan Victoria (§2.8)**
- [x] §6.0 — "marca" = Haleon, medido por grupos de familia
- [x] §6.2 — unidad = número de caras
- [x] §6.4 — lista de SKUs y grupos
- [x] §6.6 — importa qué grupos van en qué entrepaño, no el orden
- [x] §6.9 — no aplica (mínimos, no porcentajes)
- [x] §6.10 — reglas de apilado explícitas por SKU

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

**Bloqueantes previas aún abiertas**
- [ ] §6.1 — ¿Cómo se identifica el entrepaño asignado? ¿El riel es fiable?
- [ ] §6.2 — ¿Unidad de participación: lineal, facings o área?
- [ ] §6.3 — ¿Cómo se convierte la desviación en categoría de cumplimiento?
- [ ] §6.4 — ¿Lista exacta de SKUs del documento de participación?
- [ ] **Conseguir el documento de participación objetivo** — cierra §6.2, §6.3, §6.4, §6.6

- [ ] §6.9 — ¿El denominador es el ancho del riel o el espacio ocupado?
- [ ] §6.10 — ¿Cómo se mide un exhibidor escalonado (bloque Centrum)?

**Importantes**
- [ ] §6.5 — Regla de solape parcial en el borde del entrepaño
- [ ] §6.6 — ¿El documento especifica orden, contigüidad o posición, además de proporciones?
- [ ] §6.7 — ¿Qué error duele más: falsa alerta o alerta perdida?
- [ ] §6.8 — Fotos por góndola e inferencia on-device vs servidor
- [ ] §6.11 — ¿Cuál es la tasa base real de intrusos? (pedir histórico de auditorías)

**Operativas**
- [ ] ¿Cuál es el largo físico real del riel promocional? (necesario para la escala px/cm)
- [ ] ¿Cuántas cadenas y formatos de góndola hay que cubrir?
- [ ] ¿Cuántos entrepaños asignados hay por góndola? ¿Es constante?
- [ ] ¿Hay acceso a packshots de catálogo para la galería inicial?
- [ ] ¿Quién anota y con qué herramienta?
- [ ] ¿Existe un histórico de auditorías manuales para validar contra verdad de campo?

### Ideas parqueadas

- VLM como capa conversacional sobre eventos ya estructurados ("muéstrame tiendas que cayeron de categoría este mes"). El patrón que funciona: detectores estructurados producen eventos → el VLM busca, resume y explica. No como clasificador.
- Detección open-vocabulary / por ejemplar (OWLv2, DINO-X, T-Rex2) para bootstrap de anotación. No como motor de producción.
- Stitching multi-imagen (depende de §6.8).
- Cumplimiento de material POP: ¿está instalado el riel correcto en el entrepaño correcto? Sale casi gratis de C3 y es una salida de negocio adicional.
- Seguimiento temporal: comparar el mix de la misma tienda entre visitas para detectar deterioro de la ejecución.
