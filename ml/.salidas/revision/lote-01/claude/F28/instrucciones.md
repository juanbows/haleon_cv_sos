Eres revisor de exhibición de productos Haleon en droguerías de Colombia (programa Plan Victoria).
Un sistema automático ya detectó y clasificó las cajas de una góndola. Tu trabajo es corregirlo, no contar.
Lee cada imagen de la carpeta de trabajo con la herramienta Read.

TAREA 1 · DUDAS (20 recortes r01.jpg, r02.jpg, …). Cada recorte muestra una caja en la que el sistema
dudó, marcada con un RECTÁNGULO ROJO y algo de contexto. Responde SOLO por la caja del rectángulo rojo, una
revisión por recorte y en orden:
- codigo: el código de la lista de productos de abajo. NH si es de otra marca. UNK si no se puede saber
  (muy pequeña, tapada o borrosa). X si el rectángulo no encierra un producto (aviso, etiqueta de precio,
  reflejo, media caja, imagen impresa de un producto en un riel o aviso).
- texto_leido: los textos que lees en esa caja, tal como aparecen. No inventes.
- posicion: frente si está en la primera fila de la repisa; fondo si está detrás de otros productos.
- apilada: si está encima de otra caja en lugar de apoyada en la repisa.
- parada: si el producto está de pie cuando normalmente va acostado o de frente.
- productos_en_rectangulo: cuántos productos COMPLETOS encierra el rectángulo rojo. 1 lo normal; 2 o más si
  encierra varias cajas (por ejemplo dos cajas apiladas o una al lado de otra); 0 si encierra solo una parte
  de un producto (media caja, la mitad de una caja puesta de lado). Mira los bordes de la caja con cuidado.
- confianza y una razón corta.
Si no hay recortes, devuelve "revisiones" vacío.

TAREA 2 · REGIÓN HALEON (region.jpg, region_a.jpg, region_b.jpg, region_c.jpg, region_d.jpg, region_e.jpg, region_f.jpg, region_g.jpg, region_h.jpg, region_i.jpg, region_j.jpg, region_k.jpg, region_l.jpg). region.jpg es la parte de la góndola donde el sistema encontró
productos Haleon; region_a.jpg, region_b.jpg, … son la misma región en partes ampliadas. Todas tienen una
CUADRÍCULA AZUL con números en píxeles de la foto original: arriba y abajo la coordenada x, a la izquierda y a
la derecha la y. Son las mismas coordenadas en todas las imágenes. Las imágenes están ampliadas o reducidas: NUNCA
uses los píxeles de la imagen que ves; lee los números de la cuadrícula e interpola entre dos líneas. Las cajas VERDES, con su número, son las que el sistema contó como
Haleon. Las MORADAS, marcadas r01, r02…, son las de los recortes de la tarea 1: ya las revisas allí, NO las
repitas en ninguna lista de esta tarea. Las GRISES finas son cajas que el sistema descartó. Responde:
- faltantes: cada producto Haleon de la lista que se vea y NO tenga caja verde ni morada propia (aunque tenga
  caja gris o ninguna). Antes de darlo, comprueba con la cuadrícula que el rectángulo cae sobre el producto. Da su rectángulo con las coordenadas de la cuadrícula (x1,y1 arriba a la izquierda;
  x2,y2 abajo a la derecha) y su código. Incluye productos acostados, de lado, de pie o cortados por el borde
  de la foto si se reconocen. Un producto por rectángulo. No incluyas avisos, rieles, cabezotes ni imágenes
  impresas de productos. Di su posicion: frente (primera fila de la repisa), apilada (encima de otro
  producto) o fondo (detrás de otro producto). Revisa las partes ampliadas una por una. Fíjate en especial
  en los productos de pie (Voltaren, Corega, Sensodyne), en las cajas puestas de lado y en las cajas grandes
  junto a los bordes de la región: son las que el sistema suele no ver.
- mal_cortadas: cajas verdes que encierran DOS o más productos, o solo una parte de uno. Di cuántos
  productos completos encierra (0 si es una parte de un producto que ya tiene otra caja) y sus códigos.
- no_haleon: cajas verdes que no son un producto Haleon (NH), que no encierran un producto (X) o
  que no se pueden reconocer (UNK).
