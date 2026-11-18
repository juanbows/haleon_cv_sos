# Tanda 2 del lote 01: notas de la revisión de Claude en el chat

Propuestas con la galería ampliada (banco + tanda 1). Las de solo banco quedan en `../propuestas-banco/`.
Códigos Fxx en `datos/campana/lote-01/tandas.json`. Estas notas se aplican con `ml/revision/etiquetar_lote.py`.

## Hojas de identidad

- **AG** ok; F25#17 AG (girada).
- **AT** ok; F28#110 AT (parada); F31#90 → CUBO_AT (ver F31).
- **AV** ok.
- **BB → NH:** F22#50 F21#84 F21#36 F30#5 F31#153 F31#154 F19#6 F31#141 F21#85 F32#107 F32#66 F31#152 F31#161 F32#45 F32#47 F24#53 F18#44 F19#42 F19#41 F32#105
- **BB → N2:** F31#21 F31#22 F31#23 F31#25 (y F31#20, rechazo cercano)
- **BB por revisar → NH:** F28#49 F28#53 F28#56 F28#57 (Adorem verde); F30#91 F21#10 F32#93 (ver lupa)
- **CA:** F23#44 X (une 2 cajas de Caltrate); F28#125 y F28#126 ok.
- **CE → NH:** F33#69 F31#143 F19#28 F28#47 F30#23 F28#82 F24#75 F32#9 F31#109 F32#67 F32#22 F31#87 F32#14 F32#28 F19#34 F21#58
- **CE X (une 2 cajas):** F23#43 F23#41; el resto de CE ok (F31#129 ok).
- **CG_CR:** todas ok y verticales → nota "parada".
- **CG_TB** ok. **CH** ok.
- **DG:** casi todas son cajas azules o blancas pequeñas → NH. Las reales: F28#102 DG, F31#105 DG, F18#23 GM. F31#53 es Voltaren (VO).
  - Con la galería ampliada, DG atrae recortes pequeños y borrosos (los DG de la tanda 1 eran recortes chicos de F17).
