# Mockup v1 — "Riel" · Shelf intelligence for Haleon × Eficacia

## 0. Role and deliverable

You are a senior product designer specialized in data-dense B2B tools and computer-vision products. Design a high-fidelity web app mockup: five desktop frames at 1440 × 1024 and one mobile frame at 390 × 844, plus a small style-guide frame.

- **All interface copy in Spanish (Colombia).** Number format es-CO: decimal comma, thousands dot → `26,3 %`, `1.248`.
- Design with a shadcn/ui + Tailwind CSS + Motion mindset. Component names in backticks are real **Cult UI** components; use them where indicated.
- This must NOT look like a generic SaaS dashboard. Section 2 explains the concept that makes it specific.

---

## 1. What the product does

"Riel" (working name) audits the shelf execution of **Plan Victoria**, Haleon's loyalty program for independent pharmacies in Colombia. Eficacia's field team photographs each pharmacy's shelves (*góndolas*) every month. Haleon's brands here include Dolex, Advil, Centrum, Scott, Voltaren, AdviTabs, Sensodyne and Corega.

How the program works:

- Each pharmacy is **enrolled** in a tier — **Diamante, Oro, Plata or Bronce** — which defines how many shelves (*entrepaños*) it must dedicate to Haleon: 5+, 4, 3 or 2. The tier is an input, not something the system computes.
- For every tier and region (Costa / resto del país), a **planogram** defines what goes on each shelf: product **groups** (Dolex Verdes, Dolex Rojos, Advil Adultos, Total Niños, Antigripales, Scott, Centrum…), the **minimum number of faces** (*caras*) per group, the **left-to-right order**, and what may be stacked or stand upright. Some pharmacies use a promotional **cube** display that changes the planogram.
- The program score has two indicators of 50 points each: minimum monthly purchase (not visible in photos) and **shelf exhibition** — the one this product measures.
- **Today there are 11 pharmacies in the program.** The product is designed to scale, but the mockup should feel right at this size.

For each photo the system:

1. Locates the Haleon shelves using the promotional shelf rails (*rieles*) as anchors, and picks the right reference planogram for that shelf.
2. Detects every product box and identifies the Haleon SKU — e.g. Dolex Forte, Advil Gripa Max, Centrum Women. **It does not distinguish pack sizes** (20 vs 40 vs 200 tablets).
3. **Counts valid faces per group** and checks each group against its minimum.
4. **Compares the observed sequence with the planogram**: missing products, wrong order, additional Haleon references.
5. Produces the store's **exhibition score out of 50**.
6. Raises an alert when a product that is **not Haleon** sits inside a Haleon shelf. Competitor products are never named, counted or analyzed — the system only knows "No pertenece a Haleon". Anything outside the Haleon shelves is out of scope and visibly ignored.

Users: Haleon trade marketing managers and Eficacia field supervisors.

---

## 2. Creative concept — "La página es una góndola"

Three things in this project share one shape, a **horizontal bar**:

- Haleon's logo is a black wordmark whose only colored element is the **electric-green crossbar of the E**.
- A gondola's defining structure is the **promotional rail** under each shelf — the physical anchor the vision system uses.
- A shelf is read **left to right**, as a row — and the program's tiers are literally a number of shelves.

Build the entire visual language from that:

1. **El travesaño (the crossbar).** Every metric is a horizontal bar. Section headers sit on a thin rail line. The active nav item is marked by a short green bar. The exhibition score is a bar that fills. A tier is drawn as its number of shelves. No donuts, no pies, no radial gauges.
2. **The gondola grid.** Faint vertical guides like shelf uprights (`stripe-bg-guides`, ~4 % opacity). Content is stacked in horizontal "shelves" separated by 1 px rules — not floating cards with drop shadows.
3. **Two eyes.** The human eye sees the full-color photo. The machine eye sees a cyan 1-bit dither with detection brackets. **Eficacia's blue→cyan gradient is the color of machine vision. Haleon green is the color of the brand's truth** (on target, Haleon, active).
4. **The darkroom.** The app shell is light "paper", but the photo analysis workspace is always dark, like a lightbox, so packaging colors in photos read true.
5. **Honest AI.** Confidence is visible, uncertainty is hatched, and alerts are a verification queue with evidence — not a noisy alarm feed. Motto: *Verificar, no alarmar.*

