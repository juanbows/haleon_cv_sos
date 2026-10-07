# Identidad visual — App web

**Estado:** Definición · mockup v1
**Última actualización:** 2026-10-02 (alineado con el Plan Victoria)
**Prompt derivado:** [PROMPT_MOCKUP_V1.md](PROMPT_MOCKUP_V1.md) · **Mockup generado:** [mockup-v1.html](mockup-v1.html) (generado con la versión del prompt previa al Plan Victoria)

---

## 1. Hallazgos de marca

### 1.1 Haleon

| Elemento | Hallazgo | Cómo se verificó |
|---|---|---|
| Logo | Wordmark **negro** con **un único elemento verde**: el travesaño de la E | SVG oficial en Wikimedia Commons: 7 trazos `#000000`, 1 trazo `#30EA03` |
| Verde de marca | **`#30EA03`** | Mismo SVG |
| Proporción del logo | **6,42 : 1** | viewBox del SVG (1000 × 155,66) |
| Recurso gráfico | El travesaño verde de la E se reutiliza como banners, divisores, marcos e ilustraciones | LogoLounge |
| Significado del travesaño | Equidad, un camino guiado al bienestar, una meta aspiracional de salud | LogoLounge |
| Nombre | *Hale* (inglés antiguo: "en buena salud") + *Leon* (fuerza) | LogoLounge, logotyp.us |
| Autoría | Creada in-house. Wolff Olins hizo el rebrand de GSK, no el de Haleon | LogoLounge |
| Tipografía | Propietaria, no disponible públicamente | logotyp.us |

> La página oficial de guías de marca de Haleon bloquea el acceso automatizado. Las reglas de co-branding para socios hay que pedirlas directamente (ver §6).

### 1.2 Eficacia

| Elemento | Hallazgo | Cómo se verificó |
|---|---|---|
| Qué es | Firma colombiana de trade marketing con más de 40 años, presencia en Colombia, Ecuador y Perú. Ejecución en punto de venta, inteligencia comercial, analítica, experiencias *phygital*, IA | eficacia.com.co |
| Logo | Degradado **`#1E5DA1` → `#13B8EC`** (azul a cian) | SVG del logo en su sitio: 4 paradas de cada color |
| Proporción del logo | **4,02 : 1** | viewBox del SVG (177 × 44) |
| Colores web | Cian `#34BCDE` (color dominante del sitio, 20 usos), navy `#253A66` | CSS del sitio. El resto de colores del CSS son presets por defecto de WordPress |

---

## 2. Roles de color

La paleta no mezcla dos marcas al azar: **a cada marca le toca un significado** dentro del producto.

| Rol | Color | Por qué |
|---|---|---|
| **La verdad de la marca** — en objetivo, Haleon, activo, rieles | Verde Haleon `#30EA03` | Es la marca auditada. Se usa escaso, como en su logo: una sola barra |
| **El ojo de la máquina** — detecciones, escaneo, vista de visión artificial | Degradado Eficacia `#1E5DA1 → #13B8EC` | Eficacia opera el análisis. Su color es literalmente el de la mirada del sistema |
| Estructura | Tinta casi negra `#0B0D0B` + papel `#F6F7F3` | Deriva del negro del logo Haleon. Neutro para que los empaques en las fotos se vean con su color real |
| Intruso | Coral `#FF4D2E` | Alerta, siempre acompañada de forma (contorno punteado animado), nunca solo color |
| Bajo objetivo | Ámbar `#FFB020` | Advertencia |
| Ausencia o incertidumbre | Tramado a 45° | Huecos y productos no identificables. Sin color: la ausencia no tiene marca |

### 2.1 Contraste medido (WCAG)

| Color | Sobre papel | Sobre tinta | Uso permitido |
|---|---|---|---|
| Verde Haleon `#30EA03` | **1,51 : 1** ❌ | **11,98 : 1** ✅ | Relleno o barra en claro, con texto tinta encima. Texto solo en oscuro |
| Verde texto `#1D7A0C` | 5,08 : 1 ✅ | — | Texto verde sobre fondo claro |
| Cian Eficacia `#13B8EC` | 2,15 : 1 ❌ | 8,45 : 1 ✅ | Trazos y rellenos en oscuro |
| Azul Eficacia `#1E5DA1` | 6,22 : 1 ✅ | 2,91 : 1 ❌ | Texto y capa de máquina en claro |
| Coral `#FF4D2E` | 3,07 : 1 | 5,90 : 1 | Relleno con **texto tinta** (blanco falla: 3,31 : 1) |
| Coral texto `#C2330F` | 5,17 : 1 ✅ | — | Texto de alerta en claro |
| Ámbar texto `#9A5B00` | 5,04 : 1 ✅ | — | Texto de advertencia en claro |
| Gris `#646B64` | 5,10 : 1 ✅ | — | Texto secundario |

**Consecuencia de diseño:** los dos colores de marca son muy luminosos y **no sirven como texto sobre fondo claro**. Por eso funcionan como barras, rellenos y trazos, y el área de análisis de fotos es oscura.

---

## 3. Tipografía

| Uso | Fuente | Razón |
|---|---|---|
| Display y cifras grandes | **Archivo**, eje de ancho en 125 (Expanded), peso 700–800 | La tipografía de Haleon es propietaria. Archivo tiene eje de ancho: la versión expandida refuerza la horizontalidad del concepto |
| Interfaz y cuerpo | **Archivo**, ancho 100, peso 400–600 | Misma familia, sin mezclar estilos |
| Datos de máquina | **JetBrains Mono** | Confianza, coordenadas, cm, códigos. Distingue lo que "dice la máquina" de lo que dice la interfaz |

