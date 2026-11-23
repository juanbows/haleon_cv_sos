# Contexto para retomar el trabajo

Este archivo resume lo necesario para continuar el proyecto en una sesión nueva o en otra máquina. El detalle vive en los documentos enlazados; aquí está el estado, las reglas de trabajo, las decisiones tomadas y lo pendiente.

**Última actualización:** 2026-11-23 (caso F11 y láminas para presentar; el 2026-11-20, cuentas reactivadas y web desplegada en Vercel)

## Qué es

Sistema de apoyo a la auditoría del **Plan Victoria** de Haleon en droguerías independientes de Colombia, ejecutado por **Eficacia** (trade marketing). En pantalla el producto se llama **Plan Victoria**, con la frase **"Cada cara cuenta."** "Riel" queda como nombre interno del código y de los documentos.

- Cada droguería (PDV) tiene N **entrepaños asignados a Haleon**. Se cuentan **caras por grupo** (Dolex Verdes, Dolex Rojos, Advil Adultos, Niños, Antigripales, Scott, Centrum…) contra los **mínimos** de su categoría (Diamante, Oro, Plata, Bronce) y su región (Costa o resto del país). El documento también fija el **orden** y la **posición** de cada producto (planograma).
- La competencia es **Haleon contra Haleon**. Un producto no Haleon dentro de un entrepaño asignado genera una **alerta de intruso**; no se clasifica ni se cuenta. La competencia fuera del entrepaño o recortada en el borde se ignora.
- Granularidad: **SKU sin presentación** (20, 40 o 200 tabletas da igual).
- La categoría es de inscripción, no la asigna el sistema. El sistema aporta el **indicador de exhibición** (50 de 100 puntos).
- **El sistema propone y el auditor decide.** Es un apoyo para clasificar, no dictamina pagos.
- Hoy hay **11 PDV** en el programa. Hay **dos flujos de fotos** (2026-11-17):
  - **Entrenamiento:** el equipo de campo (Android) toma las fotos, las envía a un grupo de WhatsApp **como documento** (así conservan resolución y EXIF) y el usuario las descarga. También se fotografían droguerías fuera del programa.
  - **Seguimiento mensual:** un analista sube a la web **una foto por droguería al mes**, tomada en el punto con la captura guiada o cargada. No pasa por WhatsApp ([docs/CAPTURA_GUIADA.md](docs/CAPTURA_GUIADA.md) §5.2).

## Estado actual

| Frente | Estado | Documento |
|---|---|---|
| Modelo de visión | **En definición.** No se ha entrenado nada; hay banco de pruebas y una cadena sin entrenar. Plan de construcción y analítica en su versión 3, sobre 36 fotos de captura propia (originales de 9–12 MP), con **solución recomendada tras revisar el estado del arte** (MODELO §14 y docs/INVESTIGACION_MODELO.md). **Primeras pruebas** (docs/PRUEBAS_MODELO.md):
  - banco de 16 fotos y 1.551 cajas verificadas;
  - **E1 pasa con SigLIP2:** grupo 98,5 % sin entrenar;
  - E2 (texto) no pasa;
  - el detector encuentra el 97,4 % de las cajas Haleon;
  - **E6a** (conteo con la cadena completa, sin zona): indicador del dictamen 96 % con revisión, pasa 3 de 4 criterios;
  - **E6b** (dentro de la zona del riel): con zona marcada a mano pasa todo (dictamen 96,7 %, IC 95 % [94,0 %, 99,0 %] por visita); con zona automática por OCR no pasa (74 % de zonas).
  - **Revisión independiente** (PRUEBAS_MODELO §8, 2026-10-26): cifras reproducidas; **intruso = competencia dentro del tramo y al frente** (16 en el banco): recall 100 %, precisión 31 % con todas las rechazadas y 76 % con la regla exploratoria de primera fila. El banco tiene 11 visitas. **Ficha por foto** (`ml/experimentos/ficha.py`) y **duda por grupo** (exploratorio): carga de revisión de 20 % a 11 % con el mismo acierto.
  - **Opción guardada: Claude como revisor de dudas con Claude Code en consola** (`claude -p`, suscripción, sin API; MODELO §13.1). Prueba de humo (PRUEBAS_MODELO §10): funciona; 1 foto, 23 recortes, 53 s, ~US$ 0,40 equivalentes. Corrige variantes y Haleon falsos; no ve frente o fondo. E8 real pide validación humana.
  - **Revisión con Claude Code sobre la cadena en fotos de campo** (PRUEBAS_MODELO §11.6, 2026-11-18/19): dudas con recortes más la región Haleon con cuadrícula (productos sin caja, cajas dobles, no Haleon); las reglas las aplica el código y **Claude identifica, el detector ubica**. **Versión 3 en las 33 fotos del lote 01:** dictamen igual a la verdad de 90,5 % a 98,9 %, grupos exactos de 58 % a 92 %, cajas por revisar de 557 a 29; 41 min y ~US$ 13,5 equivalentes. **Prueba ciega en la tanda 1** (no se usó para ajustar): de 93,6 % a 98,2 % (99,3 % tras corregir errores de la verdad que Claude encontró). Comparación circular: falta la validación humana (74 casillas listas). Una tanda cabe en una ventana de uso de 5 horas de la suscripción; dos seguidas, no. **Caso para presentar** (§11.7, 2026-11-23): F11, 63 caras en 12 grupos, todo exacto, en tres láminas de `ml/.salidas/revision/lote-01/presentacion/` (`ml/revision/presentacion.py`); es el mejor caso, no el promedio.
  - **E7** (caras válidas, PRUEBAS_MODELO §9): estructura por geometría + `evaluarCaja` del motor (`web/scripts/evaluar-cajas.ts`). 83,3 % de celdas exactas (66,7 % con cajas visibles), estructura 92,1 %, dictamen 92,5 %: **no pasa** el 95 %. Con base de repisa inclinada (exploratorio): 88,5 %, 97,5 % y 95,1 %.
  - **Hoja de ruta de mejoras** (PRUEBAS_MODELO §7):
    1. zona del riel (detector de rieles E4, separar cabezotes y avisos, alto por sección);
    2. caras válidas (E7: apilados, parados, cubos, fila de atrás; conectar el motor);
    3. ajuste del detector (E3);
    4. galería y calidad;
    5. validez de la medición (campaña de fotos, segundo etiquetador, conteo del auditor). Las fotos de agosto son solo ejemplo del formato: no se entrena con ellas. Cómputo: análisis e inferencia en CPU en este equipo; entrenamiento en otro equipo con GPU y el mismo repositorio. **Primera prueba en CPU** con modelos preentrenados, sin entrenar (`ml/prueba_cpu/`, resultado en MODELO §12): 29/29 rieles leídos por OCR, ~7 s por foto. Fase siguiente: M0, protocolo de captura y campaña de fotos | [docs/PLANTEAMIENTO.md](docs/PLANTEAMIENTO.md) (§0.1 y §2.9), [docs/MODELO.md](docs/MODELO.md) |