---

## 3. Brand and logos

- Leave clearly labeled placeholder frames — I will drop the real logos in:
  - `LOGO HALEON` — aspect ratio **6.4 : 1**
  - `LOGO EFICACIA` — aspect ratio **4 : 1**
  - On dark backgrounds: `LOGO HALEON (negativo)` and `LOGO EFICACIA (negativo)`
- Co-brand lockup: `LOGO HALEON` · 1 px vertical divider · `LOGO EFICACIA`. Clear space around it equals the logo height. Height 16 px in the sidebar, 32 px on the login screen.
- Never recolor, stretch, outline, shadow or animate the logos.
- Product wordmark: **"Riel"** in the display font (weight 800, expanded), followed by a short solid green bar (24 × 4 px). Do **not** imitate Haleon's E.

---

## 4. Design tokens

### 4.1 Color — roles matter more than hex

| Token | Hex | Role |
|---|---|---|
| `ink-950` | `#0B0D0B` | Primary text; darkroom background |
| `ink-900` | `#121512` | Dark surfaces |
| `ink-800` | `#1C201C` | Dark borders, raised dark surfaces |
| `ink-500` | `#646B64` | Secondary text on light |
| `ink-300` | `#B7BDB6` | Disabled, hatching on light |
| `ink-100` | `#E6E9E3` | Rules and borders on light |
| `paper` | `#F6F7F3` | App background |
| `white` | `#FFFFFF` | Raised light surfaces |
| `haleon-green` | `#30EA03` | Brand signal: on target, Haleon, active, rails |
| `green-700` | `#1D7A0C` | Green **text** on light backgrounds |
| `eficacia-blue` | `#1E5DA1` | Machine layer on light; links |
| `eficacia-cyan` | `#13B8EC` | Machine layer on dark: detections, scan line, dither |
| `eficacia-navy` | `#253A66` | Deep accents, secondary chart series |
| `signal-coral` | `#FF4D2E` | Intruder alert — fills and outlines |
| `coral-700` | `#C2330F` | Alert **text** on light |
| `amber` | `#FFB020` | Below target / warning — fills |
| `amber-700` | `#9A5B00` | Warning **text** on light |

Machine-vision gradient: `linear-gradient(90deg, #1E5DA1, #13B8EC)`.

### 4.2 Contrast rules — non-negotiable

- `haleon-green` is **1.5 : 1 on paper**. Never use it for text or thin lines on light backgrounds. On light, use it only as a solid bar or fill with `ink-950` text on top (12 : 1), or use `green-700` for green text. On dark it works as text (12 : 1).
- `eficacia-cyan` follows the same rule: strokes and fills on dark only. On light use `eficacia-blue`.
- Text on `signal-coral` is always `ink-950`, never white (white fails at 3.3 : 1).
- **Use green sparingly.** On any light screen, green covers less than 5 % of the area. It is a signal, exactly like in the logo: one bar.
- Product packaging in the photos is red, green, blue, orange and pink. So **alert states are never color-only**: they also use shape (animated dashed outline + corner brackets) and a text label.

### 4.3 Typography (Google Fonts)

- **Archivo** (variable, with width axis):
  - Display and large numbers: width 125 (Expanded), weight 700–800, tracking −2 %.
  - UI and body: width 100, weight 400–600.
- **JetBrains Mono** for machine data: confidence scores, centimeters, coordinates, SKU codes, timestamps, micro-labels (11 px, uppercase, tracking +6 %).
- Scale: Display 56/60 · H1 36/40 · H2 24/30 · H3 18/24 · Body 15/22 · Small 13/18 · Micro 11/14.
- Tabular figures wherever numbers align.

### 4.4 Shape, space, elevation, icons

- 12-column grid, 1440 wide, 32 px outer margins, 24 px gutters, 8 px spacing base.
- Radius: 4 px controls, 6 px cards, full pill only for chips. No bubbly `rounded-2xl` cards.
- Separate with 1 px rules (`ink-100` on light, `ink-800` on dark), not shadows. One soft shadow is allowed only for floating panels.
- Icons: Lucide, 1.5 px stroke.

### 4.5 Motion

- Purposeful, 180–320 ms, easing `cubic-bezier(0.22, 1, 0.36, 1)`.
- Stagger 12–24 ms for lists of detections.
- **Bars always grow left → right**, like filling a shelf.
- Respect `prefers-reduced-motion`: replace sweeps and staggers with simple fades.

