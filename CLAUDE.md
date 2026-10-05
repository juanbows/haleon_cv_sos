# Contexto para retomar el trabajo

Este archivo resume lo necesario para continuar el proyecto en una sesión nueva o en otra máquina. El detalle vive en los documentos enlazados; aquí está el estado, las reglas de trabajo y lo pendiente.

**Última actualización:** 2026-10-05

## Qué es

Sistema de apoyo a la auditoría del **Plan Victoria** de Haleon en droguerías independientes de Colombia, ejecutado por **Eficacia** (trade marketing). Nombre de trabajo del producto: **Riel**.

- Cada droguería (PDV) tiene N **entrepaños asignados a Haleon**. Se cuentan **caras por grupo** (Dolex Verdes, Dolex Rojos, Advil Adultos, Niños, Antigripales, Scott, Centrum…) contra los **mínimos** de su categoría (Diamante, Oro, Plata, Bronce) y su región (Costa o resto del país). El documento también fija el **orden** y la **posición** de cada producto (planograma).
- La competencia es **Haleon contra Haleon**. Un producto no Haleon dentro de un entrepaño asignado genera una **alerta de intruso**; no se clasifica ni se cuenta. La competencia fuera del entrepaño o recortada en el borde se ignora.
- Granularidad: **SKU sin presentación** (20, 40 o 200 tabletas da igual).
- La categoría es de inscripción, no la asigna el sistema. El sistema aporta el **indicador de exhibición** (50 de 100 puntos).
- **El sistema propone y el auditor decide.** Es un apoyo para clasificar, no dictamina pagos.
- Hoy hay **11 PDV** en el programa. Las fotos las toma el equipo de campo, las envía como archivo a un grupo y el usuario las sube.

## Estado actual

| Frente | Estado | Documento |
|---|---|---|
| Modelo de visión | **En definición.** No se ha entrenado ni escrito código de ML. El análisis de fallas (§4.2) está pendiente de validar con los registros de auditoría | [docs/PLANTEAMIENTO.md](docs/PLANTEAMIENTO.md) (§0.1 es el resumen vigente) |
| App web | **Prototipo navegable** con datos de demostración y motor de reglas real. Sin inicio de sesión | [web/README.md](web/README.md) |
| Datos | **Arquitectura diseñada** sobre Supabase. No hay proyecto creado ni vinculado | [docs/ARQUITECTURA_DATOS.md](docs/ARQUITECTURA_DATOS.md) |
| Identidad visual | Definida: Haleon `#30EA03` sobre tinta `#0B0D0B`, Eficacia `#1E5DA1`→`#13B8EC`, Archivo + JetBrains Mono | [docs/diseno/IDENTIDAD_VISUAL.md](docs/diseno/IDENTIDAD_VISUAL.md) |

## Reglas de trabajo

- **Modelo: documentar antes de desarrollar.** No entrenar, no montar baselines ni escribir código de ML hasta que el usuario lo pida. Las ideas y decisiones se agregan a `docs/PLANTEAMIENTO.md` y se registran en la bitácora (§11).
- **App web: una pieza a la vez.** El usuario pide los apartados uno por uno; desarrollar lo pedido sin adelantar ni analizar los demás. Verificar en el navegador con capturas antes de dar algo por terminado.
- **Supabase:** no crear ni vincular el proyecto, ni aplicar migraciones, sin pedido explícito. El orden propuesto está en `docs/ARQUITECTURA_DATOS.md` §9.
- **Confidencialidad:** el PDF del Plan Victoria es material interno con prohibición de reproducción. **Nunca se versiona** (`*.pdf` y `datos/` están en `.gitignore`). En el repositorio solo viven las reglas extraídas. Lo mismo vale para las fotos reales y los registros de auditoría.
- **Commits y push** solo cuando el usuario los pida.
- **Next.js 16** cambia varias APIs: antes de tocar código de `web/`, leer `web/AGENTS.md` y la guía en `web/node_modules/next/dist/docs/`.
- **Idioma:** documentos, interfaz y código de dominio en español (es-CO).
- **La métrica que decide el éxito** es la coincidencia del dictamen cumple/no cumple por grupo con el auditor, y el tiempo ahorrado. No el mAP ni el top-1.

