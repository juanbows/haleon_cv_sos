# Captura guiada: la cámara que ayuda a tomar la foto

**Versión:** 1.2 · **Fecha:** 2026-11-17 · **Estado:** fase 1 construida en la app (rama `frontend`); fase 2 espera el detector de rieles (E4).

Este documento describe el asistente de cámara de la app: qué mide mientras el equipo de campo encuadra la góndola, cómo lo mide, con qué umbrales y de dónde salen, qué límites pone el navegador del teléfono y qué falta para la fase 2. Complementa el protocolo de captura de [MODELO.md](MODELO.md) §2.5, que sigue vigente.

---

## 0. Resumen

- **El problema.** Hoy la foto se revisa cuando ya llegó al grupo de WhatsApp y se cargó en la app. Si salió movida, torcida, con reflejos o sin el riel completo, hay que pedirla otra vez y, a veces, volver a la droguería. En el lote de octubre: 2 movidas de 36, unas 6 con ángulo fuerte, unas 15 detrás de vidrio con reflejos ([MODELO.md](MODELO.md) §2.1 y §2.3).
- **La idea.** Que la cámara diga **mientras se encuadra** si el teléfono está derecho, de frente, quieto, enfocado y con buena luz. Y que revise cada foto **apenas se toma**, antes de salir del punto de venta.
- **Fase 1 (construida, sin modelo).** Recuadro con guías de riel; nivel con línea de horizonte; indicadores en vivo de nivel, de frente, quieto, nitidez y luz; revisión de cada foto (resolución, nitidez, luz, nivel y ángulo al disparar); nombre estándar y descarga para enviarla por WhatsApp como documento.
- **Fase 2 (con el detector de rieles, E4).** Marcar los rieles en pantalla, comprobar que estén todos los de la ficha y completos de borde a borde, medir si la foto es frontal por la convergencia de los rieles y si la distancia permite leer las cajas.
- **Los productos no se identifican en vivo:** es pesado para un teléfono y no ayuda a encuadrar. Se identifican después de subir la foto.
- **La nitidez se calibró con fotos reales.** La medida clásica (varianza del laplaciano) no detecta las fotos movidas. Se usa una **nitidez direccional**: con un umbral de 100 pasa el 97 % de las originales y no pasa ninguna de las versiones desenfocadas o movidas (§4.1).
- **El límite real es la calidad de la foto.** En Android (Chrome) la app toma la foto a resolución completa. En iPhone el navegador solo entrega el cuadro del video (≈ 2 MP en 1080p): la revisión lo marca y ofrece la cámara del teléfono (§3).

---

## 1. Para qué

| Hoy | Con la captura guiada |
|---|---|
| La validación ocurre **al cargar**, en lote, horas o días después de la visita | La validación ocurre **en el momento**, frente a la góndola |
| Una foto movida o torcida se pide de nuevo por el grupo | Se repite en el acto, con la indicación de qué corregir |
| El auditor de campo no sabe si la foto sirve hasta que alguien la revisa | Ve en verde cuándo tomarla y una revisión de cada foto |
| El nombre del archivo es el de la cámara (`20261005_113054.jpg`) y la droguería se reconstruye con el mensaje del grupo | La foto sale con el **nombre estándar**, que lleva la droguería, su ficha y la sección (`web/src/domain/nombre-foto.ts`) |

Lo que la captura guiada **no** hace: no identifica productos ni decide si la droguería cumple. Solo mejora la evidencia que entra al sistema. Es la mitigación barata de varias fallas de [MODELO.md](MODELO.md) §2.3: movidas, ángulo y gran angular, reflejos.

---

## 2. Qué se mide

