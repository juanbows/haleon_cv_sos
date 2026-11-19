# Revisión con Claude Code · lote-01 · tanda-2

Generado por `ml/revision/medir_claude.py`. Cadena: `propuestas-curada`. Cajas visibles en toda la foto; verdad = etiquetas del lote (también de Claude, en el chat): informativo hasta la validación humana.

| Foto | Haleon | Grupos exactos | Dictamen igual | Haleon encontradas | Por revisar | Cambios de Claude | Tiempo | US$ eq. |
|---|---|---|---|---|---|---|---|---|
| F18 | 44 | 9/11 → **11/11** | 40/43 → **43/43** | 43 → **44** | 6 → 2 | 6 | 63 s | 0.32 |
| F19 | 17 | 1/5 → **5/5** | 14/19 → **19/19** | 17 → **17** | 18 → 1 | 7 | 302 s | 0.40 |
| F20 | 30 | 7/10 → **10/10** | 35/39 → **39/39** | 26 → **30** | 4 → 0 | 8 | 152 s | 0.32 |
| F21 | 11 | 0/4 → **4/4** | 14/16 → **16/16** | 9 → **10** | 28 → 5 | 6 | 268 s | 0.50 |
| F22 | 23 | 6/8 → **8/8** | 30/31 → **31/31** | 23 → **23** | 10 → 0 | 4 | 66 s | 0.36 |
| F23 | 27 | 3/12 → **10/12** | 29/43 → **40/43** | 12 → **22** | 18 → 5 | 18 | 83 s | 0.34 |
| F24 | 37 | 6/11 → **10/11** | 35/43 → **41/43** | 33 → **36** | 59 → 4 | 23 | 276 s | 0.74 |
| F25 | 23 | 3/9 → **9/9** | 28/31 → **31/31** | 15 → **21** | 10 → 0 | 9 | 70 s | 0.30 |
| F26 | 7 | 5/5 → **5/5** | 16/16 → **16/16** | 7 → **7** | 2 → 0 | 0 | 18 s | 0.23 |
| F27 | 10 | 2/2 → **2/2** | 8/8 → **8/8** | 10 → **10** | 3 → 0 | 0 | 234 s | 0.25 |
| F28 | 68 | 9/12 → **12/12** | 41/43 → **43/43** | 67 → **68** | 20 → 0 | 7 | 94 s | 0.53 |
| F29 | 37 | 10/11 → **11/11** | 41/43 → **43/43** | 35 → **37** | 12 → 0 | 4 | 75 s | 0.33 |
| F30 | 7 | 2/3 → **3/3** | 4/4 → **4/4** | 7 → **7** | 8 → 3 | 1 | 44 s | 0.32 |
| F31 | 89 | 2/12 → **11/12** | 35/43 → **43/43** | 61 → **88** | 66 → 0 | 37 | 440 s | 0.80 |
| F32 | 16 | 0/4 → **2/4** | 10/15 → **15/15** | 9 → **12** | 31 → 21 | 14 | 185 s | 0.64 |
| F33 | 13 | 6/7 → **5/7** | 26/27 → **26/27** | 13 → **13** | 20 → 13 | 5 | 90 s | 0.36 |
| **Total (16)** | 459 | 71/126 → **118/126** | 406/464 → **458/464** | 387 → **445** | 315 → 54 | 149 | 41 min | 6.72 |

**Cambios de Claude por tipo:**

- aceptada que sale (no Haleon, X o UNK): 64
- rechazada que pasa a Haleon: 49
- caja nueva de fondo (no cuenta): 17
- caja nueva: 15
- caja doble: 2
- otro producto: 2

**Haleon que la cadena no vio y Claude recuperó con caja nueva o doble:** 15


**Errores que quedan después de la revisión, frente a la verdad:**

- Haleon perdida (sin caja del detector): 13
- otra variante: 10
- caja mal cortada (media caja o dos juntas): 8
- agregada por Claude sin Haleon en la verdad: 4
- no es Haleon: 2
- Haleon perdida (rechazada): 1
- ilegible: 1