| App web | **Prototipo navegable** con datos de demostración y motor de reglas real. **Cuentas reactivadas (2026-11-20)**: `CON_CUENTAS = true` en `web/src/lib/acceso/modo.ts`; el panel exige sesión y la web abre en el ingreso (entre el 2026-11-17 y el 2026-11-20 estuvieron ocultas). **Desplegada en Vercel** en https://plan-victoria.vercel.app (proyecto `plan-victoria`, equipo `juanbows-projects`, funciones en `iad1`, junto a Supabase): se despliega con la CLI desde `web/`, no hay integración con GitHub. **Responsive para teléfono y tableta** (barra superior con menú bajo 1024 px). **Captura guiada, fase 1** ([docs/CAPTURA_GUIADA.md](docs/CAPTURA_GUIADA.md)): cámara en vivo con recuadro, nivel e indicadores reales (nivel, de frente, quieto, nitidez calibrada, luz), revisión de cada foto y nombre estándar. **Nueva medición** (seguimiento del analista, CAPTURA_GUIADA §5.4): ficha obligatoria confirmada antes de agregar fotos, fotos por sección (OTC, Cuidado Oral, Today) tomadas en el punto o cargadas, con la misma revisión de calidad y su nombre estándar; todo queda en el navegador (todavía no se sube a Supabase). Pantalla de carga animada al abrir. Las pantallas del panel todavía muestran datos de demostración | [web/README.md](web/README.md), [docs/ACCESO_Y_SEGURIDAD.md](docs/ACCESO_Y_SEGURIDAD.md) §6–§8 |
| Datos | **Fase D0 creada** en el proyecto Supabase `svpdgcollmmvyxfvtast` (us-east-1): 43 tablas en 8 esquemas, todas con RLS, 6 buckets privados, hook de token, registro directo y semilla del Plan Victoria SWAT 3. 54 pruebas de comportamiento pasan y el asesor de Supabase solo avisa de la protección de contraseñas filtradas (plan Pro; la app ya la hace por su cuenta). La app aún **no lee** datos de la base: no hay esquema `api` expuesto (fase D1) | [docs/ARQUITECTURA_DATOS.md](docs/ARQUITECTURA_DATOS.md) §11 |
| Identidad visual | Haleon `#30EA03` sobre tinta `#0B0D0B`, Eficacia `#1E5DA1`→`#13B8EC`, Archivo + JetBrains Mono. Logos reales en `web/public/brand/` | [docs/diseno/IDENTIDAD_VISUAL.md](docs/diseno/IDENTIDAD_VISUAL.md) |

## Reglas de trabajo

