# Riel · app web

Prototipo de la interfaz del sistema de apoyo a la auditoría del **Plan Victoria** (Haleon × Eficacia).

> **Datos de demostración.** Todavía no hay modelo de visión: las mediciones se construyen a partir de los planogramas
> reales del programa con cambios controlados (caras faltantes, intrusos, desorden, huecos). El motor de reglas sí es real.

## Ejecutar

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # compilación de producción
npm run lint
```

Requiere Node 20.9 o superior. Usa **Next.js 16**, que cambia varias APIs: antes de tocar código lee `AGENTS.md`.

## Verificar

```bash
npx playwright install chromium   # solo la primera vez
npm run verificar      # motor de reglas contra los 16 planogramas y resumen de la demo
npm run fotos-prueba   # fotos sintéticas en .pruebas/ para probar /mediciones/nueva
npm run captura -- http://localhost:3000/alertas .pruebas/alertas.png   # captura + errores de consola
```

Las opciones de `captura` (tamaño, pasos como clics o teclas, página completa) están en el encabezado de `scripts/captura.mjs`.

## Pantallas

| Ruta | Qué muestra |
|---|---|
| `/panorama` | Indicadores del programa, cumplimiento por categoría, droguerías, grupos más incumplidos, alertas |
| `/droguerias` | Ficha mensual de cada PDV: categoría, región, cubo, mueble; enlaces al análisis y al planograma aplicado |
| `/mediciones/nueva` | Carga de fotos con **validación real en el navegador** (resolución, EXIF, firma de WhatsApp, fecha) y procesamiento |
| `/analisis/[id]` | Góndola reconstruida (vista máquina, a color y contra planograma), caras por grupo contra mínimo, puntos para el auditor, **auditoría ciega** |
| `/alertas` | Cola de verificación de productos no Haleon y cajas no identificables, con atajos de teclado |
| `/planogramas` | Los 16 planogramas de góndola, reglas de conteo y discrepancias del documento |
| `/captura` | Captura guiada en el teléfono: protocolo, visor y prueba de legibilidad |

## Estructura

```
src/
  domain/            Plan Victoria como datos + motor de reglas (sin UI)
    catalogo.ts        ~24 clases visuales, grupos, rieles, categorías, reglas y discrepancias
    planogramas.ts     16 planogramas de góndola en notación compacta ("RA*3 MX+FE VO!")
    reglas.ts          conteo de caras válidas, mínimos, marcas para el auditor
    alineacion.ts      Needleman-Wunsch por columnas contra el planograma
    droguerias.ts      fichas de los 11 PDV (ficticias)
    mediciones.ts      mediciones de demostración y sus resultados
    alertas.ts         cola de verificación derivada de los resultados
  components/
    riel/              componentes del dominio: lienzo de góndola, diff de planograma, glifos, tablas
    analisis/, alertas/, medicion/, captura/   pantallas compuestas
    shell/             barra lateral, encabezados, espacios de logo
    ui/                componentes de terceros (shadcn/ui y Cult UI), con ajustes marcados "Ajuste Riel"
  lib/
    validar-foto.ts    protocolo de captura evaluado en el navegador
    formato.ts         números y fechas es-CO
```

## Decisiones que conviene conocer

- **El dominio no depende de la UI.** `src/domain` es TypeScript puro: el día que exista el modelo, sus salidas reemplazan a `mediciones.ts` y todo lo demás sigue igual.
- **Los planogramas cumplen sus propios mínimos solo con dos supuestos** (D4: el exhibidor de Espalda y Cuello cuenta como cara; D6: AdviTabs apilado sin cubo cuenta). Ambos se marcan para el auditor. Ver `docs/PLANTEAMIENTO.md`.
- **El sistema propone, el auditor decide.** Cada dictamen trae marcas de duda; la auditoría ciega oculta toda la propuesta para medir el sesgo de automatización.
- **`src/components/ui` es código de terceros.** ESLint relaja ahí algunas reglas para no reescribir la librería.

## Logos

Coloca los archivos en `public/brand/` (ver `public/brand/LEEME.md`).