| Parámetro | Pregunta | Cómo se mide | Fuente | Fase |
|---|---|---|---|---|
| **Nivel** | ¿Está derecho? | Ángulo de la gravedad en el plano de la pantalla | Acelerómetro | 1 |
| **De frente** | ¿El teléfono está parado, paralelo a la góndola? | Ángulo entre la gravedad y el plano de la pantalla | Acelerómetro | 1 |
| **Quieto** | ¿Se está moviendo? | Velocidad de giro | Giroscopio | 1 |
| **Nitidez** | ¿Está enfocada y sin movimiento? | Nitidez direccional en 9 bloques centrales | Imagen | 1 |
| **Luz y reflejos** | ¿Hay luz suficiente? ¿Hay zonas quemadas? | Luminancia media y porcentaje de píxeles quemados | Imagen | 1 |
| **Resolución** | ¿Alcanza para leer la variante? | Megapíxeles de la foto | Foto | 1 |
| **Recuadro y guías** | ¿Dónde deben caer los rieles? | Marco fijo y una guía por entrepaño de la sección | Ficha | 1 |
| **Rieles** | ¿Están todos los de la ficha, completos y centrados? | Detector de rieles | Modelo E4 | 2 |
| **Frontal por la imagen** | ¿Los rieles se ven paralelos o convergen? | Ángulo entre los rieles detectados | Modelo E4 | 2 |
| **Distancia** | ¿Hay que acercarse? | Alto aparente del riel frente al mínimo para leer cajas | Modelo E4 | 2 |

Los sensores dicen cómo está el **teléfono**, no cómo está la **góndola**: un teléfono derecho frente a una góndola en esquina igual saca la góndola en perspectiva. Por eso la frontalidad por la imagen (fase 2) completa a la de los sensores.

---

## 3. Lo que permite el navegador del teléfono

La app es una web, no una app nativa. Eso evita instalar nada, pero pone condiciones:

| Tema | Android (Chrome) | iPhone (Safari) | Computador |
|---|---|---|---|
| Video en vivo de la cámara trasera | Sí | Sí | Cámara web |
| **Foto a resolución completa** desde la app | **Sí** (`ImageCapture.takePhoto`) | **No**: solo el cuadro del video | No |
| Sensores de movimiento | Sí, sin permiso | Sí, **con permiso**, pedido dentro de un toque | Normalmente no hay |
| Cámara del teléfono (app nativa) desde la web | Sí (`<input capture>`) | Sí | Selector de archivos |

**Conexión segura.** El navegador solo da la cámara en vivo con **HTTPS** o en `localhost`. Desplegada en Vercel no hay problema. Para probar en el celular contra el equipo de desarrollo hay que servir con HTTPS (§8). Sin HTTPS la app lo dice y ofrece la cámara del teléfono, que funciona igual.

**El teléfono de campo.** **Confirmado por el usuario (2026-11-17): el equipo usa Android.** Las fotos de octubre son de un Samsung Galaxy A05, de gama de entrada ([MODELO.md](MODELO.md) §2.1). Con Chrome, la app toma la foto completa. El caso de iPhone queda cubierto por si acaso: la foto en vivo saldría del video, de unos 2 MP en 1080p, y la revisión la marca en rojo ("Muy baja resolución: usa la cámara del teléfono").

**Por qué la cámara del teléfono sigue disponible.** Es el camino de máxima calidad en cualquier teléfono, con EXIF completo. La app la abre desde el botón "Cámara del teléfono" y revisa la foto igual: resolución, nitidez y luz. Lo único que no puede medir es el nivel al disparar, porque la toma ocurre fuera de la app.

**HEIC.** Algunos iPhone y Samsung guardan en HEIC. Chrome no lo lee: la revisión muestra "Ilegible" y pide JPG. Es la misma regla de la validación al cargar.

---

## 4. Las medidas y sus umbrales

Todo se calcula en el teléfono, sin enviar nada. Las fórmulas están en `web/src/lib/captura/calidad.ts`; la lectura de píxeles, en `analizar.ts`; los sensores, en `sensores.ts`. La calibración está en `ml/captura/calibrar_calidad.py`, que usa **las mismas fórmulas** sobre las fotos de `mock de fotos/`.

### 4.1 Nitidez

**Escala.** La imagen se lleva a **1080 px de lado corto**, lo que entrega el video del teléfono, y se miden **3 × 3 bloques de 256 px** del centro: paso = (lado − 256) / 4 y bloques en los pasos 1, 2 y 3. Se usa la **mediana** de los 9 bloques, para que una pared lisa o una franja vacía no hundan la medida. En vivo solo se copian esos 9 bloques, no la imagen entera: 4 medidas por segundo caben en un teléfono de gama media.

