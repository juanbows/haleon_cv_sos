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

Requiere Node 20.9 o superior (se recomienda Node 22: `@supabase/supabase-js` dejará de soportar Node 20). Usa **Next.js 16**, que cambia varias APIs: antes de tocar código lee `AGENTS.md`.

## Desplegar

En producción en **https://plan-victoria.vercel.app** (proyecto `plan-victoria` de Vercel). Desde esta carpeta:

```bash
vercel deploy --prod   # sube web/ (sin lo de .vercelignore) y compila en Vercel
vercel env ls          # NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, cargadas en el proyecto
```

No hay integración con GitHub: lo desplegado es lo que haya en la carpeta al correr el comando. `vercel link` y
`vercel env pull` escriben un `VERCEL_OIDC_TOKEN` en `.env.local` y agregan `.env*` al `.gitignore`. Como
`.env.local` se versiona, hay que deshacerlo con `git checkout -- .env.local .gitignore`. Detalle en
`docs/ACCESO_Y_SEGURIDAD.md` §9.

## Conectar Supabase

La app está conectada al proyecto **`svpdgcollmmvyxfvtast`** (región us-east-1). La CLI está vinculada a ese proyecto desde la carpeta `supabase/` de la raíz del repositorio.

En una máquina nueva, `.env.local` no viene con el repositorio. Para recrearlo:

1. `npx supabase login` desde `web/`. Abre el navegador para autorizar con la cuenta del proyecto. Si no hay terminal interactiva, usa `--no-browser` y pega el código de verificación.
2. Copia `.env.example` como `.env.local` y completa la URL (`https://svpdgcollmmvyxfvtast.supabase.co`) y la clave **publicable**. La clave sale de `npx supabase projects api-keys --project-ref svpdgcollmmvyxfvtast` o del panel (*Project Settings → API*). Nunca uses la secreta.
3. `npm run supabase:probar` comprueba la conexión. Luego reinicia `npm run dev`: las variables `NEXT_PUBLIC_` se leen al arrancar o al compilar.

Sin `.env.local` la app funciona igual, con los datos de demostración. Las pantallas todavía no leen de Supabase: eso llega con la fase D1 de `docs/ARQUITECTURA_DATOS.md`.

La estructura de la base (fase D0) está en `../supabase/migrations/` y se describe en `docs/ARQUITECTURA_DATOS.md` §11. Comandos:

```bash
npm run supabase:pruebas   # 54 pruebas de RLS e integridad contra la base; no dejan datos
npm run supabase:tipos     # regenera src/lib/supabase/tipos-bd.ts después de una migración
npm run semilla            # regenera la semilla del plan (migración) desde src/domain
```

`src/lib/supabase/coherencia.ts` hace fallar `tsc` si los tipos de la base y los del dominio dejan de coincidir.

| Archivo | Para qué |
|---|---|
| `src/lib/supabase/config.ts` | Lee las variables y se niega a usar una clave secreta en el navegador |
| `src/lib/supabase/cliente.ts` | Cliente para componentes de cliente |
| `src/lib/supabase/servidor.ts` | Cliente para Server Components, Server Actions y Route Handlers (uno por petición) |
| `src/lib/supabase/sesion.ts` + `src/proxy.ts` | Refrescan la sesión en cada navegación con `getClaims()`, que verifica la firma del token |

## Verificar

```bash
npx playwright install chromium   # solo la primera vez
npm run verificar      # motor de reglas contra los 16 planogramas y resumen de la demo
npm run fotos-prueba   # fotos sintéticas en .pruebas/ para probar /mediciones/nueva
npm run captura -- http://localhost:3000/alertas .pruebas/alertas.png   # captura + errores de consola
npm run probar:captura # captura guiada con cámara falsa y sensores simulados (docs/CAPTURA_GUIADA.md §8)
```

Las opciones de `captura` (tamaño, pasos como clics o teclas, página completa) están en el encabezado de `scripts/captura.mjs`.

## Pantallas