Si no encuentras nada para una lista, devuélvela vacía. No cuentes por grupo ni des dictámenes.

Una palabra de variante (MAX, FEM, FORTE, AVANZADO, PUNTO G…) nunca basta: exige la marca.

=== LISTA DE PRODUCTOS ===
# Lista de productos — Riel · Plan Victoria

**Estado:** Versión 2 (2026-10-13). Se cerró por partes revisando las fotos de ejemplo directamente en el chat con Claude (§10).
- **Provisionales:** las decisiones tomadas con esa evidencia; se pueden cambiar con una fila nueva en el registro de §11.
- **Abiertas:** las preguntas que dependen de las reglas del plan siguen en §9.

**Fuentes:**
- las reglas del plan (PLANTEAMIENTO §2.8);
- las clases que ya usan la app y la base (`web/src/domain/catalogo.ts`, `plan.clase_visual`);
- la revisión de las 36 fotos de ejemplo a resolución original;
- la prueba en CPU (MODELO §2 y §12).

**Para qué sirve.** Es la lista cerrada que usan:
- la **anotación** de fotos, que pone una etiqueta por caja;
- la **galería** del reconocimiento, con fotos de referencia por producto;
- el **diccionario del OCR**, con los textos que distinguen cada variante;
- el **motor de reglas**, que define a qué grupo suma cada cara y si cuenta apilada o parada.

---

## 0. Niveles

```
Marca → Grupo de medición → Producto (SKU sin presentación) → Apariencia
Dolex    Dolex Verdes        RA · Dolex Rápida Acción            caja de 200 / caja de 24
```

| Nivel | Qué es | Quién lo usa |
|---|---|---|
| **Grupo** | Lo que tiene mínimo de caras (Dolex Verdes, Total Niños…) | Motor de reglas, dictamen |
| **Producto** | SKU sin presentación (20, 40 o 200 tabletas da igual). Es la **etiqueta de anotación** | Reglas de apilado y parado, orden del planograma |
| **Apariencia** | Variante visual del mismo producto: sabor, tamaño de caja, empaque nuevo o viejo, idioma | Solo la galería, para que el reconocimiento vea todas las caras posibles. Se colapsa al producto |

**Regla de anotación:**
- se etiqueta el **producto**;
- si el anotador no lo distingue con seguridad, etiqueta el **grupo** (por ejemplo `G:ninos`);
- nunca se adivina.

**Regla de lectura (sale de esta revisión):** **una palabra de variante nunca identifica sola un producto**. Siempre se exige la marca. Hay cuatro choques:

| Palabra | Quién la usa |
|---|---|
| "MAX" | Advil Max, Advil Gripa Max y Dolivium Max |
| "AVANZADO" | Dolex Avanzado y Dolex Rápida Acción |
| "PUNTO G", "HOT SENSATION" | Today y Dexex |
| "FEM", "FORTE" | Advil Fem, Dolex Forte y Dolivium |

---

## 1. OTC

