# Prueba en CPU sobre las fotos de ejemplo

## Tiempos (mediana por foto, s)

- abrir: 0.1
- ocr: 5.7
- ocr_765: 1.1
- detector: 0.2
- detector_mosaico: 1.1

## Rieles Haleon por OCR (original)

- encontrados 29, faltantes 0, recall 1.0
- falsos en fotos del programa: 0; en fotos de fuera: 2

## Rieles Haleon por OCR (reducida a 765 px)

- encontrados 16, faltantes 13, recall 0.552
- falsos en fotos del programa: 0; en fotos de fuera: 0

## Rieles por foto (programa)

| foto | esperados | leídos (ancho relativo) | a 765 px |
|---|---|---|---|
| 20261002_123940 | sensodyne | sensodyne (0.415) | sensodyne |
| 20261005_113054 | advitabs, dolex | advitabs (0.425), dolex (0.221) | advitabs, dolex |
| 20261005_121353 | advil_max_cabezote, advitabs, dolex, espalda_cuello | advil_max_cabezote (0.329), advitabs (0.353), dolex (0.11), espalda_cuello (0.461) | advil_max_cabezote |
| 20261005_130337 | dolex | dolex (0.276) | dolex |
| 20261006_082335 | sensodyne | sensodyne (0.386) | — |
| 20261006_082435 | — | — | — |
| 20261006_091239 | dolex, espalda_cuello | dolex (0.179), espalda_cuello (0.368) | — |
| 20261006_091249 | — | — | — |
| 20261006_144514 | dolex, dolex_ninos, espalda_cuello, gripa_max | dolex (0.122), dolex_ninos (0.279), espalda_cuello (0.192), gripa_max (0.359) | espalda_cuello |
| 20261006_144844 | today | today (0.232) | today |
| 20261006_145815 | sensodyne | sensodyne (0.537) | sensodyne |
| 20261008_092038 | advitabs, dolex, espalda_cuello | advitabs (0.182), dolex (0.189), espalda_cuello (0.543) | advitabs, dolex |
| 20261008_144049 | advitabs, centrum, dolex, dolex_ninos, espalda_cuello | advitabs (0.239), centrum (0.601), dolex (0.287), dolex_ninos (0.602), espalda_cuello (0.321) | advitabs, dolex, dolex_ninos |
| 20261010_083519 | centrum, dolex, gripa_max | centrum (0.345), dolex (0.262), gripa_max (0.546) | centrum, dolex, gripa_max |
| 20261010_092330 | — | — | — |
| 20261010_092351 | today | today (0.101) | — |

## Frases de riel leídas en fotos de fuera del programa

- 20261005_081201: advitabs (ancho 0.108)
- 20261009_113005: advitabs (ancho 0.123)

## Palabras de marca y variante leídas (34 originales)

- original: 633 lecturas, 32 palabras distintas
- reducida a 765 px: 154 lecturas, 20 palabras distintas

| palabra | original | 765 px |
|---|---|---|
| ADVIL | 104 | 67 |
| DOLEX | 99 | 25 |
| SENSODYNE | 55 | 2 |
| CENTRUM | 44 | 15 |
| SCOTT | 38 | 14 |
| COREGA | 25 | 1 |
| NINOS | 24 | 0 |
| RAPIDO | 20 | 3 |
| FORTE | 19 | 2 |
| ADVANCE | 19 | 3 |
| GRIPA | 19 | 1 |
| ADVITABS | 17 | 3 |
| AVANZADO | 16 | 0 |
| MAX | 15 | 2 |
| CHILDREN | 14 | 2 |
| ACTIVGEL | 11 | 0 |
| TODAY | 11 | 6 |
| ULTRA | 10 | 2 |
| GARGANTA | 8 | 0 |
| CALTRATE | 8 | 2 |
| SILVER | 8 | 1 |
| WOMEN | 8 | 0 |
| ESPALDA | 8 | 0 |
| MEN | 7 | 1 |
| REPARA | 5 | 0 |
| FEM | 4 | 1 |
| CUELLO | 4 | 0 |
| VOLTAREN | 4 | 0 |
| ENCIAS | 3 | 0 |
| BEBES | 3 | 0 |
| LUBRICADO | 2 | 0 |
| RAPIDA ACCION | 1 | 0 |