| Ruta | Qué muestra |
|---|---|
| `/ingresar` · `/registro` | Acceso con correo y contraseña; vitrina animada "vista máquina" (pantalla 6 del mockup) |
| `/pendiente` | Cuenta creada que aún no habilita un administrador: no ve datos |
| `/recuperar` · `/restablecer` | Enlace por correo y contraseña nueva |
| `/panorama` | Indicadores del programa, cumplimiento por categoría, droguerías, grupos más incumplidos, alertas |
| `/droguerias` | Ficha mensual de cada PDV: categoría, región, cubo, mueble; enlaces al análisis y al planograma aplicado |
| `/mediciones/nueva` | Seguimiento mensual del analista: **ficha obligatoria** confirmada, fotos **por sección** tomadas en el punto (captura guiada) o cargadas, **revisión real en el navegador** (resolución, nitidez, luz, EXIF, firma de WhatsApp, fecha), nombre estándar y procesamiento |
| `/analisis/[id]` | Góndola reconstruida (vista máquina, a color y contra planograma), caras por grupo contra mínimo, puntos para el auditor, **auditoría ciega** |
| `/alertas` | Cola de verificación de productos no Haleon y cajas no identificables, con atajos de teclado |
| `/planogramas` | Los 16 planogramas de góndola, reglas de conteo y discrepancias del documento |
| `/captura` | Captura guiada: cámara en vivo con recuadro, nivel e indicadores reales (nivel, de frente, quieto, nitidez, luz), revisión de cada foto y nombre estándar ([docs/CAPTURA_GUIADA.md](../docs/CAPTURA_GUIADA.md)) |

## Estructura

```
src/
  domain/            Plan Victoria como datos + motor de reglas (sin UI)
    catalogo.ts        ~24 clases visuales, grupos, rieles, categorías, reglas y discrepancias
    planogramas.ts     16 planogramas de góndola en notación compacta ("RA*3 MX+FE VO!")
    reglas.ts          conteo de caras válidas, mínimos, marcas para el auditor
    alineacion.ts      Needleman-Wunsch por columnas contra el planograma
    droguerias.ts      fichas de los 11 PDV (ficticias)
    nombre-foto.ts     nombre estándar de las fotos (pv_<codigo>_<ficha>_<seccion>_<fecha>_<n>)
    mediciones.ts      mediciones de demostración y sus resultados
    alertas.ts         cola de verificación derivada de los resultados
  components/
    riel/              componentes del dominio: lienzo de góndola, diff de planograma, glifos, tablas
    analisis/, alertas/, medicion/, captura/   pantallas compuestas
    shell/             barra lateral, encabezados, espacios de logo
    ui/                componentes de terceros (shadcn/ui y Cult UI), con ajustes marcados "Ajuste Riel"
  lib/
    validar-foto.ts    protocolo de captura evaluado en el navegador
    captura/           captura guiada: medidas y umbrales, lectura de píxeles, sensores y cámara
    acceso/modo.ts     interruptor de cuentas (hoy sin cuentas: la web abre en el panel)
    formato.ts         números y fechas es-CO
```

## Decisiones que conviene conocer

- **El dominio no depende de la UI.** `src/domain` es TypeScript puro: el día que exista el modelo, sus salidas reemplazan a `mediciones.ts` y todo lo demás sigue igual.
- **Los planogramas cumplen sus propios mínimos solo con dos supuestos** (D4: el exhibidor de Espalda y Cuello cuenta como cara; D6: AdviTabs apilado sin cubo cuenta). Ambos se marcan para el auditor. Ver `docs/PLANTEAMIENTO.md`.
- **El sistema propone, el auditor decide.** Cada dictamen trae marcas de duda; la auditoría ciega oculta toda la propuesta para medir el sesgo de automatización.
- **`src/components/ui` es código de terceros.** ESLint relaja ahí algunas reglas para no reescribir la librería.

## Logos

Coloca los archivos en `public/brand/` (ver `public/brand/LEEME.md`).