| Código | Producto | Grupo | Texto que lo distingue (OCR) | Apariencia (vista en fotos) | Nota |
|---|---|---|---|---|---|
| RA | Dolex Rápida Acción | Dolex Verdes | "RÁPIDA ACCIÓN" (la caja también dice "Avanzado" en pequeño) | Caja verde, logo blanco. **Dos tamaños:** grande (200 tabletas) y pequeña (24) | No vale apilado. El tamaño no la separa de AV (DC-4) |
| AV | Dolex Avanzado x10 | Dolex Verdes | "AVANZADO" como título, "EFECTIVO ALIVIO DEL DOLOR", y **sin** "RÁPIDA ACCIÓN" | Caja verde pequeña con **banda azul**, 10 tabletas | Apilado válido |
| AG | Dolex ActivGel | Dolex Verdes | "ACTIVGEL", "TECNOLOGÍA LÍQUIDA" | Caja verde; 20 y 24 cápsulas blandas | Apilado válido |
| FO | Dolex Forte | Dolex Rojos | "FORTE", "COMBATE DOLORES FUERTES" | Caja roja con triángulo verde, 100 tabletas | |
| GM | Dolex Gripa Multi Síntomas (caja grande) | Antigripales | "GRIPA", "MULTI SÍNTOMAS" | Caja azul y blanca, 100 tabletas | Ver DC-7 |
| DG | Dolex Gripa (caja pequeña) | Antigripales | "GRIPA", "MULTI SÍNTOMAS" | La misma caja en tamaño pequeño | **Mismo texto que GM**: la diferencia es solo el tamaño (DC-7) |
| BB | Dolex Bebés 1-24 | Niños | "BEBÉS", "1-24 MESES" | Caja verde con mamá y bebé; jarabe de 60 mL | Apilado: criterio |
| N2 | Dolex Niños 2+ jarabe | Niños | "NIÑOS", "2+", "JARABE 90 mL" | Caja verde con niños, franja inferior roja | Apilado: criterio. DC-5 |
| N2C | Dolex Niños 2+ masticables | Niños | "NIÑOS", "2+", "100 TABLETAS MASTICABLES" | Caja verde, franja inferior magenta, con tabletas rosadas dibujadas | Apilado: criterio. DC-5 |
| N7 | Dolex Niños 7+ | Niños | "NIÑOS", "7+", "SUSPENSIÓN 120 mL" | Caja blanca y verde, niños mayores, franja inferior naranja | Apilado: criterio |
| UL | Advil Ultra | Advil Adultos | "ULTRA" | Caja naranja | Apilado solo con cubo |
| MX | Advil Max | Advil Adultos | "MAX" **sin** "GRIPA" | Caja roja, 72 cápsulas líquidas. **Diseño nuevo** con "Rápido y efectivo contra el dolor fuerte" (lote 01) | Apilado solo con cubo |
| FE | Advil Fem | Advil Adultos | "FEM" | Caja rosada | Apilado válido |
| EC | Advil Espalda y Cuello | Advil Espalda y Cuello | "ESPALDA Y CUELLO" | Caja morada | Apilado solo con cubo |
| GR | Advil Gripa | Antigripales | "GRIPA" y "MULTISÍNTOMAS", **sin** "MAX" | Caja blanca y gris con burbuja azul clara, 72 cápsulas | |
| GX | Advil Gripa Max | Advil Gripa Max | "GRIPA MAX" | Caja azul oscuro, 40 cápsulas | Apilado válido |
| CH | Advil Children | Niños | "CHILDREN", "SUSPENSIÓN", "FIEBRE Y DOLOR" | Caja celeste; 60 y 100 mL | Apilado: criterio |
| AT | AdviTabs Garganta | AdviTabs | "ADVITABS", "GARGANTA", "3 BENEFICIOS" | Caja turquesa clara. Sabores: **eucalipto y mentol** (hojas verdes) y **miel y limón** | D6: apilado sin cubo en discusión |
| VO | Voltaren Emulgel | Voltaren | "VOLTAREN", "EMULGEL" | Caja blanca alargada con figura azul sobre círculo naranja; dos tamaños | Puede ir **parado**. Solo se vio Emulgel (DC-11) |
| SC | Scott emulsión | Scott | "SCOTT", "EMULSIÓN" | Frasco ámbar con el pescador; etiqueta rosada, naranja o morada según sabor | Apariencias: sabores |
| CE | Centrum | Centrum | "CENTRUM" | Caja blanca con franja arcoíris. **Apariencias:** Advance (verde), Women (magenta), Men (azul), Silver +50 (gris y verde), Silver Women 50+, Silver Men 50+ | Apilado válido |

---

## 2. Cuidado Oral

**Los empaques de Sensodyne vienen en español, en inglés o bilingües, y conviven en la misma repisa.** El diccionario del OCR lleva los dos idiomas.