- **Modelo: documentar antes de desarrollar.** No entrenar, no montar baselines ni escribir código de ML hasta que el usuario lo pida. El 2026-10-13 pidió la prueba en CPU con modelos preentrenados (`ml/prueba_cpu/`). El entrenamiento sigue esperando su pedido y se hará en el equipo con GPU. Las ideas y decisiones se agregan a `docs/PLANTEAMIENTO.md` y se registran en la bitácora (§11).
- **App web: una pieza a la vez.** El usuario pide los apartados uno por uno; desarrollar lo pedido sin adelantar ni analizar los demás. Verificar en el navegador con capturas (`npm run captura`) antes de dar algo por terminado, al tamaño de pantalla del usuario (≈1342 × 600) y en teléfono (390 × 844).
- **Acceso simple, datos protegidos.** El usuario descartó segundo factor, códigos, apps autenticadoras, ingreso con Google, confirmación de correo y lista de dominios. No volver a proponerlos como requisito. La seguridad va del lado de los datos: RLS por rol y programa, Storage privado con URLs firmadas cortas, trazabilidad, secretos fuera del navegador.
- **Supabase:** la app se conecta por `web/.env.local` (versionado: el repositorio es privado y el usuario pidió subir todos los `.env`). No aplicar migraciones ni cambiar ajustes del proyecto sin pedido explícito. Toda migración nueva sigue estos pasos:
  - archivo nuevo en `supabase/migrations/`; nunca editar una ya aplicada;
  - prueba en seco dentro de una transacción que se deshace;
  - `npm run supabase:pruebas`;
  - `npx supabase db advisors --linked`.

  Además:
  - políticas RLS una por comando, nunca `for all`;
  - funciones nuevas con `set search_path = ''` y sin EXECUTE para PUBLIC;
  - en variables `NEXT_PUBLIC_` solo va la clave publicable, jamás la secreta.
- **Datos de prueba:** las cuentas temporales que se creen para probar (p. ej. `prueba-…@example.com`) se borran al terminar (`delete from auth.users where email = …`). Las capturas van a `web/.pruebas/` (ignorada).
- **Confidencialidad:**
  - **El repositorio de GitHub es privado** y solo lo usa el usuario. Por su decisión (2026-10-21) se versiona todo lo necesario para trabajar desde otra máquina:
    - el PDF del plan (material interno de Haleon con prohibición de reproducción);
    - las fotos reales (`datos/`, `mock de fotos/`);
    - los registros de auditoría;
    - `web/.env.local` y cualquier otro `.env` (decisión del 2026-10-26: "subir absolutamente todo");
    - desde el 2026-10-26, también las salidas de las pruebas (`ml/.salidas/`), las capturas (`web/.pruebas/`) y `supabase/.temp/`.
  - **Solo se excluye lo que se regenera con un comando y supera los límites de GitHub:** `ml/.venv/` (≈ 1,8 GB), `web/.next/` (≈ 0,9 GB), `node_modules/`, `__pycache__/` y los `Zone.Identifier` de Windows.
  - **No hacer público el repositorio, no agregar colaboradores y no copiar estos archivos a otro lugar** sin revisar esta decisión con el usuario.
  - En los **documentos** se siguen sin escribir nombres de droguerías, personas, direcciones ni correos.
  - El correo del administrador no se escribe en el repositorio.
- **Commits y push** solo cuando el usuario los pida.
- **Next.js 16** cambia varias APIs (por ejemplo, `middleware` ahora es `proxy.ts`): antes de tocar código de `web/`, leer `web/AGENTS.md` y la guía en `web/node_modules/next/dist/docs/`.
- **Idioma:** documentos, interfaz y código de dominio en español (es-CO).
- **Claude en el chat como analista de imágenes** (MODELO §16): revisa propuestas de la máquina en hojas numeradas, nunca cuenta caras desde cero ni decide reglas del negocio; cada etiqueta guarda su fuente; nada entra al entrenamiento sin revisión; la evaluación va aparte y en parte a ciegas.
- **La métrica que decide el éxito** es la coincidencia del dictamen cumple/no cumple por grupo con el auditor, y el tiempo ahorrado. No el mAP ni el top-1.
- **El usuario dicta por voz:** algunos términos técnicos llegan mal transcritos ("punto M" = `.env`). Interpretarlos por contexto.

## Decisiones de acceso (2026-10-06)

Detalle y razones en [docs/ACCESO_Y_SEGURIDAD.md](docs/ACCESO_Y_SEGURIDAD.md).

| Tema | Decisión |
|---|---|
| Pasarela | Supabase Auth: correo corporativo y contraseña de al menos 12 caracteres. Se rechazan contraseñas filtradas consultando Have I Been Pwned desde el servidor |
| Registro | **Directo**, sin confirmación de correo ni lista de dominios. El disparador `core.crear_perfil` crea el perfil como **supervisor** del Plan Victoria, con acceso a todas las droguerías. Solo tendrán el enlace cargos administrativos |
| Administrador principal | **Hoy no hay ninguno (2026-11-20).** La cuenta que se había promovido a `admin` con SQL era la única del proyecto y se borró por pedido del usuario para recrearla como cuenta de ejemplo (queda como supervisor). Para promover a alguien: `update core.usuario set rol = 'admin' where id = (select id from auth.users where email = '…')` |
| Sesión | Abrir la web (`/`) o `/ingresar` **cierra la sesión** y muestra el ingreso. Las cookies son `HttpOnly`, `SameSite=Lax` y **de navegador**: se pierden al cerrarlo. Recargar dentro del panel no saca a nadie |
| Cuenta desactivada | `core.usuario.activo = false` corta el acceso de inmediato y muestra `/pendiente` ("Cuenta sin acceso") |
| Aviso de privacidad | Mínimo: casilla sin marcar al registrarse. **Responsable del tratamiento: Eficacia.** La aceptación (versión y fecha) queda en `user_metadata.aviso_privacidad` |
| Riesgo aceptado | Quien consiga el enlace puede crearse una cuenta y ver toda la información. Si el enlace circula de más, se limita por dominio con el hook *Before User Created* o se vuelve a la revisión previa quitando el disparador |