---

## 5. Signature visual devices

1. **Tier glyph + exhibition gauge** — the enrolled tier is drawn as its number of shelves: thin stacked bars (Diamante 5, Oro 4, Plata 3, Bronce 2) next to the tier name in Archivo Expanded 800, uppercase. The program's printed material uses metallic medals and gems — **do not** reproduce that; the bars are the tier. Next to it, the exhibition score as a horizontal bar from 0 to 50 that fills in green, with `42 / 50` in mono.
2. **Planogram Diff** — for each shelf, two rows of small SKU tiles aligned column by column, like a code diff: **Planograma** (expected) on top, **Observado** below. Matching tiles share a thin neutral connector. A **missing** product is a hatched empty tile in the Observado row (`Falta · Dolex Forte`). A product **out of order** gets an amber outline and a small arrow toward its expected slot. An **additional Haleon reference** (allowed) is a dashed neutral tile with `+`. An **intruder** is a coral marching-ants tile. Stacked products render as a vertical mini-stack of tiles; a cube display as a wider tile labeled `CUBO`. To the right, one counter per group: `Dolex Rojos 2 / 3` in amber when short, `Dolex Verdes 5 / 5` in green when met.
3. **Gondola glyph** — a 16 × 24 px micro-visualization per store: one thin bar per shelf (2 to 5 depending on tier), filled green when all its groups meet their minimum, amber when one or more fall short, hatched where there are voids. Used in tables and cards.
4. **Corner-bracket detections** — facings are marked with four corner brackets like a camera focus reticle (1.5 px, `eficacia-cyan`), not full rectangles. On hover the brackets close into a full outline and a mono chip appears: `Dolex Forte · 0,97`.
5. **Hatching** — 45° lines mean absence or uncertainty: voids (`Hueco · 29 cm`) and abstentions (`No identificable`). No color; absence has no brand.
6. **Rail highlight** — in machine view, each detected promotional rail becomes a solid `haleon-green` bar labeled in mono: `RIEL · PRUEBA DOLEX 5X`.

---

## 6. Cult UI components

| Component | Where |
|---|---|
| `dynamic-island` | Global pipeline status: Validando calidad → Detectando rieles → Rectificando → Detectando facings → Identificando SKUs → Calculando participación → Asignando categoría |
| `dither-image` | Machine view of the shelf photo, cyan Bayer dither on ink |
| `grid-beam` / `canvas-fractal-grid` | Upload dropzone background reacting to the cursor |
| `border-beam-button` | Primary CTA ("Nueva auditoría", "Analizar") and the mobile shutter |
| `direction-aware-tabs` | Vista humana · Vista máquina · Diferencias; and E1 · E2 · E3 |
| `toolbar-expandable` | Floating canvas toolbar: layers, zoom, fit |
| `animated-number` | KPIs, scores, percentages |
| `texture-card` | KPI tiles with subtle paper grain, no gradients |
| `cutout-card` | Alert evidence: the crop "cut out" of the shelf |
| `family-drawer` | Multi-step verification: decide → reason → done |
| `side-panel` | Alert queue list |
| `floating-panel` | Filters: Categoría, Región, Ciudad, Mes |
| `expandable-card` | Store cards opening into detail |
| `typewriter` / `text-animate` | One-line AI summary of the store |
| `pixel-heading-word` | Category reveal after analysis |
| `terminal-animation` | Collapsible processing log, monospace |
| `loading-carousel` | Batch upload progress |
| `lightboard` | Optional LED ticker on Panorama |
| `onboarding` / `intro-disclosure` | First-use capture protocol guide |
| `hero-dithering` | Login hero |
| `stripe-bg-guides`, `texture-overlay`, `edge-blur` | Gondola grid, paper grain, scroll edges |

---

## 7. Screens

### Screen 1 — Panorama · light · 1440 × 1024

**Left nav** (paper, 232 px wide): wordmark "Riel ▬". Items: Panorama, Mediciones, Droguerías, Alertas (badge `3`), Planogramas, Configuración. Active item = short green bar on the left + `ink-950` text. Bottom: co-brand lockup, then user "Laura Gómez · Supervisora Eficacia".