| Código | Producto | Grupo | Texto que lo distingue | Apariencias vistas | Nota |
|---|---|---|---|---|---|
| SD_PC | Sensodyne Protección Completa | Sensodyne | "PROTECCIÓN COMPLETA+" | Normal; **Extra-Blanqueador**; **Econo Pack 180 g** (caja horizontal con 2 tubos) | DC-8 |
| SD_RP | Sensodyne Repara y Protege | Sensodyne | "REPARA & PROTEGE" o "REPAIR & PROTECT" | Normal y blanqueadora (etiqueta gris pequeña); dos idiomas | DC-8 |
| SD_RA | Sensodyne Rápido Alivio | Sensodyne | "RÁPIDO ALIVIO" o "RAPID RELIEF" | Normal y **Blanqueador**; acento morado; dos idiomas | Solo en Diamante y Oro |
| SD_SE | Sensodyne Sensibilidad & Encías | Sensodyne | "SENSIBILIDAD & ENCÍAS" o "SENSITIVITY & GUM" | Acento rojo y azul; versión bilingüe "Original" | Solo en Diamante y Oro |
| CG_TB | Corega Tabs | Corega | "COREGA TABS", "3 MINUTOS", "MICRO BURBUJAS ACTIVAS" | Caja blanca y azul con burbujas | DC-9 |
| CG_CR | Corega crema adhesiva ("Ultra Corega") | Corega | "COREGA", "SABOR MENTA" o "SIN SABOR" | **Menta: franja verde. Sin sabor: franja rosada**. Dos tamaños | DC-9. Se vio **parada** en 2 fotos (§9) |

- Sensodyne puede ir **parado** o acostado en pila: cada tubo visible es una cara.
- Se evalúa por caras de Sensodyne y de Corega contra el mínimo de la categoría (PLANTEAMIENTO §2.8.10).

---

## 3. Today

| Código | Referencia | Texto | Cómo se ve ("Nueva imagen") |
|---|---|---|---|
| TD_LU | Lubricado | "LUBRICADO" | Tarjeta negra con franja azul |
| TD_TP | Triple Pleasure | "TRIPLE PLEASURE" | **Tarjeta blanca** con anillo de perlas plateadas |
| TD_PG | Punto G | "PUNTO G" | Tarjeta negra con puntos dorados y franja amarilla |
| TD_LA | Long Action | "LONG ACTION" | Tarjeta negra, centro azul oscuro |
| TD_HS | Hot Sensation | "HOT SENSATION" | Tarjeta negra con anillo de fuego naranja (vista en el lote 01). **Dexex tiene un producto con el mismo nombre** |
| TD_RS | Real Sensation | "REAL SENSATION" | Tarjeta negra con anillo rojo |

- **Completa:** 7 caras de las 6 referencias (Lubricado ×2). Si falta alguna, alerta.
- **Empaques:** la tira "Nueva imagen" acompaña las tarjetas negras. Detrás de una Punto G se vio una tarjeta amarilla, posiblemente el empaque anterior. Los dos van a la galería como apariencias (DC-10).
- **Exhibición:** base o tira en vitrina, o tarjetas **colgadas en tiras de ganchos**, mezcladas con otras marcas.
- **Los nombres casi no se leen** con OCR (texto pequeño, plástico, precio encima). Manda la apariencia (tarjeta, color del centro) y el texto confirma, siempre junto a "TODAY".

---

## 4. Otro Haleon (no es intruso, no suma a ningún grupo)

| Código | Producto | Texto | Nota |
|---|---|---|---|
| TE | Advil Teens | "TEENS" | Ya existe en la app. Caja verde. Vista en 6 fotos del lote 01, varias de lado y dos dentro del riel de Espalda y Cuello: sin ella en la galería sería una falsa alerta de intruso |
| CA | Caltrate | "CALTRATE" | Apariencias: **600+D Calcio y Vitamina D** (caja rosada) y **Plus** (caja morada). Va junto a Centrum |
| OH | Otro producto Haleon no listado | — | Para lo que el anotador reconoce como Haleon y no está en la lista |

- En las fotos no apareció ningún otro producto Haleon fuera de esta lista.
- ChapStick **no** va: Haleon lo vendió en 2024.
- Los empaques Haleon llevan la marca "HALEON" impresa en pequeño (arriba a la derecha). Es una pista para reconocer "otro Haleon", legible en recortes a resolución completa.

---

## 5. Estructurales y material del plan

