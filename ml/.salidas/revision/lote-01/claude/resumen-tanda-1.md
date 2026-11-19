# Revisión con Claude Code · lote-01 · tanda-1

Generado por `ml/revision/medir_claude.py`. Cadena: `propuestas`. Cajas visibles en toda la foto; verdad = etiquetas del lote (también de Claude, en el chat): informativo hasta la validación humana.

| Foto | Haleon | Grupos exactos | Dictamen igual | Haleon encontradas | Por revisar | Cambios de Claude | Tiempo | US$ eq. |
|---|---|---|---|---|---|---|---|---|
| F01 | 7 | 0/4 → **3/4** | 15/15 → **15/15** | 6 → **7** | 2 → 1 | 4 | 30 s | 0.30 |
| F02 | 3 | 0/1 → **0/1** | 0/0 → **0/0** | 1 → **1** | 2 → 0 | 1 | 24 s | 0.21 |
| F03 | 11 | 1/4 → **3/4** | 10/11 → **11/11** | 11 → **11** | 6 → 0 | 6 | 57 s | 0.37 |
| F04 | 8 | 1/4 → **3/4** | 8/8 → **8/8** | 6 → **7** | 4 → 0 | 2 | 46 s | 0.31 |
| F05 | 16 | 1/4 → **2/4** | 11/15 → **15/15** | 14 → **15** | 52 → 3 | 25 | 134 s | 0.67 |
| F06 | 87 | 5/11 → **10/11** | 39/43 → **43/43** | 72 → **87** | 41 → 0 | 17 | 118 s | 0.55 |
| F07 | 17 | 6/7 → **7/7** | 28/28 → **28/28** | 17 → **17** | 9 → 1 | 1 | 54 s | 0.44 |
| F08 | 3 | 0/2 → **1/2** | 1/3 → **3/3** | 1 → **2** | 16 → 0 | 5 | 63 s | 0.41 |
| F09 | 38 | 10/11 → **11/11** | 43/43 → **43/43** | 38 → **38** | 6 → 0 | 6 | 61 s | 0.40 |
| F10 | 13 | 4/6 → **6/6** | 23/24 → **24/24** | 10 → **13** | 7 → 0 | 3 | 33 s | 0.22 |
| F11 | 63 | 11/12 → **12/12** | 43/43 → **43/43** | 63 → **63** | 9 → 0 | 3 | 79 s | 0.50 |
| F12 | 33 | 10/11 → **11/11** | 42/43 → **43/43** | 33 → **33** | 3 → 1 | 3 | 40 s | 0.33 |
| F13 | 46 | 5/13 → **11/13** | 43/47 → **46/47** | 32 → **45** | 39 → 8 | 25 | 151 s | 0.62 |
| F14 | 41 | 5/12 → **12/12** | 42/43 → **43/43** | 34 → **41** | 18 → 2 | 11 | 65 s | 0.38 |
| F15 | 3 | 1/1 → **1/1** | 0/0 → **0/0** | 3 → **3** | 1 → 0 | 0 | 15 s | 0.16 |
| F16 | 46 | 10/11 → **11/11** | 41/43 → **43/43** | 46 → **46** | 10 → 0 | 2 | 42 s | 0.32 |
| F17 | 29 | 4/12 → **10/12** | 38/47 → **45/47** | 22 → **29** | 17 → 3 | 16 | 113 s | 0.53 |
| **Total (17)** | 464 | 74/126 → **114/126** | 427/456 → **453/456** | 409 → **458** | 242 → 19 | 130 | 19 min | 6.70 |

**Cambios de Claude por tipo:**

- aceptada que sale (no Haleon, X o UNK): 61
- rechazada que pasa a Haleon: 35
- caja nueva: 12
- caja nueva de fondo (no cuenta): 10
- caja doble: 8
- otro producto: 4

**Haleon que la cadena no vio y Claude recuperó con caja nueva o doble:** 22


**Errores que quedan después de la revisión, frente a la verdad:**

- otra variante: 11
- agregada por Claude sin Haleon en la verdad: 8
- Haleon perdida (sin caja del detector): 4
- ilegible: 2
- Haleon perdida (rechazada): 2
- caja mal cortada (media caja o dos juntas): 1