**Header:** eyebrow in mono `PLAN VICTORIA · MEDICIÓN SEPTIEMBRE 2026`, H1 "Panorama". Right: filter trigger (`floating-panel`: Categoría, Región, Ciudad, Mes) and `border-beam-button` "Nueva medición".

**Optional ticker** (`lightboard`, thin strip): `11 DROGUERÍAS · 52 ENTREPAÑOS · 3 ALERTAS POR VERIFICAR`.

**KPI row** — four `texture-card` with `animated-number`:
- Droguerías en el programa · **11** · `4 Diamante · 3 Oro · 3 Plata · 1 Bronce`
- Exhibición promedio · **43,5 / 50**
- Grupos bajo mínimo · **9** · `en 6 droguerías`
- Alertas por verificar · **3**

**Cumplimiento por categoría** — four horizontal travesaño bars, one per tier, each with its tier glyph, showing the % of groups that meet their minimum: Diamante 88 % · Oro 91 % · Plata 79 % · Bronce 100 %.

**Two columns below:**

*Left, 8 columns — table "Droguerías":* gondola glyph · Droguería · Ciudad · Región · Categoría (tier glyph + name) · Exhibición (inline bar /50) · Grupos bajo mínimo · Alertas · Última medición.

| Droguería | Ciudad | Región | Categoría | Exhibición | Bajo mínimo | Alertas | Medición |
|---|---|---|---|---|---|---|---|
| Droguería San Rafael | Bogotá | Resto | Diamante | 42 / 50 | 1 · Dolex Rojos | 1 | hace 2 h |
| Droguería La Colina | Medellín | Resto | Oro | 50 / 50 | — | 0 | ayer |
| Droguería El Prado | Barranquilla | Costa | Diamante | 46 / 50 | 1 · Total Niños | 0 | ayer |
| Droguería Central | Cali | Resto | Plata | 38 / 50 | 2 | 0 | hace 2 días |
| Droguería Bocagrande | Cartagena | Costa | Oro | 44 / 50 | 1 · Advil Adultos | 0 | hace 3 días |
| Droguería Cabecera | Bucaramanga | Resto | Oro | 33 / 50 | 3 | 2 | hace 4 días |
| Droguería Los Álamos | Pereira | Resto | Bronce | 50 / 50 | — | 0 | hace 5 días |

*Right, 4 columns:* "Grupos más incumplidos" — horizontal bars counting how many pharmacies are below the minimum: Dolex Rojos · 4 · Total Niños · 3 · Advil Espalda y Cuello · 2 · Total Centrum · 2 · Total AdviTabs · 1. Below it, "Alertas recientes": three rows with small crop thumbnails.

> The exhibition-score formula is still being defined with Haleon; treat the numbers as illustrative.

---

### Screen 2 — Nueva auditoría: carga y validación · light · 1440 × 1024

- Large dropzone with `grid-beam` background. Copy: **"Suelta aquí las fotos originales de la góndola"** · subtext `JPG o HEIC · mínimo 8 MP · no reenvíes por WhatsApp`.
- Right column: pharmacy selector "Droguería San Rafael · Chapinero, Bogotá" showing its profile card in mono — `DIAMANTE · RESTO DEL PAÍS · GÓNDOLA · CUBO ADVITABS` — and the month selector.
- Grid of 6 uploaded thumbnails. Each shows a quality checklist as mono chips:
  `✓ 12 MP` · `✓ Riel visible` · `✓ Ángulo 4°` · `✓ Archivo original`
  - One thumbnail **fails** (coral outline + marching ants): `✗ Parece reenviada por mensajería (1600 px, sin metadatos). Súbela como archivo original.` Action: "Reemplazar".
  - One thumbnail **warns** (amber): `Ángulo 27° — las cajas del extremo derecho pueden no contarse.` Actions: "Repetir toma" / "Usar igual".
- Bottom: `border-beam-button` **"Analizar 5 fotos válidas"**.
- Processing state (show it): `dynamic-island` at the top with the current pipeline stage; `loading-carousel` cycling through the photos; a collapsible `terminal-animation` log:

```
> ficha · Diamante · resto del país · góndola
> cubo detectado · AdviTabs → planograma Diamante / cubo AdviTabs
> 5 rieles detectados · 5 entrepaños Haleon
> E1 · 5X MÁS RÁPIDO · 9 caras · Dolex Rojos 2 de 3
> 55 caras · 54 identificadas · 1 no identificable
> exhibición calculada · 42 / 50
```