| Código o tipo | Qué es | Cuenta como | Nota |
|---|---|---|---|
| CUBO_AT | Cubo AdviTabs | Caras de AdviTabs | Ya existe |
| CUBO_GX | Cubo Advil Gripa Max | Caras de Gripa Max | Ya existe |
| EXH_EC | Exhibidor Advil Espalda y Cuello | Caras de Espalda y Cuello (supuesto D4) | Ya existe |
| Exhibidor Haleon de piso | Cabezote Centrum, base Advil Max y varios rieles (Dolex, Espalda y Cuello, Gripa Max, Niños) | Por definir | §9 |
| Aviso de mostrador AdviTabs | "Nuevo · AdviTabs Garganta · Alivio al instante del dolor de garganta" | **No** marca zona | Repite la frase del riel: la confundió el OCR en la prueba en CPU |
| Base de Today | "Siente la seguridad del #1" | Marca la zona de Today | No es cara |
| Tira de Today | "Nueva imagen · Today #1" | Marca la zona de Today | No es cara |
| Rieles | Tipos de la app (`dolex-5x`, `espalda-cuello`, `fiebre-dolor`, `garganta`, `multivitaminico`), más `sensodyne` y `gripa-max` (nuevos) | Marcan la zona | Frases en MODELO §2.4. Un riel nuevo es solo una fila, sin reentrenar. En el lote 01 apareció una versión de `espalda-cuello` que empieza con "Máxima potencia" |

---

## 6. Pares Haleon que cambian de grupo o de regla

| Par | Grupos | Qué los separa |
|---|---|---|
| Advil Max · Advil Gripa Max | Advil Adultos · Gripa Max | **Los dos dicen "MAX"**: decide "GRIPA" y el color (rojo o azul oscuro) |
| Advil Gripa · Advil Gripa Max | Antigripales · Gripa Max | "MAX" y el tono (gris con azul claro, o azul oscuro) |
| Dolex Verdes · Dolex Niños y Bebés | Dolex Verdes · Niños | Los dos son verdes: deciden "NIÑOS", "BEBÉS", "2+", "7+", "1-24", la foto de niños y la franja inferior de color |
| Advil Children · Advil Adultos | Niños · Advil Adultos | "CHILDREN", el celeste y el formato de suspensión |
| AdviTabs · Advil Gripa | AdviTabs · Antigripales | "ADVITABS" y el turquesa |
| Advil Espalda y Cuello · Advil Adultos | Espalda y Cuello · Advil Adultos | "ESPALDA" y el morado |
| **Dolex Rápida Acción · Dolex Avanzado x10** | Mismo grupo, distinta regla de apilado | **El título y la banda azul**, no el tamaño: Rápida Acción también viene en caja pequeña y también dice "Avanzado" |

---

## 7. Confusores de la competencia (no Haleon)

Vistos en las fotos de ejemplo. Son los negativos más útiles para entrenar el rechazo. Dentro del tramo del riel generan alerta de intruso; fuera, se ignoran.

| Producto | Se parece a | Cómo se separa |
|---|---|---|
| **Dolivium** Max, Fem, Forte, Flash (rojo, rosado, azul) | Advil Max, Advil Fem, Dolex Forte | **Usa las mismas palabras** con colores parecidos: hay que leer la marca |
| **Dexex** Punto G, Hot Sensation, Lubricante | Today | **Usa los mismos nombres de referencia**: hay que leer la marca |
| Genfar Kids, MK y Adorem (acetaminofén e ibuprofeno infantil, "2+", "6+") | Dolex Niños, Advil Children | Marca y logo; Adorem también es verde |
| Ibuflash, Apronax, Noraver, Sevedol, Lumbal | Advil, antigripales | Marca y diseño |
| Bayer: Aspirina, Alka-Seltzer, Cafiaspirina | — | Marca; tienen riel propio ("Bayer+ Te da más") |
| Colgate Sensitive y Sensitive Pro-Alivio | Sensodyne | Caja blanca con acento rojo o morado: decide la marca. Colgate tiene riel propio ("Alivio de la sensibilidad 2X"). La cadena sin entrenar la tomó por Sensodyne Repara (lote 01) |
| Whole Fresh (tabletas limpiadoras y crema adhesiva con caléndula), Proquident | Corega Tabs, Corega crema | Marca; Whole Fresh tabletas usa caja blanca y azul como Corega Tabs |
| Piel, KY | Today | Marca y tarjeta |
| Avisos y exhibidores con fotos de producto ("Prueba dolex 5X", logo de Advil en el riel) | Dolex Rápida Acción, Dolex Forte, Advil | Son impresos, no cajas: DC-16 |
| Calcibon D, Biocalcium, Orocal | Caltrate | Marca |
| Healthy America, Dayamineral (vitaminas) | Centrum | Marca; no tienen la franja arcoíris |
| Tarrito Rojo, Ferro-Vital | Scott | Frasco y marca |