**Ajustes vigentes de Auth en Supabase:**
- confirmación de correo **desactivada**;
- contraseña mínima de **12** caracteres;
- redirecciones permitidas a `http://localhost:3000/**` (falta `https://plan-victoria.vercel.app/**`);
- URL del sitio `http://localhost:3000`;
- hook de token registrado en `pg-functions://postgres/app/custom_access_token_hook`, que lleva rol, programa y nombre al token.

**Pendiente por el despliegue en Vercel:** agregar `https://plan-victoria.vercel.app/**` a las redirecciones y decidir la URL del sitio. Mientras no se haga, el enlace de "recuperar contraseña" pedido desde Vercel apunta a localhost; el ingreso y el registro no dependen de esto.

## Interfaz de acceso

> **Con cuentas desde el 2026-11-20** (`CON_CUENTAS = true`, `web/src/lib/acceso/modo.ts`), por pedido del usuario para desplegar en Vercel. Entre el 2026-11-17 y el 2026-11-20 estuvieron apagadas (rama `frontend`): con `false`, las pantallas de acceso redirigen al Panorama y todo el panel usa la sesión de demostración.

- **Pantallas** en `web/src/app/(acceso)/`: `/ingresar`, `/registro`, `/recuperar`, `/restablecer` y `/pendiente`, más `/auth/confirmar`, que canjea el enlace de recuperación.
- **Diseño de la pantalla de acceso:**
  - Base: pantalla 6 del mockup.
  - Izquierda, la vitrina oscura animada "vista máquina": rieles, productos en *dither*, detecciones con corchetes y el titular "Cada entrepaño Haleon, verificado antes de que alguien lo pida."
  - Derecha, en papel: título "Plan Victoria" con letras que suben y un destello verde ocasional, la frase "Cada cara cuenta." en peso ligero, una línea gris y el formulario, alineados a la izquierda.
  - Logos en la esquina superior derecha.
- **Lo que el usuario pidió quitar** (no volver a ponerlo): la línea verde junto al título, la etiqueta "Acceso · Haleon × Eficacia" y la línea "Vista máquina · ciclo N".
- **Pantalla de carga** en `web/src/components/carga/`, inspirada en `docs/diseno/pantalla-carga-mock.jpeg`. Se muestra una vez por pestaña. Lleva:
  - anillo doble con estelas de energía;
  - logos en neón (`*-neon.png`, generados con `npm run logos:neon`);
  - el texto en dos líneas "Cargando Plan Victoria / Espere un momento…".

  El marco quedó sobrio a propósito: el usuario no pidió el borde de neón del mock.
- **Logos:**
  - Originales en `logos/`; versiones recortadas y sin fondo en `web/public/brand/`.
  - Eficacia se dibuja 1,6 veces más alto que Haleon para equilibrarlos (`logo-slot.tsx`).

## Mapa del repositorio