**Por qué no el laplaciano.** La varianza del laplaciano es la medida clásica de enfoque. Separa bien el desenfoque, pero **no la foto movida**: una sacudida horizontal borra los bordes verticales y deja intactos los horizontales, y el laplaciano los suma. Se probó en las 34 originales del teléfono de campo (sin la captura de pantalla ni la foto de la app de sello), más versiones desenfocadas (gaussiano de σ = 1, 2 y 3 px) y movidas (5, 9 y 15 px en horizontal, 9 en vertical y 9 en diagonal):

| Variante | Laplaciano: mediana | Laplaciano: mín | **Direccional: mediana** | **Direccional: máx** |
|---|---|---|---|---|
| Original | 2.130 | 680 | **698** | 1.776 |
| Desenfocada σ = 1 | 107 | 45 | 37 | 90 |
| Desenfocada σ = 2 | 9 | 4 | 3 | 7 |
| Movida 5 px | 624 | 121 | 32 | 69 |
| Movida 9 px | 464 | 70 | 10 | 21 |
| Movida 15 px | 367 | 52 | 4 | 7 |
| Movida 9 px vertical | 366 | 21 | 11 | 28 |
| Movida 9 px diagonal | 117 | 24 | 30 | 72 |

Con el laplaciano, una foto movida 9 px (464) puntúa casi como una original (680 la peor). **La nitidez direccional** toma, en cada bloque, la **menor** de las varianzas de la segunda derivada horizontal y vertical: si la foto está movida en cualquier dirección, una de las dos cae.

| Umbral de nitidez direccional | Originales que pasan | Desenfocadas σ = 1 | Movidas 5 px | Movidas 9 px (cualquier dirección) |
|---|---|---|---|---|
| ≥ 40 | 97,1 % | 41,2 % | 26,5 % | 0–29 % |
| ≥ 60 | 97,1 % | 5,9 % | 2,9 % | 0–6 % |
| **≥ 100** | **97,1 %** | **0 %** | **0 %** | **0 %** |
| ≥ 200 | 94,1 % | 0 % | 0 % | 0 % |

