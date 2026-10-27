# Guía de anotación — Riel · Plan Victoria

Para quien corrige las fotos en Label Studio. La lista de productos y sus diferencias está en [docs/CATALOGO_PRODUCTOS.md](../../docs/CATALOGO_PRODUCTOS.md); esta guía dice **cómo se marca**.

## Cómo se trabaja una foto

1. Abra la foto. Ya trae una **propuesta** de la máquina (preanotación):
   - cajas amarillas `CARA` donde el detector vio un producto;
   - algunas cajas con producto (`GX`, `N7`…) o grupo (`G:ninos`): cuando el OCR leyó la marca y la variante, o cuando la caja se parece mucho a otras que el OCR sí leyó;
   - polígonos sobre las frases de los rieles, con su tipo y el texto leído.
2. **Nada de la propuesta es verdad**: revise cada caja. Borre las que no son productos (reflejos, precios, carteles) y dibuje las que faltan.
3. Cambie cada `CARA` por su producto. Si no lo distingue con seguridad, use el **grupo** (`G:…`). Si no sabe ni el grupo, `UNK`. **Nunca adivine.**
4. Ajuste los rieles al largo completo de la franja, y dibuje las zonas.
5. Marque los campos de la foto completa y envíe (**Submit**).

Meta: unos 10 minutos por foto OTC. Si una foto toma mucho más, anote en *Notas* por qué.

## Caras (rectángulo)

- **Una caja por cara visible**: la parte frontal de cada empaque que se ve desde el frente. Un producto apilado encima de otro es otra caja.
- La caja abarca **solo la cara frontal**, no el costado ni la sombra.
- Se anotan **todas** las caras de la foto, también las que quedan fuera del riel o son de la competencia: sirven para entrenar el detector y el rechazo de No Haleon. Lo que cuenta para el dictamen lo decide después la zona.
- Un producto de la competencia es `NH`, aunque se parezca a uno Haleon (Dolivium, Dexex, Colgate…).
- Advil Teens, Caltrate y cualquier otro producto Haleon fuera de la lista son `TE`, `CA` u `OH`: **no** son intrusos.
- Cubos de AdviTabs o Gripa Max y el exhibidor de Espalda y Cuello van con su código (`CUBO_AT`, `CUBO_GX`, `EXH_EC`), como una sola caja.

Al seleccionar una caja aparecen sus atributos:

| Atributo | Valores | Cuándo |
|---|---|---|
| Posición | frontal · apilada · parada · fondo | *Apilada*: encima de otra caja. *Parada*: de pie cuando el producto suele ir acostado (Sensodyne, Voltaren). *Fondo*: detrás de la primera fila, visible por encima o por un hueco. Si no marca nada, se toma como frontal |
| Tapada por | precio · gancho · reflejo · otro | Cuando algo tapa el texto que distingue el producto. Una caja tapada se anota igual |

**Reglas de lectura** (CATALOGO DC-4 y DC-6):
- Una palabra de variante **nunca** identifica sola el producto: "MAX" puede ser Advil Max, Advil Gripa Max o Dolivium Max. Exija la marca.
- Rápida Acción (`RA`) y Avanzado x10 (`AV`) se separan por el **título** y la **banda azul** de Avanzado, no por el tamaño.
- Dolex Gripa grande (`GM`) y pequeña (`DG`) solo cambian de tamaño. Si no está seguro, `G:antigripales`.

## Estructura (polígono)

| Etiqueta | Qué se marca |
|---|---|
| `RIEL_HALEON` | La franja promocional completa, de un extremo al otro del mueble. Elija el **tipo de entrepaño** y corrija el texto leído |
| `RIEL_COMPETENCIA` | Rieles de otras marcas (Bayer "Te da más", Colgate "Sensibilidad 2X") |
| `SENALIZACION` | Carteles de la droguería ("OTC", "Analgésicos", "Vitaminas") |
| `ZONA` | El tramo del riel Haleon por el alto del entrepaño que tiene encima. Elija la **sección** (OTC, Cuidado Oral, Today). En Today, el contorno de la base o la tira con sus tarjetas |
| `BASE_TODAY`, `TIRA_TODAY` | La base "Siente la seguridad del #1" y la tira "Nueva imagen" |
| `EXH_PISO` | El exhibidor Haleon de piso o su cabezote |
| `AVISO_MOSTRADOR` | Avisos sueltos, como el de AdviTabs, que **repiten la frase del riel pero no lo son**. La máquina los confunde con rieles: corríjalos |
| `MARCA_AGUA` | La fecha impresa por la cámara |
| `ROSTRO` | Cualquier cara de una persona, también reflejada en el vidrio |

Marque los 4 vértices siguiendo la perspectiva: si el riel se ve inclinado, el polígono también.

## Foto completa

- **Zona:** *Zona Haleon con riel*, *Zona de Today* o *Zona no encontrada*. La máquina propone una; confírmela.
- **Problemas:** movida, reflejos fuertes, de cabeza, captura de pantalla, marca de agua, personas, rejas.
- **Notas:** dudas para revisar con el equipo, por ejemplo un producto que no está en la lista.

## Dónde se equivoca la propuesta

Vistos al revisar la propuesta sobre las fotos de ejemplo (docs/MODELO.md §14):
- **Productos de la competencia de apariencia parecida**, marcados como Haleon:
  - tubos blancos de dermocosmética o farmacia (Asepxia, Nistyn, Acid Mantle, Kin) marcados como **Sensodyne**;
  - cajas blancas de vitaminas marcadas como **Centrum** o **Caltrate**;
  - tubos de Colgate marcados como **Corega**.
- **Advil Gripa Max** (azul) marcado como **AdviTabs**.
- **Avisos de mostrador** de AdviTabs marcados como riel.
- **Rieles** marcados solo sobre su texto, a veces en dos trozos: hay que unirlos y extenderlos al largo completo.

Cuando vea uno de estos errores, corríjalo. Esas correcciones son justo los ejemplos que más enseñan al modelo.

## Doble anotación

El 10 % de las fotos lo anota una segunda persona, sin ver la primera anotación. Mide el acuerdo entre anotadores, que es el techo realista del modelo (docs/MODELO.md §5.4).