```
CLAUDE.md                   este archivo
README.md                   presentación del repositorio
logos/                      logos originales de Haleon y Eficacia (fuente de web/public/brand/)
docs/
  PLANTEAMIENTO.md          documento vivo: alcance, evidencia, Plan Victoria transcrito (§2.8),
                            estrategia de modelado (§4.1), análisis de fallas (§4.2), componentes,
                            decisiones, riesgos, preguntas abiertas y bitácora (§11)
  ARQUITECTURA_DATOS.md     almacenamiento y gestión de datos en Supabase (D0 implementada: §11)
  ACCESO_Y_SEGURIDAD.md     registro, inicio de sesión, sesión y protección contra filtraciones
  MODELO.md                 construcción y analítica del modelo: pipeline, protocolo, datos, evaluación, prueba en CPU (§12)
  INVESTIGACION_MODELO.md   investigación completa del modelo: contexto, estado del arte 2024–2026 con cifras y
                            verificación, solución por piezas, experimentos E1–E5, licencias y 36 referencias
  PRUEBAS_MODELO.md         pruebas del planteamiento: banco, protocolo con criterios previos, resultados E1/E2/E3/E6a/E6b,
                            y la hoja de ruta de mejoras del modelo (§7)
  CATALOGO_PRODUCTOS.md     lista cerrada de productos (33), apariencias, textos (es/en), confusores y registro de decisiones (DC-n)
  CAPTURA_GUIADA.md         asistente de cámara: qué mide en vivo, umbrales calibrados, límites del navegador, fase 2 con rieles
  diseno/                   identidad visual, prompt y mockup inicial, mock de la pantalla de carga
supabase/                   CLI de Supabase, vinculada a svpdgcollmmvyxfvtast
  migrations/               esquema de la base; la semilla del plan se genera desde web/src/domain
  pruebas/estructura.sql    54 pruebas de RLS e integridad (se deshacen al terminar)
  seed.sql                  PDV de demostración, solo para una base local
web/                        app Next.js 16 (ver web/README.md)
  src/domain/               Plan Victoria como datos + motor de reglas (TypeScript puro, sin UI)
  src/app/(acceso)/         pantallas de ingreso, registro, recuperación y cuenta sin acceso
  src/app/(app)/ (oscuro)/  panel (exige sesión y rol)
  src/components/acceso/    vitrina animada, formularios, encabezado
  src/components/carga/     pantalla de carga
  src/lib/acceso/           sesión del servidor (getClaims), acciones, reglas de contraseña, rutas
  src/lib/supabase/         clientes, cookies, tipos generados y chequeo de coherencia con el dominio
  src/proxy.ts              refresca la sesión, redirige al ingreso y cierra la sesión al abrir la web
  scripts/                  verificación del motor, semilla, pruebas de Supabase, fotos de prueba, capturas
ml/                         código de visión: prueba_cpu/ (OCR + detector preentrenados), experimentos/ (banco de
                            pruebas: visitas, candidatos, etiquetado, E1), captura/ (calibración de nitidez y luz de la
                            captura guiada y videos de la cámara falsa), revision/ (campaña: cadena por lote, hojas
                            para el chat, lupa, etiquetas y medida por tanda), analisis_claude/ (API de
                            Claude, INACTIVO por costo: el análisis se hace en el chat), requirements-cpu.txt,
                            descargar_pesos.sh; ml/.salidas/ (resultados, embeddings, hojas, mapas; índice en LEEME.md) SÍ se
                            versiona; ml/.venv/ (1,8 GB) no
datos/                      PDF del plan (datos/referencia/), registros, fotos de agosto, pesos (datos/modelos/) y
                            etiquetas verificadas (datos/etiquetas/), lotes de la campaña (datos/campana/); versionado (repo privado)
mock de fotos/              36 fotos ilustrativas (octubre), separadas de forma provisional; no son el lote de entrenamiento; versionado
```

## Cómo trabajar

```bash
cd web
npm install
npx playwright install chromium   # solo la primera vez, para las capturas

npm run dev            # http://localhost:3000
npm run verificar      # motor de reglas: los 16 planogramas cumplen sus mínimos + resumen de la demo
npm run fotos-prueba   # genera en .pruebas/ una foto válida y una reenviada por WhatsApp
npm run captura -- http://localhost:3000/panorama .pruebas/panorama.png 1342 601 3000   # captura y errores de consola
npm run probar:captura    # captura guiada con cámara falsa y sensores simulados (docs/CAPTURA_GUIADA.md §8)
npm run supabase:probar   # comprueba web/.env.local contra el proyecto de Supabase
npm run supabase:pruebas  # 54 pruebas de RLS e integridad contra la base (no dejan datos)
npm run supabase:tipos    # regenera src/lib/supabase/tipos-bd.ts tras una migración
npm run semilla           # regenera la migración de semilla del plan desde el dominio
npm run lint
npm run build
vercel deploy --prod   # desde web/: despliega a https://plan-victoria.vercel.app (ver abajo)

# Visión, prueba en CPU: desde la RAÍZ del repositorio, no desde web/ (ver ml/README.md)
python3 -m venv ml/.venv && ml/.venv/bin/pip install -r ml/requirements-cpu.txt
ml/descargar_pesos.sh                       # detector SKU-110K a datos/modelos/, con sha256
ml/.venv/bin/python ml/prueba_cpu/correr.py # ~5 min para 36 fotos; salidas en ml/.salidas/
ml/.venv/bin/python ml/experimentos/e1_identidad.py   # prueba E1/E2 (~10 min); ver ml/experimentos/README.md
ml/.venv/bin/python ml/experimentos/e6_conteo.py      # prueba E6a, conteo con la cadena (~2 min, usa los embeddings de E1)
ml/.venv/bin/python ml/experimentos/e6b_zona.py       # prueba E6b, conteo dentro de la zona (manual y automática)
ml/.venv/bin/python ml/experimentos/ficha.py          # ficha por foto: la cadena como la vería el auditor (salidas en fichas/)
ml/.venv/bin/python ml/experimentos/e7_caras.py       # prueba E7, caras válidas con el motor de la app (necesita npm install en web/)
ml/.venv/bin/python ml/experimentos/revision_claude.py FOTO   # opción: Claude Code en consola revisa las cajas en duda (usa la suscripción)
ml/.venv/bin/python ml/captura/calibrar_calidad.py   # calibra nitidez y luz de la captura guiada con mock de fotos/
ml/.venv/bin/python ml/captura/videos_prueba.py      # rehace los videos de la cámara falsa (web/.pruebas/captura/)

# Campaña: lotes del grupo de WhatsApp descomprimidos en datos/campana/<lote>/ (ver ml/revision/README.md)
ml/.venv/bin/python ml/revision/inventario.py datos/campana/lote-01
ml/.venv/bin/python ml/revision/rieles_lote.py datos/campana/lote-01
ml/.venv/bin/python ml/revision/clasificar.py datos/campana/lote-01
ml/.venv/bin/python ml/revision/cadena_lote.py datos/campana/lote-01      # cadena sin entrenar sobre las fotos con zona
ml/.venv/bin/python ml/revision/paquetes.py datos/campana/lote-01 --tanda 2   # hojas de revisión para el chat
ml/.venv/bin/python ml/revision/lupa.py datos/campana/lote-01 contexto F20#15 # dudas a resolución completa
ml/.venv/bin/python ml/revision/etiquetar_lote.py datos/campana/lote-01 F20 "15 RA; 16 X"   # o --archivo …json; y --aceptar tanda-N
ml/.venv/bin/python ml/revision/medir_tanda.py datos/campana/lote-01 tanda-2   # qué tan bien propuso la cadena
ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20   # ficha de una foto: lo que vería el auditor y sus errores
ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 F20   # Claude Code en consola revisa la foto (suscripción)
ml/.venv/bin/python ml/revision/revision_claude_lote.py datos/campana/lote-01 --tanda tanda-1 --propuestas propuestas   # una tanda; se detiene al agotar el límite
ml/.venv/bin/python ml/revision/ficha_lote.py datos/campana/lote-01 F20 --claude   # la ficha con la revisión de Claude aplicada
ml/.venv/bin/python ml/revision/medir_claude.py datos/campana/lote-01 tanda-2      # cadena sola frente a cadena + Claude en la tanda
ml/.venv/bin/python ml/revision/validacion_claude.py datos/campana/lote-01 tanda-2 # hojas para validar a mano los cambios de Claude
ml/.venv/bin/python ml/revision/presentacion.py datos/campana/lote-01 F11 --propuestas propuestas   # láminas 16:9 de un caso (fuentes de web/.next: npm run build antes)

# SQL contra la base (desde web/; la CLI encuentra ../supabase)
npx supabase db query --linked -o json "select …"
npx supabase db push --linked        # aplica migraciones nuevas
npx supabase db advisors --linked    # asesor de seguridad y rendimiento
```