**La única original que no pasa es la foto movida conocida** (`20261006_082435`, 32,4; la que concentró un error de Centrum en E1, [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §4). La siguiente más baja tiene 152. Umbrales de la **foto**:

| Nitidez direccional | Estado | Mensaje |
|---|---|---|
| ≥ 200 | Bien | Nítida |
| 100 – 200 | Aviso | Algo suave: amplíala y revisa que se lea la variante |
| < 100 | Falla | Movida o desenfocada: repítela |

**En vivo** no se usan esos números: el video del teléfono pasa por el procesamiento de video de la cámara y suele ser más suave que una foto reducida a la misma escala. El indicador es **relativo**: compara cada medida con la mejor de los últimos segundos (la memoria cae a la mitad en unos 6 s). Está bien si llega al 60 % de esa mejor medida, en aviso entre 35 % y 60 %, y en falla por debajo, o si la medida no llega a 10 (desenfoque evidente a cualquier escala). Así detecta el momento en que el teléfono se mueve o pierde el foco, sin depender de la escala del video de cada teléfono. **Pendiente:** medir en el A05 la nitidez del video frente a la de la foto y, si es estable, pasar a umbrales absolutos.

### 4.2 Sensores: nivel, de frente y quieto

El acelerómetro entrega la gravedad en los ejes del teléfono (x a la derecha, y hacia arriba de la pantalla, z hacia quien la mira).

- **Nivel** = ángulo de (x, y) respecto al eje más cercano, en múltiplos de 90°. Sirve con el teléfono en vertical o en horizontal, y no depende del signo de cada sistema (iOS invierte los ejes respecto a Android). Con signo, rotar una línea ese ángulo dibuja el **horizonte verdadero**: es la línea blanca del visor, que se vuelve verde al alinearse.
- **De frente** = ángulo entre la gravedad y el plano de la pantalla, atan2(|z|, √(x² + y²)). Es 0° con el teléfono parado y 90° acostado.
- **Quieto** = módulo de la velocidad de giro del giroscopio (°/s).

Las lecturas se suavizan (promedio exponencial, factor 0,2) y la pantalla se refresca unas 7 veces por segundo.

| Indicador | Bien | Aviso | Falla | De dónde sale |
|---|---|---|---|---|
| Nivel | ≤ 2° | ≤ 5° | > 5° | Provisional. 2° es lo que una persona nota a simple vista en un riel largo |
| De frente | ≤ 5° | ≤ 12° | > 12° | Provisional. El protocolo pide el teléfono parado y a media altura (MODELO §2.5); para los entrepaños altos se tolera algo de inclinación |
| Quieto | ≤ 8 °/s | ≤ 20 °/s | > 20 °/s | Provisional. Una mano quieta queda por debajo de unos pocos grados por segundo |

**Pendiente:** registrar estas medidas en la campaña de fotos y ajustar los umbrales con lo que pasa de verdad en campo.

### 4.3 Luz y reflejos

Con la imagen a 270 px de lado corto: luminancia media (Rec. 601, 0–255) y porcentaje de píxeles quemados (≥ 250). En las originales de octubre, la luz media va de 108 a 165 y los quemados llegan como máximo a 2,7 %.

| Medida | Aviso | Falla |
|---|---|---|
| Luz media | < 90 (poca luz) o > 210 (demasiado clara) | < 60 (muy oscura) |
| Píxeles quemados | ≥ 3 % (algunos reflejos) | ≥ 8 % (reflejos que tapan texto) |

Los reflejos importan sobre todo en las vitrinas con vidrio. El mensaje pide moverse un poco o abrir la vitrina, como dice el protocolo.

### 4.4 Resolución

La misma regla que la validación al cargar (`web/src/lib/validar-foto.ts`): bien desde 8 MP, aviso entre 3 y 8 MP, falla por debajo de 3 MP. El teléfono de campo saca 9,4 o 12,5 MP.

---

## 5. Cómo funciona en la app (fase 1)

Ruta: **`/captura`** (menú "Captura guiada").

1. **Guía** en 3 pasos: góndola completa y de frente; riel de borde a borde; "la cámara te ayuda". El botón "Abrir cámara" pide la cámara y, en iPhone, los sensores, dentro del mismo toque.
2. **Visor**:
   - el video en vivo a pantalla completa;
   - el recuadro, con una guía por entrepaño de la sección: tantas como entrepaños tenga la ficha en OTC, una en Cuidado Oral y ninguna en Today y Contexto;
   - la línea de nivel;
   - arriba, los indicadores (verde, amarillo o rojo; gris si no hay sensor);
   - debajo, **una sola indicación**: la más importante, en este orden: de frente, nivel, quieto, nitidez y luz. Si todo está bien: "Todo en orden: toma la foto". El recuadro y el botón se ponen verdes;
   - selector de sección (OTC, Cuidado Oral, Today, Contexto), botón "Cámara del teléfono" y acceso a las fotos tomadas.
3. **Revisión** de cada foto, en una hoja que sube desde abajo:
   - la foto, con "Ampliar";
   - resolución, nitidez y luz, medidas sobre la foto real;
   - nivel y ángulo en el momento del disparo;
   - rieles, pendiente de la fase 2;
   - el recordatorio de legibilidad: si no se lee la variante (Forte, Max, Ultra), no sirve.

   Si hay una falla, el botón principal pasa a "Repetir" y el otro dice "Usar igual".
4. **Lista**:
   - las fotos aceptadas, con su **nombre estándar** y botón de descarga;
   - "Descargar todas";
   - la instrucción de enviarlas al grupo como Documento.

### 5.1 Decisiones de diseño

- **Avisa, no bloquea.** El auditor puede usar una foto con fallas: hay casos legítimos (una vitrina que no se abre, una góndola en esquina). La foto queda marcada "con fallas" en la lista.
- **Una indicación a la vez.** Seis chips en rojo no dicen qué hacer; una frase sí.
- **Sin flash.** La foto completa se pide con el flash apagado cuando el teléfono lo permite: los empaques brillan y tapan el texto.
- **El nombre estándar se asigna al aceptar**, con el consecutivo por sección. La fecha es la del disparo; con la cámara del teléfono, la del EXIF.
- **Datos de demostración.** La pantalla usa la droguería de ejemplo y su ficha. Cuando la app lea las fichas reales de Supabase, la droguería se elegirá al empezar y su ficha decidirá las guías y el nombre.

### 5.2 Dos usos de las fotos (2026-11-17)

El usuario aclaró que las fotos cumplen dos papeles, con flujos distintos:

| | **Entrenamiento** | **Seguimiento mensual** |
|---|---|---|
| Quién toma la foto | El equipo de campo | Un **analista** |
| Cuántas | Muchas, de droguerías del programa y de fuera | **Una por droguería al mes** |
| Cómo llega | Grupo de WhatsApp **como documento**; el usuario la descarga | **En la web**: la toma en el punto con la captura guiada o la **carga** desde el equipo |
| Para qué | Anotar y entrenar el modelo (equipo con GPU) | Medir el Plan Victoria de esa droguería y ese mes |
| Dónde termina | `datos/`, renombrada con el nombre estándar (`ml/nombre_foto.py renombrar`) | La medición de la droguería y el mes, con su ficha confirmada |

Consecuencias para la app (construidas en Nueva medición, §5.4):
- **Seguimiento: la foto no pasa por WhatsApp.** Tomada o cargada, entra directo a la medición. La descarga con nombre estándar (§5.3) queda para el equipo de entrenamiento, si usa la captura guiada.
- **La captura guiada y la carga de fotos son dos puertas a la misma medición.** Ambas parten de la droguería y el mes, con la ficha obligatoria confirmada, y aplican la misma revisión: resolución, nitidez y luz. La captura guiada agrega lo que solo se puede medir en el momento: nivel, ángulo y movimiento.
- **El volumen es pequeño:** 11 fotos al mes con las droguerías actuales. Sostiene la inferencia en CPU (ARQUITECTURA_DATOS §2).

### 5.3 Qué cambia para el equipo de campo

**Para el entrenamiento, nada del envío.** Si el equipo usa la captura guiada, la foto se descarga con el nombre estándar y se sigue enviando al grupo de WhatsApp como **Documento**, que es lo que conserva el original. No se ofrece "Compartir": en Android, compartir una imagen con WhatsApp la manda como foto comprimida.

Lo que cambia es que se toma desde la app y no desde la cámara. El seguimiento mensual del analista no usa este camino: va directo a la medición (§5.2). Guardarla en Supabase depende de la fase D1 de [ARQUITECTURA_DATOS.md](ARQUITECTURA_DATOS.md).

### 5.4 Nueva medición: el seguimiento del analista (2026-11-17)

La pantalla `/mediciones/nueva` es la entrada del seguimiento mensual. Está ordenada en tres pasos:

1. **Droguería y ficha del mes (obligatoria).**
   - Se elige la droguería y el mes: el mes en curso o uno de los dos anteriores.
   - La ficha trae categoría, entrepaños OTC, región, cubo y mueble, todos editables. Bronce fuerza "sin cubo", y si no hay planograma para el mueble lo avisa.
   - El analista la revisa y pulsa **Confirmar ficha**. Hasta entonces no se pueden agregar fotos ni analizar.
   - Confirmada, la ficha queda en un resumen de una línea, con "Cambiar la ficha". Cambiar cualquier campo pide confirmarla de nuevo.
   - Con fotos agregadas no se puede cambiar de droguería ni de mes, para que los nombres no queden con la ficha equivocada.
2. **Fotos por sección.**
   - Unos chips muestran la cobertura: OTC, Cuidado Oral y Today, con "falta" o el número de fotos válidas.
   - Hay dos puertas:
     - **Tomar foto en el punto** abre la captura guiada dentro de la misma pantalla, en modo medición: arranca en la cámara, en la primera sección que falta, y cada foto aceptada pasa a la medición, sin descargas.
     - **Cargar fotos** abre el selector de archivos; también se pueden soltar.
   - Cada foto válida lleva una **sección obligatoria**: viene puesta si se tomó en el punto y se elige si se cargó.
   - Con la ficha confirmada y la sección elegida, la foto muestra su **nombre estándar**. El consecutivo cuenta por sección.
3. **Análisis.**
   - El botón dice lo que falta: confirmar la ficha, agregar una foto válida o elegir la sección de N fotos.
   - Si falta alguna sección del plan, avisa que quedará sin medir, pero no bloquea.

**La misma revisión para las dos puertas.** La carga (`web/src/lib/validar-foto.ts`) ahora mide también nitidez y luz, con las fórmulas y umbrales de §4. La foto tomada en el punto trae además el nivel y el ángulo del disparo, y se marca "Tomada en el punto". En ambas se revisa la fecha frente al mes de medición.

**Sin cuentas, todo queda en el navegador.** En la rama `frontend` la app no tiene cuentas (`CON_CUENTAS = false`), así que la confirmación de la ficha y las fotos no se guardan en Supabase. Cuando se guarden (fase D1):
- la confirmación irá a `api.registrar_ficha`;
- las fotos irán a `captura.foto`, con su sección y su nombre estándar, que la base exige.

Las dos piezas están en las migraciones pendientes de commit.

---

## 6. Fase 2: los rieles en vivo

**Qué agrega:**
- **Rieles detectados frente a la ficha:** "veo 4 de 5 rieles". Si falta uno, dice cuál, por el tipo de riel leído.
- **Riel completo de borde a borde:** que ninguno toque el borde de la imagen.
- **Centrado:** el centro de los rieles cerca del centro del recuadro.
- **Frontal por la imagen:** que los rieles detectados sean paralelos. Si convergen, la góndola está en perspectiva aunque el teléfono esté derecho.
- **Distancia:** el alto aparente del riel indica la escala. Si las cajas van a quedar por debajo de los ~18 px/cm donde todavía se lee la variante ([MODELO.md](MODELO.md) §2.2), dice "acércate".

**Cómo:**
- El detector de rieles de E4 ([PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §7) exportado a ONNX y corrido en el navegador con ONNX Runtime Web, con WebGPU donde exista y WebAssembly donde no.
- Con una entrada de 320–480 px y un modelo pequeño se esperan varias detecciones por segundo en un teléfono de gama media. Hay que medirlo en el A05 antes de prometerlo.
- La licencia del detector debe permitir el uso comercial: la investigación recomienda RF-DETR (Apache 2.0) frente a YOLO (AGPL), [INVESTIGACION_MODELO.md](INVESTIGACION_MODELO.md).

**De qué depende:** la campaña de fotos con el protocolo, la anotación de rieles y el entrenamiento de E4 en el equipo con GPU. Es la hoja de ruta de [PRUEBAS_MODELO.md](PRUEBAS_MODELO.md) §7.

**Atajo exploratorio, sin modelo:** buscar la franja del riel por color. Los rieles Haleon tienen colores de marca y forma de franja horizontal larga. Es frágil con la luz de cada droguería y con los rieles de la competencia ([MODELO.md](MODELO.md) §2.3), así que solo valdría como pista mientras llega E4, y habría que probarlo con las fotos de la campaña.

---

## 7. Preguntas abiertas

- [x] ~~¿Qué teléfonos usa el equipo de campo?~~ → **Android** (usuario, 2026-11-17): la foto en vivo sale a resolución completa.
- [x] ~~¿Se sigue enviando por WhatsApp o se sube desde la app?~~ → **las dos cosas, para usos distintos** (usuario, 2026-11-17): WhatsApp para las fotos de entrenamiento; la web para el seguimiento mensual del analista (§5.2).
- [x] ~~"Una foto por droguería" en el seguimiento: ¿solo OTC o una por sección?~~ → **por sección**, pocas: son las que usa el analista para rectificar el cumplimiento (usuario, 2026-11-17). Así quedó Nueva medición (§5.4).
- [ ] **Calibrar en el A05:** umbrales en vivo de nitidez, nivel, de frente y quieto, con las medidas registradas en la campaña.
- [ ] **¿Guardar las medidas de cada foto?** Sirven para la analítica de "calidad de captura por usuario" ([MODELO.md](MODELO.md) §8) y como chequeo en el servidor (`captura.foto_chequeo`).
- [ ] **¿Bloquear el disparo** cuando algo está en rojo? Hoy solo avisa (§5.1).

---

## 8. Cómo probarlo

**Sin teléfono:**
- `npm run probar:captura` (con `npm run dev` corriendo, desde `web/`) abre Chromium con una **cámara falsa**: un video hecho con una foto real de góndola.
- Simula los sensores con eventos `devicemotion` y recorre el flujo completo:
  - derecho, torcido 8°, inclinado 20° y moviéndose;
  - foto en vivo, revisión, nombre estándar y lista;
  - foto desde la "cámara del teléfono" con una original de 9,4 MP;
  - video desenfocado.
- Las capturas quedan en `web/.pruebas/captura/`.
- Los videos se rehacen con `ml/.venv/bin/python ml/captura/videos_prueba.py`.

Resultado del 2026-11-17, sin errores de consola:

| Paso | Lo que mostró |
|---|---|
| Derecho | Todo en verde; "Todo en orden: toma la foto" |
| Torcido 8° | Nivel en rojo; "Endereza el teléfono: alinea la línea blanca con la verde" |
| Inclinado 20° | "Pon el teléfono parado, paralelo a la góndola, a media altura" |
| Moviéndose (45 °/s) | "Quédate quieto un momento" |
| Video desenfocado | "Espera a que enfoque o toca la pantalla"; la foto, nitidez 4 → falla |
| Cámara del teléfono (original) | 9,4 MP y nitidez 1.306 → bien; nivel "no se midió" |
| Nombre | `pv_san-rafael_diamante_resto_cubo-advitabs_gondola_otc_AAAAMMDD-HHMM_1.jpg`, válido |
| Nueva medición, sin ficha | Botón "Confirma la ficha del mes"; "Tomar foto en el punto" y "Cargar fotos" bloqueados |
| Nueva medición, foto cargada | "Elige la sección de 1 foto"; con OTC elegida, nombre estándar válido |
| Nueva medición, foto en el punto | La captura abre en Cuidado Oral, la primera sección que falta; la foto vuelve a la medición marcada "Tomada en el punto" |
| Nueva medición, al final | "Analizar 1 foto válida", con el aviso de las secciones sin foto |

La cámara falsa de Chromium entrega una foto de 2,1 MP, así que la revisión de la foto en vivo marca "muy baja resolución" y, en Nueva medición, esa foto no cuenta. En un Android real, `takePhoto` usa la resolución del sensor.

**En un teléfono:** hace falta HTTPS (§3). Hay tres opciones:
- un despliegue de prueba en Vercel;
- `next dev --experimental-https`, que genera un certificado propio y hace que el teléfono avise que no es de confianza;
- `tailscale serve`, si el teléfono está en la misma red de Tailscale.

**Calibración:** `ml/.venv/bin/python ml/captura/calibrar_calidad.py` rehace la tabla de §4.1 y deja el detalle por foto en `ml/.salidas/captura/calibracion.csv`.

---

## 9. Archivos

| Archivo | Qué hace |
|---|---|
| `web/src/app/(oscuro)/captura/page.tsx` | Página; pasa la droguería de ejemplo y su planograma |
| `web/src/components/captura/captura-guiada.tsx` | `PantallaCaptura` (guía, revisión, lista; modo entrenamiento con descargas o modo medición) y la página `/captura` |
| `web/src/components/medicion/nueva-medicion.tsx` | Nueva medición: ficha obligatoria, fotos por sección, las dos puertas y el análisis |
| `web/src/lib/validar-foto.ts` | Revisión de las fotos cargadas: resolución, nitidez, luz, EXIF y fecha |
| `web/src/components/captura/visor-camara.tsx` | Video, recuadro, guías, nivel, indicadores y controles; nitidez y luz en vivo |
| `web/src/lib/captura/calidad.ts` | Medidas y umbrales (funciones puras) |
| `web/src/lib/captura/analizar.ts` | Lee los píxeles de un cuadro o de una foto a la escala de la calibración |
| `web/src/lib/captura/sensores.ts` | Acelerómetro y giroscopio, con el permiso de iPhone |
| `web/src/lib/captura/camara.ts` | Cámara trasera, foto completa con `ImageCapture` o cuadro del video |
| `web/src/domain/nombre-foto.ts` | Nombre estándar de las fotos |
| `web/scripts/probar-captura.mjs` | Prueba con cámara falsa y sensores simulados |
| `ml/captura/calibrar_calidad.py` | Calibración de nitidez y luz con las fotos reales |
| `ml/captura/videos_prueba.py` | Videos de la cámara falsa |