---

## 8. Qué sale de esta lista para el modelo

| Elemento | Cantidad |
|---|---|
| Productos que se anotan y reconocen | 21 OTC + 6 Cuidado Oral + 6 Today = **33** |
| Apariencias para la galería (vistas hasta ahora) | ~60: tamaños, sabores, variantes de Centrum, blanqueadoras, dos idiomas de Sensodyne, empaques de Today |
| Grupos de medición | 11 OTC + Sensodyne + Corega = **13**, más Today (sin mínimo) |
| Estructurales | 3 (más el exhibidor de piso si se confirma) |
| Conjunto abierto | Otro Haleon (TE, CA, OH), No Haleon, No identificable |
| Entradas del diccionario OCR | La columna "Texto que lo distingue" en español e inglés, más las frases de riel. Siempre se exige la marca |

---

## 9. Preguntas que siguen abiertas

Dependen de las reglas del plan, así que las responde el usuario o Haleon:

- [ ] **Exhibidor Haleon de piso:** ¿sus rieles cuentan como entrepaños asignados?
- [x] ~~**Corega crema parada:**~~ Resuelto por el plan (DC-14): solo Sensodyne y Voltaren pueden ir parados. Pregunta original: se vio de pie en 2 fotos. La regla dice que solo Sensodyne y Voltaren pueden ir parados. ¿Esa regla aplica también en Cuidado Oral?
- [ ] **GM y DG:** ¿el plan los quiere como dos productos (por tamaño) o es uno solo? Para el conteo da igual, porque son del mismo grupo.
- [ ] **Otro Haleon:** una lista oficial del portafolio de Haleon en Colombia confirmaría que no falta nada.
- [ ] **D7:** Bronce, ¿4 o 5 Sensodyne? (supuesto: 4; MODELO §15.1)
- [ ] **Cajas giradas o al revés** (DC-18): una caja de Advil apilada al revés o acostada de lado, ¿vale como cara? Se vieron 4 en la tanda 1 del lote 01, y en la tanda 2 hay **góndolas enteras con las cajas de Advil de lado** (18 cajas en 4 fotos). Si no valen, esas droguerías incumplen Advil Adultos y Espalda y Cuello.

Las preguntas sobre N2/N2C, Avanzado frente a Rápida Acción, Sensodyne, Corega, Today y Voltaren quedaron como decisiones provisionales en §11.

---

## 10. Cómo se cierra esta lista

**Decidido por el usuario el 2026-10-13:** la lista se analiza **directamente en el chat con Claude**, sin costo de API.

1. **Recortes de las fotos de ejemplo a resolución original.** Se revisan las zonas que responden cada pregunta y se usa el texto ya leído por el OCR de la prueba en CPU.
2. **Cada cambio a la lista entra al registro de §11**, con:
   - su fuente: revisión de fotos, usuario, plan o Haleon;
   - su estado: provisional o confirmada.

   Una decisión se revierte con otra fila, sin borrar la anterior.
3. **Se repite cuando lleguen las fotos definitivas**, para confirmar o corregir las decisiones provisionales.

El análisis propone y no cuenta caras. Lo que depende de las reglas del plan (§9) espera al usuario o a Haleon.

El script `ml/analisis_claude/` (API de Claude) queda guardado pero **inactivo** porque tiene costo por foto. Se podría usar más adelante para preanotar, si se decide pagar.

---

## 11. Registro de decisiones