Resultado esperado de `npm run verificar`: todos los planogramas cumplen, con los supuestos D4 y D6 marcados; la demo tiene 9 grupos bajo mínimo en 6 droguerías y 3 intrusos.

### En una máquina nueva

1. `cd web && npm install && npx playwright install chromium`. Se recomienda Node 22: `@supabase/supabase-js` dejará de soportar Node 20.
2. **Iniciar sesión en la CLI de Supabase** con la cuenta dueña del proyecto: `npx supabase login`. Si no hay terminal interactiva (como al trabajar con un agente), correrlo con `--no-browser` dentro de una pseudoterminal (`script -qfec "…/supabase login --no-browser" log`). Luego abrir el enlace en el navegador y escribir el código de verificación.
3. Vincular desde la raíz: `npx --prefix web supabase link --project-ref svpdgcollmmvyxfvtast`.
4. `web/.env.local` ya viene en el repositorio (privado), con la URL y la clave publicable. Si hiciera falta rehacerlo: a partir de `web/.env.example`, con la clave de `npx supabase projects api-keys --project-ref svpdgcollmmvyxfvtast`. Nunca usar la secreta.
5. `npm run supabase:probar`, `npm run supabase:pruebas` y `npm run dev`.
6. El PDF del plan, los registros, las fotos, los pesos del detector, las etiquetas y las salidas de las pruebas **ya vienen en el repositorio** (`datos/`, `mock de fotos/`, `ml/.salidas/`). Solo hay que rehacer los entornos, que no caben en GitHub (`ml/.venv/` ≈ 6 GB, `web/node_modules/` ≈ 1 GB):
   - **Python 3.12** (`rapidocr-onnxruntime` no instala en 3.13 o superior). Si el sistema trae otra versión: `pip install uv && uv python install 3.12 && uv venv --python 3.12 ml/.venv`; si no, `python3 -m venv ml/.venv`. Luego `ml/.venv/bin/python -m ensurepip` (los entornos de uv no traen pip) y `ml/.venv/bin/python -m pip install -r ml/requirements-cpu.txt`.
   - **En el equipo con GPU**, después: `ml/.venv/bin/python -m pip install torch==2.14.1 torchvision==0.29.1` (de PyPI, con CUDA 13; probado con una RTX 4060).
   - `cd web && npm install`: también lo necesita la prueba E7, que llama al motor de reglas con `npx tsx`.
   - La herramienta de anotación con Label Studio (sesión del 2026-10-21) está en la rama `respaldo/anotacion-label-studio`, no en `main`.
7. **En el equipo de entrenamiento (con GPU):** las fotos, etiquetas y pesos viajan por git. Un archivo de más de 100 MB (pesos grandes) necesita Git LFS o copia a mano (`docs/MODELO.md` §6.1).