---

### Screen 3 — Análisis de góndola · DARKROOM · 1440 × 1024 · **hero screen, highest fidelity**

Background `ink-950`. Breadcrumb: `Panorama / Bogotá / Droguería San Rafael / Medición septiembre`. Under the title, the profile in mono: `DIAMANTE · RESTO DEL PAÍS · GÓNDOLA · CUBO ADVITABS`. Top right: tier glyph (5 bars) + **DIAMANTE**, and the exhibition gauge **42 / 50** (`animated-number`) with `+1 vs agosto`.

**Left canvas (~62 % width):** a rectified photo of a pharmacy gondola with five Haleon shelves. Above it, `direction-aware-tabs`: Vista humana | **Vista máquina** | Planograma. Show the **Vista máquina** state:

- The photo rendered with `dither-image` in `eficacia-cyan` on ink.
- Five rails as solid green bars, labeled in mono: `RIEL · FIEBRE Y DOLOR`, `RIEL · 5X MÁS RÁPIDO`, `RIEL · ESPALDA Y CUELLO`, `RIEL · DOLOR DE GARGANTA`, `RIEL · MULTIVITAMÍNICO`.
- Shelf tags in the left margin by program priority, like shelf-edge labels: `E3`, `E1`, `E2`, `E4`, `E5` (priority numbers, not physical order).
- Every facing with cyan corner brackets. Stacked products show a small `↑2` badge; the cube display on E4 carries a `CUBO` label.
- On E1, a hatched slot where the third Dolex Forte should be, labeled `Falta · Dolex Forte`.
- One abstention, dashed grey outline with `?` and label `No identificable`.
- One intruder on E4: coral marching-ants outline + corner brackets + label `No pertenece a Haleon · 0,94`.
- **Everything outside the Haleon shelves** — other shelves, the neighboring gondolas, the diapers on top — dimmed to 25 % and desaturated. Out of scope, visibly ignored.
- `toolbar-expandable` floating at bottom center: Capas (Rieles, Caras, SKUs, Planograma, Huecos, Alertas), zoom − / +, Ajustar.

**Right panel (~38 % width, `ink-900`):**

- AI summary with `typewriter`: *"4 de 5 entrepaños cumplen. En E1 falta 1 cara de Dolex Rojos (2 de 3). Hay 1 producto que no es Haleon en E4."*
- Tabs `E1 · E2 · E3 · E4 · E5` (`direction-aware-tabs`) with a small green or amber dot each; E1 selected. Header: `E1 · DOLEX ADULTOS · RIEL 5X MÁS RÁPIDO`.
- **Planogram Diff** for E1:
  - Planograma: `Rápida Acción ×3 · Avanzado · ActivGel · Forte ×3 · Voltaren ×2 (parado)`
  - Observado: `Rápida Acción ×3 · Avanzado · ActivGel · Forte ×2 · [falta Forte] · Voltaren ×2 (parado)`
- Group table, numbers in mono:

| Grupo | Caras | Mínimo | Estado |
|---|---|---|---|
| Dolex Verdes | 5 | 5 | Cumple |
| Dolex Rojos | 2 | 3 | Falta 1 |
| Total Voltaren | 2 | 2 | Cumple |

  Each row: a small inline bar showing caras vs mínimo, and a status chip (`haleon-green` fill with ink text when met; `amber` fill with ink text when short). A tiny mono note under the table: `Apilado válido: Centrum, Dolex ActivGel, Dolex Avanzado x10, Advil Fem, Advil Gripa Max`.
- Panel footer "Historial": six mini exhibition bars for the last six months: abr 34 · may 38 · jun 40 · jul 44 · ago 41 · sep 42.
- Interaction: hovering a group row makes its faces glow on the canvas while the rest dims.

---

### Screen 4 — Verificación de alertas · light with dark evidence · 1440 × 1024