- **EC** ok (F31#71 y F31#73 borrosas, pero EC).
- **FE** ok (F28#91 girada). **FO**, **GM** y **GR** ok.
- **GX → NH:** F24#123 F24#136 F19#27 F24#144 F21#9 F24#120 F23#115 F28#38 F23#117 F23#114; el resto de GX ok.
- **MX → NH:** F31#155 F32#12 F31#140. F31#93 → AT. Por revisar: F22#70 y F28#48. F22#67 y F24#68 son el diseño nuevo de Advil Max.
- **N2/N2C** (con `lupa abajo`):
  - → N2: F24#43 F28#13 F28#14 (propuestas N2C).
  - → N2C: F29#31 (propuesta N2).
  - N2C ok: F25#21 F28#21 F31#26.
- **N7** ok.
- **RA:** F31#43 → AG; F23#88 → NH; F18#47 X (mitad inferior de la 48).
- **SC → NH:** F31#156 F19#4 F31#139 F31#5 F24#108 F19#77 F31#167 F24#88 F22#144 F23#91
- **Sensodyne** (con `lupa caja`):
  - F19#51 → NH (Colgate Sensitive).
  - F27#1 → SD_PC; F27#12 → SD_RP; F32#118 → SD_RP; F32#120 → SD_RP.
  - F32#115, 116, 117 y 119 son mitades de caja → X (ver F32).
- **Today** ok (F30). **TE** F26#8 ok: la galería ampliada lo reconoce. **UL** ok.
- **VO:** F20#57 X (une 2 Voltaren acostados); el resto ok (parados).

## Rechazos cercanos (todo NH salvo lo que sigue)

- **Haleon:**
  - F29#14 AT, F31#124 CE, F25#34 CE, F31#128 CE, F31#74 EC, F31#51 FO, F31#123 CE, F31#131 CE, F31#121 CE, F29#11 AT, F31#69 UL;
  - F31#72 EC, F31#148 CA, F31#47 FO, F25#35 CA, F31#42 AV, F31#70 EC;
  - F23#72 AT (girada), F23#71 GX (girada), F23#73 AT (girada), F21#28 SD_PC (tras el vidrio), F31#20 N2, F32#128 CG_CR (parada).
- **X:** F22#68 (parte superior de una Advil Children).
- **F25:** F25#5, #6, #10 y #11, ver mapa.
- **UNK:** F33#37.

## Muestra de 48 rechazos lejanos

- F31#122 → CE (un Centrum Women rechazado lejos).
- F33#40 → UNK.
- El resto, NH.

## Mapas

- **F18:**
  - `+ 48,1396,160,1458 UL` (omitida);
  - 23 GM; 47 X.
- **F20:**
  - `+ 36,1106,131,1326 GM` (omitida);
  - 57 X; `+ 638,1125,710,1159 VO`; `+ 638,1161,710,1184 VO`;
  - `+ 551,897,618,931 CE` (Centrum Men acostado tras el Scott);
  - 43 UNK.
- **F21:**
  - 26 UNK; 36 X (media Corega); `+ 466,1220,497,1280 CG_CR` (parada);
  - 37 CG_CR (parada); 32 a 35 parada; 14, 15 y 25 NH.
- **F23** (foto comprimida con sello; cajas de Advil puestas de lado):
  - 40 X; `+ 240,513,298,621 CE`; `+ 240,624,298,707 CE`;
  - 41 X; `+ 300,510,359,623 CE`; `+ 300,625,359,712 CE`;
  - 43 X; `+ 363,513,423,625 CE`;
  - 44 X; `+ 424,518,484,630 CA`; `+ 424,631,484,716 CA`;
  - 60 BB; 64 UL, 65 EC y 66 MX (giradas);
  - 67 y 68 X (mitades de una Fem); `+ 842,885,933,985 FE` (girada);
  - 69 y 70 X (mitades de una Gripa); `+ 935,855,1030,990 GR` (girada);
  - 71 GX, 72 AT y 73 AT (giradas); 53 GM.
- **F24:**
  - `+ 257,551,337,750 GM` y `+ 337,688,471,759 GR` (omitidas);
  - 59 y 60 UL (al revés, apiladas atrás);
  - 20, 47 y 61 NH.
- **F25** (foto comprimida; Advil de lado):
  - 5 EC, 6 MX y 7 TE (giradas);
  - 8 y 9 X; `+ 615,445,708,537 FE` (girada);
  - 10 y 11 X; `+ 710,405,808,537 GR` (girada);
  - 12 GX (girada, sigue tras el borde); 34 CE; 35 CA; 24 NH.
- **F26, F27, F29 y F30:** completas.
- **F28:**
  - `+ 1043,774,1164,951 MX` (girada, omitida);
  - 91 FE (girada); 47 NH.
- **F31** (misma góndola que F06, con cubo):
  - 90 CUBO_AT; 53 VO (parada);
  - 75 EC; 91, 92, 93, 94 y 95 AT.
- **F32** (misma vitrina que F05):
  - 115, 116, 117 y 119 X (mitades); `+ 431,835,480,1077 SD_RP`; `+ 491,832,536,1066 SD_RP`;
  - 118 y 120 SD_RP; 125, 126, 127 y 128 CG_CR (parada);
  - `+ 112,882,418,1013 SD_PC` y `+ 120,1005,427,1119 SD_PC` (Econo Pack acostado, fuera del riel);
  - `+ 34,916,114,1175 SD_PC` (parada, fuera del riel); `+ 0,924,33,1175 SD_PC` (parada, cortada por el borde).
- **F33:** 37, 40 y 101 UNK; 103 NH; 102 SC.

## Últimas dudas (lupa)
F28#57 NH (Adorem) · F30#91 TE (girada, tras el vidrio) · F21#10 UNK · F32#93 NH (Adorem) · F22#70 X (parte superior de una Advil Children) · F28#48 MX (caja pequeña atrás) · F31#53 VO (parada) · F20#43 UNK · F21#26 UNK · F28#38 NH