## Detector (imagen completa / mosaicos de 1600 px)

| foto | grupo | MP | cajas | cajas en mosaico | % cajas con texto | alto mediano (px) |
|---|---|---|---|---|---|---|
| 20261002_114600 | fuera-del-programa | 9.4 | 94 | 168 | 10 | 189.4 |
| 20261005_081201 | fuera-del-programa | 9.4 | 173 | 203 | 3 | 69.3 |
| 20261005_085525 | fuera-del-programa | 9.4 | 316 | 331 | 1 | 61.9 |
| 20261005_105753 | fuera-del-programa | 12.5 | 118 | 151 | 8 | 129.3 |
| 20261005_111031 | fuera-del-programa | 12.5 | 64 | 59 | 11 | 202.4 |
| 20261005_114224 | fuera-del-programa | 12.5 | 55 | 53 | 22 | 347.2 |
| 20261005_161715 | fuera-del-programa | 12.5 | 33 | 30 | 24 | 327.9 |
| 20261006_100149 | fuera-del-programa | 9.4 | 154 | 188 | 12 | 171.8 |
| 20261006_114517 | fuera-del-programa | 12.5 | 40 | 30 | 25 | 561.2 |
| 20261006_114626 | fuera-del-programa | 12.5 | 39 | 39 | 18 | 435.5 |
| 20261007_102849 | fuera-del-programa | 9.4 | 68 | 79 | 29 | 303.0 |
| 20261007_103343 | fuera-del-programa | 9.4 | 86 | 132 | 0 | 146.1 |
| 20261007_110623 | fuera-del-programa | 9.4 | 63 | 64 | 16 | 277.4 |
| 20261007_111720 | fuera-del-programa | 9.4 | 83 | 140 | 6 | 301.9 |
| 20261009_095609 | fuera-del-programa | 9.4 | 66 | 126 | 3 | 129.6 |
| 20261009_103928 | fuera-del-programa | 9.4 | 49 | 47 | 6 | 530.4 |
| 20261009_113005 | fuera-del-programa | 9.4 | 184 | 215 | 3 | 194.6 |
| 20261009_124636 | fuera-del-programa | 12.5 | 77 | 80 | 18 | 326.2 |
| 43f9d41a-e89f-460a-bd41-c37bd89f332f | fuera-del-programa | 0.8 | 86 | 86 | 20 | 78.5 |
| Screenshot_20261005_130110_Gallery | fuera-del-programa | 1.2 | 25 | 25 | 16 | 95.9 |
| 20261002_123940 | programa | 12.5 | 164 | 211 | 4 | 140.5 |
| 20261005_113054 | programa | 9.4 | 125 | 152 | 25 | 217.9 |
| 20261005_121353 | programa | 9.4 | 98 | 137 | 17 | 210.9 |
| 20261005_130337 | programa | 12.5 | 41 | 23 | 46 | 344.1 |
| 20261006_082335 | programa | 9.4 | 70 | 87 | 9 | 195.6 |
| 20261006_082435 | programa | 9.4 | 59 | 63 | 0 | 275.5 |
| 20261006_091239 | programa | 9.4 | 93 | 104 | 12 | 173.2 |
| 20261006_091249 | programa | 9.4 | 53 | 46 | 11 | 102.1 |
| 20261006_144514 | programa | 12.5 | 44 | 89 | 86 | 235.6 |
| 20261006_144844 | programa | 12.5 | 7 | 3 | 29 | 504.7 |
| 20261006_145815 | programa | 12.5 | 36 | 30 | 19 | 490.8 |
| 20261008_092038 | programa | 12.5 | 95 | 111 | 39 | 261.5 |
| 20261008_144049 | programa | 11.3 | 102 | 129 | 61 | 258.2 |
| 20261010_083519 | programa | 12.5 | 28 | 22 | 61 | 495.9 |
| 20261010_092330 | programa | 9.4 | 70 | 86 | 1 | 268.7 |
| 20261010_092351 | programa | 9.4 | 140 | 148 | 5 | 178.9 |

## Rieles de la competencia leídos

- 20261005_085525: colgate_sensibilidad
- 20261005_113054: bayer
- 20261006_082335: colgate_sensibilidad
- 20261006_091249: colgate_sensibilidad