Formato numérico es-CO: coma decimal, punto de miles (`26,3 %`, `1.248`).

---

## 4. Concepto: "La página es una góndola"

Tres cosas del proyecto son la misma forma, una barra horizontal:

1. El logo de Haleon: su único elemento de color es el **travesaño horizontal de la E**.
2. La góndola: su elemento estructural es el **riel promocional** bajo cada entrepaño, que además es el ancla de todo el pipeline de visión (ver [PLANTEAMIENTO.md](../PLANTEAMIENTO.md) §2.4).
3. El dato: el cumplimiento se lee **entrepaño por entrepaño, de izquierda a derecha**, y las categorías del Plan Victoria son literalmente un número de entrepaños (Diamante 5, Oro 4, Plata 3, Bronce 2).

De ahí salen los principios del estilo:

| Principio | En la interfaz |
|---|---|
| **El travesaño** | Toda métrica es una barra horizontal. Encabezados apoyados en un riel fino. Ítem activo marcado con una barra verde corta. El puntaje de exhibición es una barra de 0 a 50 que se llena. Cada categoría se dibuja como su número de entrepaños |
| **La retícula de góndola** | Guías verticales tenues como montantes. Contenido apilado en "entrepaños" separados por líneas, no tarjetas flotando con sombra |
| **Dos ojos** | Vista humana (foto a color) y vista máquina (dither cian con detecciones) |
| **El cuarto oscuro** | La app es clara, pero el espacio de análisis de fotos es siempre oscuro, como una mesa de luz |
| **IA honesta** | Confianza visible, incertidumbre tramada, alertas como cola de verificación con evidencia. *Verificar, no alarmar* — consecuencia directa del colapso de precisión de §2.7.5 del planteamiento |

### Nombre de trabajo: "Riel"

Provisional. Se eligió porque el riel es el ancla física del pipeline y es la misma forma que el travesaño de Haleon. Corto y en español. Reemplazable sin afectar el sistema visual.

---

## 5. Cult UI

Librería de componentes animados compatible con shadcn/ui, construida con Tailwind CSS y Motion. Licencia MIT. Más de 80 componentes en el registro del repositorio `nolly-studio/cult-ui`.

Componentes seleccionados y su función en el producto:

| Componente | Función |
|---|---|
| `dynamic-island` | Estado global del pipeline de análisis |
| `dither-image` | Vista máquina de la foto (dither Bayer en CSS, sin costo de JS) |
| `grid-beam`, `canvas-fractal-grid` | Fondo reactivo de la zona de carga |
| `border-beam-button` | Acción principal y obturador móvil |
| `direction-aware-tabs` | Vistas humana / máquina / diferencias y entrepaños |
| `toolbar-expandable` | Barra de herramientas del lienzo |
| `animated-number` | KPIs y porcentajes |
| `texture-card` | Tarjetas de KPI con grano de papel |
| `cutout-card` | Evidencia de alerta: el recorte "sacado" del anaquel |
| `family-drawer` | Flujo de verificación en pasos |
| `side-panel`, `floating-panel` | Cola de alertas y filtros |
| `typewriter`, `text-animate` | Resumen de la tienda en una línea |
| `pixel-heading-word` | Revelado de la categoría |
| `terminal-animation` | Log del procesamiento |
| `loading-carousel` | Progreso de carga por lotes |
| `lightboard` | Ticker LED opcional en el panorama |
| `onboarding`, `intro-disclosure` | Guía del protocolo de captura |
| `hero-dithering` | Pantalla de acceso |
| `stripe-bg-guides`, `texture-overlay`, `edge-blur` | Retícula de góndola, grano, bordes de scroll |

---

## 6. Pendientes

- [x] ~~Confirmar el nombre del producto~~ → en pantalla se usa **Plan Victoria** con la frase **"Cada cara cuenta."** (2026-10-06). "Riel" queda como nombre interno
- [ ] Obtener los logos oficiales en SVG, versión positiva y negativa, de Haleon y Eficacia
- [ ] Obtener las reglas de co-branding de Haleon para socios (área de resguardo, fondos permitidos, orden del lockup)
- [ ] Confirmar si Haleon exige su tipografía corporativa en herramientas de socios
- [x] Categorías: son las del Plan Victoria — **Diamante, Oro, Plata, Bronce** — y son de inscripción, no las calcula el sistema (ver [PLANTEAMIENTO.md](../PLANTEAMIENTO.md) §2.8)
- [ ] Fórmula del puntaje de exhibición sobre 50 (pendiente con Haleon; los valores del mockup son ilustrativos)
- [ ] Alinear o no con la identidad gráfica del Plan Victoria (verde neón, "La Tienda Perfecta", medallas metálicas). Decisión actual: el producto usa la identidad Haleon × Eficacia y representa los niveles con el glifo de entrepaños, no con medallas

---

## Fuentes

- LogoLounge — GSK Introduces Haleon: https://www.logolounge.com/news/gskintroduceshaleon
- logotyp.us — Haleon Logo, History, Meaning & Brand Colors: https://logotyp.us/logo/haleon/
- Wikimedia Commons — File:Haleon.svg: https://commons.wikimedia.org/wiki/File:Haleon.svg
- Haleon — Trade Mark and Brand Guidelines: https://www.haleon.com/trademark-and-brand-guidelines
- Eficacia — Sitio oficial: https://eficacia.com.co/
- Eficacia — Acerca de: https://eficacia.com.co/acerca-de-eficacia/
- Cult UI: https://www.cult-ui.com/
- Cult UI — repositorio: https://github.com/nolly-studio/cult-ui