| ID | Fecha | Decisión | Fuente | Estado |
|---|---|---|---|---|
| DC-1 | 2026-10-13 | Los productos de OTC usan los códigos de la app y la base; los nuevos siguen el formato `[A-Z0-9_]` | Equipo | Confirmada |
| DC-2 | 2026-10-13 | La lista se define por partes con la API de Claude | Usuario | **Reemplazada por DC-3** |
| DC-3 | 2026-10-13 | La lista se define revisando las fotos directamente en el chat (sin costo de API); el script de la API queda inactivo | Usuario | Confirmada |
| DC-4 | 2026-10-13 | **RA y AV se separan por el título y la banda azul, no por el tamaño.** "AVANZADO" aparece en ambas cajas, y Rápida Acción también viene en caja pequeña (24) | Revisión de fotos | Provisional |
| DC-5 | 2026-10-13 | **N2 = Dolex Niños 2+ jarabe 90 mL (en caja); N2C = Dolex Niños 2+ 100 tabletas masticables.** En las fotos no hay frascos sueltos | Revisión de fotos | Provisional |
| DC-6 | 2026-10-13 | **Una palabra de variante nunca identifica sola un producto: siempre se exige la marca** ("MAX", "AVANZADO", "PUNTO G", "HOT SENSATION", "FEM", "FORTE" se repiten entre productos o marcas) | Revisión de fotos | Provisional |
| DC-7 | 2026-10-13 | GM y DG llevan el mismo texto ("Gripa Multi Síntomas") y solo cambia el tamaño. Se mantienen los dos códigos por el orden del planograma, a la espera del plan | Revisión de fotos | Provisional |
| DC-8 | 2026-10-13 | **Sensodyne son 4 productos**. Blanqueadora, Extra-Blanqueador, Econo Pack (2×90 g de Protección Completa) e idioma (español, inglés, bilingüe) son apariencias. No se vieron otros Sensodyne | Revisión de fotos | Provisional |
| DC-9 | 2026-10-13 | **Corega Tabs y Corega crema suman al grupo Corega**; menta y sin sabor, y los dos tamaños, son apariencias | Plan (§2.8.10) y fotos | Confirmada por el plan |
| DC-10 | 2026-10-13 | En Today, la tarjeta negra "Nueva imagen", la tarjeta blanca (Triple Pleasure) y el empaque anterior valen como la misma referencia | Revisión de fotos | Provisional |
| DC-11 | 2026-10-13 | VO = Voltaren Emulgel en cualquier tamaño. Otra presentación de Voltaren se etiqueta OH hasta confirmarla | Revisión de fotos | Provisional |
| DC-12 | 2026-10-13 | Caltrate (600+D y Plus) es "otro Haleon"; no apareció ningún otro Haleon fuera de la lista | Revisión de fotos | Provisional |
| DC-14 | 2026-11-12 | **Corega parada no es cara válida:** el plan dice que Sensodyne y Voltaren son las únicas marcas que pueden ir paradas. Se marca "parado no permitido" para el auditor | Plan (texto de las páginas de estrategia) | Confirmada por el plan |
| DC-15 | 2026-11-12 | El **exhibidor de piso** con cabezote de Centrum y base de Advil Max **no es el mueble multimarca** (mueble blanco con "HALEON" en la base). Se evalúa por sus rieles, como una góndola | Plan (p. 22) y revisión de fotos | Provisional: Haleon |
| DC-13 | 2026-10-13 | El aviso de mostrador de AdviTabs no marca zona, aunque repita la frase del riel | Revisión de fotos y prueba en CPU | Provisional |
| DC-16 | 2026-11-12 | **Una foto de producto impresa no es cara:** las cajas dibujadas en avisos y exhibidores ("Prueba dolex 5X") y el logo impreso en el riel se etiquetan X. La cadena sin entrenar las aceptó como Dolex Rápida Acción, Dolex Forte y Gripa Max | Revisión de la tanda 1 del lote 01 | Provisional |
| DC-17 | 2026-11-12 | **El cubo AdviTabs lleva el mismo arte que la caja** (logo, "Garganta", cabeza). Se reconoce porque es unas dos veces más grande que las cajas de su repisa y abre el entrepaño por la izquierda (variante con cubo, PLANTEAMIENTO §2.8.7). Se etiqueta CUBO_AT. El banco no tenía ningún ejemplo | Revisión de la tanda 1 del lote 01 | Provisional |
| DC-18 | 2026-11-12 | **Caja girada, al revés o acostada:** se etiqueta con su producto y una nota. Si cuenta como cara lo decide el plan (pregunta abierta, §9) | Revisión de la tanda 1 del lote 01 | Provisional |