### Desplegar en Vercel

- **Proyecto `plan-victoria`** en el equipo `juanbows-projects` de Vercel (la CLI ya tiene la sesión). Producción: https://plan-victoria.vercel.app. Ese equipo tiene proyectos de otros clientes: no tocarlos.
- **Desplegar:** `cd web && vercel deploy --prod`. Sube `web/` sin lo que excluye `web/.vercelignore` (`.env*`, `.pruebas/`, `.next/`, `node_modules/`) y compila en Vercel. Lo desplegado puede no coincidir con lo que hay en git: no hay integración con GitHub, a propósito, para que Vercel no lea el repositorio entero.
- **Variables:** `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, cargadas en Vercel para producción y desarrollo (`vercel env ls`). Solo la clave publicable.
- **Cuidado:** `vercel link` (y `vercel env pull`) escribe un `VERCEL_OIDC_TOKEN` en `web/.env.local` y agrega `.env*` a `web/.gitignore`. Como `.env.local` se versiona, hay que deshacer los dos cambios: `git checkout -- web/.env.local web/.gitignore`.
- **En otra máquina:** `cd web && vercel link --yes --project plan-victoria` (`web/.vercel/` no se versiona) y luego deshacer lo que la CLI cambia en `.env.local` y `.gitignore`.
- **Protección:** el dominio de producción es público; el panel lo protege el inicio de sesión. Las URL propias de cada despliegue (`plan-victoria-<id>-…vercel.app`) quedan tras la autenticación de Vercel.

## Pendiente

**Esperando al usuario o a Haleon**
- [ ] **Registros de auditoría.** Llegó el de **agosto de 2026**: está en `datos/registros/` con sus fotos en `datos/fotos/2026-08/` (versionados; repo privado), y se analizó en `docs/PLANTEAMIENTO.md` §2.9.
  - Viene **sin llenar** (sin novedades ni KPI): todavía no sirve para medir la coincidencia con el auditor.
  - Falta la versión llenada y el segundo registro.
  - Sus fotos son **solo ejemplo del formato**: no se entrena con ellas. Las de entrenamiento se capturarán con el protocolo de `docs/MODELO.md` §2.5; hay un primer lote de 36 en `mock de fotos/`. Today no tiene mínimos: está completo si tiene todas las caras con todas las variedades (7 caras de 6 referencias); si no, solo genera alerta. Cuidado Oral se evalúa por caras de Sensodyne y Corega; las opciones por ancho del plan son órdenes distintos (§2.8.10). Queda la inconsistencia D7 en Bronce.
- [ ] **Discrepancias del documento** (D1–D6, `docs/PLANTEAMIENTO.md` §2.8): sobre todo D4 (¿el exhibidor de Espalda y Cuello cuenta como cara?) y D6 (¿AdviTabs apilado sin cubo cuenta?). Los 16 planogramas solo cumplen sus propios mínimos asumiendo ambas.
- [ ] **Fórmula del puntaje de exhibición** (§6.13) y si el **orden** puntúa (§6.15). Hoy el puntaje es provisional: grupos que cumplen / grupos totales × 50.
- [ ] Resto de preguntas abiertas: `docs/PLANTEAMIENTO.md` §11 y `docs/ARQUITECTURA_DATOS.md` §10 (dueño de los datos, quién firma el dictamen, retención de fotos).
- [ ] **Cargar los 11 PDV reales** con sus fichas: la base solo tiene las reglas del plan y la cuenta del administrador.
- [ ] **Campaña, lote 01** (PRUEBAS_MODELO §11): 91 fotos nuevas inventariadas y clasificadas (33 con zona Haleon, revisadas por Claude).
  - La cadena sin entrenar corrió sobre las 33 (3.913 cajas).
  - **Lote etiquetado por Claude:** tandas 1 y 2 (33 fotos, 3.962 cajas, 923 Haleon tras las correcciones que encontró la revisión de Claude Code: F31#147, F06 #91–95 y #130–131, F17 #50; en `datos/etiquetas/campana/lote-01/`, registro en `correcciones/revision-claude-code.json`).
  - **Tanda 1:** la cadena aceptó el 88 % de las cajas Haleon (§11.4).
  - **Tanda 2:** con la galería ampliada con la tanda 1 y **curada**, 84,5 % de Haleon aceptadas, frente a 78 % con solo el banco, con la misma precisión (§11.5).
  - **Revisión con Claude Code, versión 3, en las dos tandas** (§11.6): dictamen igual a la verdad de 90,5 % a 98,9 %; prueba ciega en la tanda 1. Encontró errores de la verdad en la fuente `maquina`.
  - **Sigue:**
    1. **validación humana** de las 74 casillas de `ml/.salidas/revision/lote-01/claude/validacion-tanda-1/` y `validacion-tanda-2/` (A: muestra de cambios de Claude; B: 23 discrepancias con la verdad), respondiendo por tanda y número en el chat;
    2. exportar a formatos de entrenamiento (cajas para E3, recortes para la galería);
    3. validación humana del 10–20 %;
    4. lotes nuevos con `--galeria tanda-1 tanda-2`.
  - Pedir al campo las ~35 fotos del 13 al 17 de octubre que la exportación omitió, desactivar la marca de agua y activar la ubicación.
  - Para el plan: ¿una caja apilada al revés o girada cuenta como cara? (CATALOGO DC-18)
- [ ] **Modelo: construcción de la versión 1** (MODELO §15 y §16, 2026-11-12). Orden: fichas de las droguerías → motor ampliado (Cuidado Oral, Today, rieles, Corega parada) y `ml/cadena/` → `ml/revision/` → campaña → entrenamientos en GPU (E3 RF-DETR, E4 rieles) → E5 contra el auditor. El análisis de imágenes para entrenar y pulir lo hace **Claude en el chat** sobre propuestas de la máquina, con fuente registrada y validación humana del 10–20 %.
- [ ] **Modelo, hoja de ruta tras las pruebas** (PRUEBAS_MODELO §7; detalle y criterios allí). La revisión del 2026-10-26 (§8.8) propone adelantar la validación humana (conteos de las 16 fotos y tiempo actual de liquidación), usar la zona confirmada por el auditor antes de entrenar E4 y anotar la campaña con herramienta:
  1. **Campaña de fotos con el protocolo** (programa y fuera de él, 2–3 teléfonos, Today). Desbloquea casi todo.
  2. **E7 · caras válidas** (columnas, niveles, fondo, parados; conectar el motor de `web/src/domain`), y los exploratorios de zona Z2–Z4. Se pueden hacer ya en CPU.
  3. Anotar la campaña: cajas, rieles, productos, zonas y caras.
  4. **E4 detector de rieles** y **E3 ajuste del detector** en el equipo con GPU; detector con licencia comercial (RF-DETR Apache).
  5. Repetir E1, E6b y E7 con las fotos de la campaña.
  6. **E5 · dictamen contra el auditor**: liquidación llenada o conteo a ciegas, más la línea base de tiempo.
  7. Integración en la app: carga de fotos, revisión por riesgo, liquidación prellenada.
- [ ] **Logos vectoriales (SVG) oficiales**, si se consiguen: reemplazan a los PNG generados.
- [ ] **Token de la CLI de la cuenta anterior** (otra cuenta del usuario, con proyectos de otros clientes) guardado en `~/.supabase/access-token.cuenta-anterior` de la máquina original: borrarlo o revocarlo cuando el usuario confirme que no lo necesita. No mezclar esa cuenta con este proyecto. En el equipo actual (WSL) también: el 2026-11-20 se guardó como `~/.supabase/access-token.cuenta-anterior` y la CLI quedó con la cuenta del proyecto. La CLI 2.119 detecta el agente y pasa a salida JSON, donde no puede pedir el código: para iniciar sesión desde Claude Code, `supabase login --no-browser --agent no --output-format text` dentro de `script`, y escribir el código por una FIFO.

**Pendiente técnico de acceso y protección de datos**
- [ ] Marca de agua en las fotos que muestra la app y registro de descargas (`auditoria.acceso`).
- [ ] Cabeceras de seguridad (CSP con nonce, HSTS, `frame-ancestors`).
- [ ] SMTP propio: con el correo por defecto de Supabase, "recuperar contraseña" solo llega a miembros del equipo del proyecto (2 correos por hora).
- [ ] Plan Pro antes de producción: el plan Free pausa el proyecto a los 7 días sin uso.
- [ ] Renombrar el proyecto de Supabase, que conserva el nombre por defecto. Ese nombre es un correo personal y queda versionado en `supabase/.temp/linked-project.json` (PRUEBAS_MODELO §8.9): renombrar el proyecto o sacar ese archivo de git, a decisión del usuario.
- [ ] Pantalla para que el administrador gestione usuarios (rol, activo). Hoy se hace con SQL.
- [ ] **Sin administrador** desde el 2026-11-20: promover una cuenta con el SQL de "Decisiones de acceso" cuando haga falta. La única cuenta es la de ejemplo (supervisor), creada desde Vercel; su clave la tiene el usuario y no se escribe en el repositorio.
- [ ] **Registro abierto en internet** (2026-11-20): con la web en Vercel, el riesgo aceptado del 2026-10-06 ya aplica: cualquiera que tenga el enlace se crea una cuenta de supervisor y ve todo, incluidos los planogramas y mínimos del plan. Vigilar quién se registra (`auth.users`).
- [ ] El plan Hobby de Vercel es para uso personal no comercial: pasar a Pro antes de usarlo con Eficacia y Haleon.

**Siguientes pasos posibles** (solo cuando se pidan)
- Fase D1: esquema `api` (vistas y RPC), exponerlo en la API de datos y que las pantallas del panel lean de Supabase en lugar de los datos de demostración.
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
| D1–D7 | Contradicciones encontradas en el documento del plan, con el supuesto que usa el motor (D7: Sensodyne en Bronce, §2.8.10) |
| Auditoría ciega | Revisión en la que el auditor cuenta sin ver la propuesta del sistema, para medir el sesgo de automatización |
