# Revisión con Claude Code · lote-01 · tanda-2

Generado por `ml/revision/medir_claude.py`. Cadena: `propuestas-curada`. Cajas visibles en toda la foto; verdad = etiquetas del lote (también de Claude, en el chat): informativo hasta la validación humana.

| Foto | Haleon | Grupos exactos | Dictamen igual | Haleon encontradas | Por revisar | Cambios de Claude | Tiempo | US$ eq. |
|---|---|---|---|---|---|---|---|---|
| F18 | 44 | 9/11 → **11/11** | 40/43 → **43/43** | 43 → **44** | 6 → 0 | 2 | 53 s | 0.29 |
| F19 | 17 | 1/5 → **5/5** | 14/19 → **19/19** | 17 → **17** | 18 → 0 | 7 | 50 s | 0.40 |
| F20 | 30 | 7/10 → **10/10** | 35/39 → **39/39** | 27 → **29** | 4 → 0 | 7 | 47 s | 0.28 |
| F21 | 11 | 0/4 → **4/4** | 14/16 → **16/16** | 9 → **11** | 28 → 1 | 6 | 147 s | 0.56 |
| F22 | 23 | 6/8 → **8/8** | 30/31 → **31/31** | 23 → **23** | 10 → 0 | 2 | 54 s | 0.35 |
| F23 | 27 | 3/12 → **10/12** | 29/43 → **39/43** | 14 → **25** | 18 → 1 | 18 | 84 s | 0.38 |
| F24 | 37 | 6/11 → **10/11** | 35/43 → **43/43** | 33 → **35** | 59 → 0 | 22 | 165 s | 0.76 |
| F25 | 23 | 3/9 → **9/9** | 28/31 → **31/31** | 15 → **23** | 10 → 0 | 8 | 89 s | 0.32 |
| F26 | 7 | 5/5 → **5/5** | 16/16 → **16/16** | 7 → **7** | 2 → 0 | 0 | 24 s | 0.24 |
| F27 | 10 | 2/2 → **2/2** | 8/8 → **8/8** | 10 → **10** | 3 → 0 | 0 | 24 s | 0.28 |
| F28 | 68 | 9/12 → **12/12** | 41/43 → **43/43** | 67 → **68** | 20 → 3 | 9 | 106 s | 0.57 |
| F29 | 37 | 10/11 → **11/11** | 41/43 → **43/43** | 35 → **37** | 12 → 0 | 5 | 49 s | 0.28 |
| F30 | 7 | 2/3 → **3/3** | 4/4 → **4/4** | 7 → **7** | 8 → 0 | 1 | 45 s | 0.30 |
| F31 | 89 | 2/12 → **10/12** | 35/43 → **43/43** | 61 → **86** | 66 → 0 | 35 | 134 s | 0.76 |
| F32 | 16 | 0/4 → **2/4** | 10/15 → **13/15** | 11 → **11** | 31 → 3 | 15 | 184 s | 0.66 |
| F33 | 13 | 6/7 → **5/7** | 26/27 → **26/27** | 13 → **13** | 20 → 2 | 3 | 70 s | 0.33 |
| **Total (16)** | 459 | 71/126 → **117/126** | 406/464 → **457/464** | 392 → **446** | 315 → 10 | 140 | 22 min | 6.76 |

**Cambios de Claude por tipo:**

- aceptada que sale (no Haleon, X o UNK): 66
- rechazada que pasa a Haleon: 49
- caja nueva de fondo (no cuenta): 11
- caja nueva: 9
- caja doble: 3
- otro producto: 2

**Haleon que la cadena no vio y Claude recuperó con caja nueva o doble:** 18


**Errores que quedan después de la revisión, frente a la verdad:**

- otra variante: 10
- Haleon perdida (sin caja del detector): 8
- Haleon perdida (rechazada): 5
- agregada por Claude sin Haleon en la verdad: 3
- no es Haleon: 2
- ilegible: 1