- Title **"Alertas por verificar · 3"**, subtitle *"Tu decisión entrena al modelo."*
- Top right metric: `Alertas confirmadas este mes · 4 de 5` with a small trend line. Keyboard legend in mono: `A confirmar · D es Haleon · → saltar`.
- **Left** `side-panel`: queue items, each with small crop thumbnail, pharmacy, shelf, rejection confidence (mono), time ago.
- **Center** `cutout-card` (dark), large evidence:
  - The suspicious crop cut out of the shelf, with its neighbors shown faded around it for context: left neighbor "Advil Gripa", right neighbor "Dolex Gripa Multi Síntomas".
  - Position `E4 · DOLOR DE GARGANTA · 7.ª posición` · Rejection confidence `0,94`.
  - Nearest Haleon match: `Dolex Gripa Multi Síntomas · distancia 0,41 (umbral 0,30)`.
  - Expected at that position by the planogram: `Dolex Gripa`.
- **Actions:** "Confirmar intruso" (solid ink, key A) · "Es Haleon" (outline, key D) · "Saltar" (key →).
- "Es Haleon" opens `family-drawer` step 2 with reason chips: *SKU Haleon nuevo* · *Etiqueta de precio tapa el empaque* · *Reflejo* · *Fuera del entrepaño* · *Otro*. Step 3: short confirmation "Gracias — el modelo aprende de esto."

---

### Screen 5 — Captura guiada · mobile · dark · 390 × 844

- Live camera view of a pharmacy gondola.
- Overlay: two horizontal guide lines to align with the rails, and four frame corners.
- Live chips at the top: `✓ Riel detectado` · `✓ Frontal · 3°` · `✓ 12 MP` · `✓ Luz`, plus one amber chip: `Acércate 20 cm`.
- Bottom: shutter as a `border-beam-button` ring in the machine-vision gradient; secondary buttons Galería and Flash (off, crossed, tip "Sin flash: los empaques brillan").
- Post-capture bottom sheet — the legibility test: **"¿Se lee 'Forte' en la caja roja?"** → Sí / Repetir.
- First-run `onboarding` with three steps: *"Góndola completa y de frente"* · *"El riel debe verse de borde a borde"* · *"Envía el archivo original, no por WhatsApp"*.

---

### Screen 6 (optional) — Acceso · 1440 × 1024

Split layout. Left: `hero-dithering` with a dithered pharmacy shelf in cyan on ink, its rails glowing as green bars. Right on paper: co-brand lockup (32 px), wordmark "Riel ▬", tagline *"Inteligencia de góndola"*, email and password fields, "Entrar con SSO corporativo", primary button "Entrar".

---

## 8. Signature interaction — "El momento del escaneo" (~2.4 s)

Prototype this transition from Screen 2 to Screen 3:

1. The photo appears as a cyan dither; `grid-beam` pulses once.
2. A 2 px scan line with the machine-vision gradient sweeps top → bottom.
3. Each time it crosses a rail, the rail snaps into a solid green bar and its shelf tag (`E1`…`E5`) slides in from the left.
4. The photo subtly un-warps into a flat front view (rectification).
5. The dither resolves into full color, left → right.
6. Corner brackets pop in with a 12 ms stagger per facing.
7. The Planogram Diff tiles snap into their columns; group counters count up; groups below minimum turn amber.
8. The exhibition score is revealed with `pixel-heading-word` (`42 / 50`) and the gauge fills.
9. If there is an intruder: a coral pulse on its box and a `dynamic-island` message: `1 producto no Haleon en E4`.

---

## 9. Don'ts

- No purple or violet "AI" gradients, no sparkles ✨, no robot icons, no glassmorphism overload, no neon glow on everything.
- No donut or pie charts, no radial gauges, no stock illustrations of people, no emoji.
- Don't render the Diamante / Oro / Plata / Bronce tiers as metallic medals, gems or gold/silver gradients — even though the program's printed material does. The tier is its number of shelves (tier glyph).
- Don't show percentages of shelf share. The program counts faces against minimums.
- Don't flood backgrounds with Haleon green, and never use it for text on light surfaces.
- Don't recolor, distort or animate the logos.
- Don't name competitor brands anywhere. Unknown products are only "No pertenece a Haleon".
- Don't hide uncertainty. Never show 100 % confidence.
- Don't show pack sizes (20 / 40 / 200 tabletas). The product works at SKU level only.

---

## 10. Output

- Screens 1–5 at the sizes specified (Screen 6 optional); light shell and darkroom exactly where indicated.
- A style-guide frame with: color tokens and their contrast rules, the type scale, the six signature devices, and component states (default / hover / active / disabled / loading).
- Semantic layer names.