## Mapa del repositorio

```
CLAUDE.md                   este archivo
README.md                   presentación del repositorio
docs/
  PLANTEAMIENTO.md          documento vivo: alcance, evidencia, Plan Victoria transcrito (§2.8),
                            estrategia de modelado (§4.1), análisis de fallas (§4.2), componentes,
                            decisiones, riesgos, preguntas abiertas y bitácora (§11)
  ARQUITECTURA_DATOS.md     almacenamiento y gestión de datos en Supabase
  diseno/                   identidad visual, prompt y mockup inicial
web/                        app Next.js 16 (ver web/README.md)
  src/domain/               Plan Victoria como datos + motor de reglas (TypeScript puro, sin UI)
  scripts/                  verificación del motor, fotos de prueba y capturas de pantalla
datos/                      NO se versiona: PDF del plan (datos/referencia/), fotos y registros
```

## Cómo trabajar

```bash
cd web
npm install
npx playwright install chromium   # solo la primera vez, para las capturas

npm run dev            # http://localhost:3000
npm run verificar      # motor de reglas: los 16 planogramas cumplen sus mínimos + resumen de la demo
npm run fotos-prueba   # genera en .pruebas/ una foto válida y una reenviada por WhatsApp
npm run captura -- http://localhost:3000/panorama .pruebas/panorama.png   # captura y errores de consola
npm run lint
npm run build
```

Resultado esperado de `npm run verificar`: todos los planogramas cumplen, con los supuestos D4 y D6 marcados; la demo tiene 9 grupos bajo mínimo en 6 droguerías y 3 intrusos.

## Pendiente

**Esperando al usuario o a Haleon**
- [ ] **Los 2 últimos registros de auditoría** del plan. Al recibirlos: contrastarlos contra las reglas del motor, ver qué edición SWAT aplicaba, si traen fotos y cómo se calcula el puntaje. Definen el importador (`historico` en la arquitectura de datos) y la primera verdad de campo.
- [ ] **Discrepancias del documento** (D1–D6, `docs/PLANTEAMIENTO.md` §2.8): sobre todo D4 (¿el exhibidor de Espalda y Cuello cuenta como cara?) y D6 (¿AdviTabs apilado sin cubo cuenta?). Los 16 planogramas solo cumplen sus propios mínimos asumiendo ambas.
- [ ] **Fórmula del puntaje de exhibición** (§6.13) y si el **orden** puntúa (§6.15). Hoy el puntaje es provisional: grupos que cumplen / grupos totales × 50.
- [ ] Resto de preguntas abiertas: `docs/PLANTEAMIENTO.md` §11 y `docs/ARQUITECTURA_DATOS.md` §10 (dueño de los datos, región, quién firma el dictamen, retención de fotos).
- [ ] **Logos** de Haleon y Eficacia en `web/public/brand/` (ver `LEEME.md` ahí).

**Siguientes pasos posibles** (solo cuando se pidan)
- Fase D0 de datos: proyecto Supabase, migraciones mínimas, RLS, buckets y semilla desde `web/src/domain`.
- Conectar la app a Supabase (D1) e inicio de sesión.
- Validar el análisis de fallas con los registros reales y ajustar el planteamiento del modelo.

## Glosario

| Término | Significado |
|---|---|
| PDV | Punto de venta: cada droguería del programa |
| Entrepaño | Repisa de la góndola. Los asignados a Haleon se identifican por el **riel** promocional |
| Cara | Unidad frontal visible de un producto; lo que se cuenta |
| Grupo | Familia de SKUs con un mínimo de caras (p. ej. Dolex Verdes) |
| Ficha | Categoría, región, variante de cubo y tipo de mueble de un PDV en un mes |
| Planograma | Orden y posición prescritos para cada entrepaño según la ficha |
| SWAT | Edición del Plan Victoria; la vigente es SWAT 3 (julio de 2026) |
| D1–D6 | Contradicciones encontradas en el documento del plan, con el supuesto que usa el motor |
| Auditoría ciega | Revisión en la que el auditor cuenta sin ver la propuesta del sistema, para medir el sesgo de automatización |
