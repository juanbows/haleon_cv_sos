# Contexto para retomar el trabajo

Este archivo resume lo necesario para continuar el proyecto en una sesión nueva o en otra máquina. El detalle vive en los documentos enlazados; aquí está el estado, las reglas de trabajo, las decisiones tomadas y lo pendiente.

**Última actualización:** 2026-10-21

## Qué es

Sistema de apoyo a la auditoría del **Plan Victoria** de Haleon en droguerías independientes de Colombia, ejecutado por **Eficacia** (trade marketing). En pantalla el producto se llama **Plan Victoria**, con la frase **"Cada cara cuenta."** "Riel" queda como nombre interno del código y de los documentos.

- Cada droguería (PDV) tiene N **entrepaños asignados a Haleon**. Se cuentan **caras por grupo** (Dolex Verdes, Dolex Rojos, Advil Adultos, Niños, Antigripales, Scott, Centrum…) contra los **mínimos** de su categoría (Diamante, Oro, Plata, Bronce) y su región (Costa o resto del país). El documento también fija el **orden** y la **posición** de cada producto (planograma).
- La competencia es **Haleon contra Haleon**. Un producto no Haleon dentro de un entrepaño asignado genera una **alerta de intruso**; no se clasifica ni se cuenta. La competencia fuera del entrepaño o recortada en el borde se ignora.
- Granularidad: **SKU sin presentación** (20, 40 o 200 tabletas da igual).
- La categoría es de inscripción, no la asigna el sistema. El sistema aporta el **indicador de exhibición** (50 de 100 puntos).
- **El sistema propone y el auditor decide.** Es un apoyo para clasificar, no dictamina pagos.
- Hoy hay **11 PDV** en el programa. Las fotos las toma el equipo de campo, las envía a un grupo de WhatsApp **como documento** (así conservan resolución y EXIF) y el usuario las descarga y las sube. Para entrenar también se fotografían droguerías fuera del programa.

## Estado actual

| Frente | Estado | Documento |
|---|---|---|
| Modelo de visión | **En definición.** No se ha entrenado ni escrito código de ML. Plan de construcción y analítica en su versión 2, sobre 36 fotos de captura propia (originales de 9–12 MP). Las fotos de agosto son solo ejemplo del formato: no se entrena con ellas. Cómputo: análisis e inferencia en CPU en este equipo; entrenamiento en otro equipo con GPU y el mismo repositorio. **Primera prueba en CPU** con modelos preentrenados, sin entrenar (`ml/prueba_cpu/`, resultado en MODELO §12): 29/29 rieles leídos por OCR, ~7 s por foto. **Fase M0 en curso:** herramienta de anotación lista (`ml/anotacion/`, MODELO §14): Label Studio con las 36 fotos de ejemplo ya preanotadas (detector, OCR y propagación por apariencia con DINOv2 + color en la GPU), sin anotar todavía. Faltan el protocolo acordado con el campo y las fotos definitivas | [docs/PLANTEAMIENTO.md](docs/PLANTEAMIENTO.md) (§0.1 y §2.9), [docs/MODELO.md](docs/MODELO.md) |
| App web | **Prototipo navegable** con datos de demostración y motor de reglas real, protegido con **registro e inicio de sesión reales** contra Supabase. Pantalla de carga animada al abrir. Las pantallas del panel todavía muestran datos de demostración | [web/README.md](web/README.md), [docs/ACCESO_Y_SEGURIDAD.md](docs/ACCESO_Y_SEGURIDAD.md) §6–§8 |
| Datos | **Fase D0 creada** en el proyecto Supabase `svpdgcollmmvyxfvtast` (us-east-1): 43 tablas en 8 esquemas, todas con RLS, 6 buckets privados, hook de token, registro directo y semilla del Plan Victoria SWAT 3. 54 pruebas de comportamiento pasan y el asesor de Supabase solo avisa de la protección de contraseñas filtradas (plan Pro; la app ya la hace por su cuenta). La app aún **no lee** datos de la base: no hay esquema `api` expuesto (fase D1) | [docs/ARQUITECTURA_DATOS.md](docs/ARQUITECTURA_DATOS.md) §11 |
| Identidad visual | Haleon `#30EA03` sobre tinta `#0B0D0B`, Eficacia `#1E5DA1`→`#13B8EC`, Archivo + JetBrains Mono. Logos reales en `web/public/brand/` | [docs/diseno/IDENTIDAD_VISUAL.md](docs/diseno/IDENTIDAD_VISUAL.md) |

## Reglas de trabajo

- **Modelo: documentar antes de desarrollar.** No entrenar, no montar baselines ni escribir código de ML hasta que el usuario lo pida. El 2026-10-13 pidió la prueba en CPU con modelos preentrenados (`ml/prueba_cpu/`). El 2026-10-21 dejó elegir el siguiente paso y se construyó la herramienta de anotación (`ml/anotacion/`). El entrenamiento sigue esperando su pedido y se hará en el equipo con GPU (RTX 4060 de 8 GB, WSL2). Las ideas y decisiones se agregan a `docs/PLANTEAMIENTO.md` y se registran en la bitácora (§11).
- **App web: una pieza a la vez.** El usuario pide los apartados uno por uno; desarrollar lo pedido sin adelantar ni analizar los demás. Verificar en el navegador con capturas (`npm run captura`) antes de dar algo por terminado, al tamaño de pantalla del usuario (≈1342 × 600) y en teléfono (390 × 844).
- **Acceso simple, datos protegidos.** El usuario descartó segundo factor, códigos, apps autenticadoras, ingreso con Google, confirmación de correo y lista de dominios. No volver a proponerlos como requisito. La seguridad va del lado de los datos: RLS por rol y programa, Storage privado con URLs firmadas cortas, trazabilidad, secretos fuera del navegador.
- **Supabase:** la app se conecta por `web/.env.local` (nunca versionado). No aplicar migraciones ni cambiar ajustes del proyecto sin pedido explícito. Toda migración nueva sigue estos pasos:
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
    - `web/.env.local`.
  - **No hacer público el repositorio, no agregar colaboradores y no copiar estos archivos a otro lugar** sin revisar esta decisión con el usuario.
  - En los **documentos** se siguen sin escribir nombres de droguerías, personas, direcciones ni correos.
  - El correo del administrador no se escribe en el repositorio.
- **Commits y push** solo cuando el usuario los pida.
- **Next.js 16** cambia varias APIs (por ejemplo, `middleware` ahora es `proxy.ts`): antes de tocar código de `web/`, leer `web/AGENTS.md` y la guía en `web/node_modules/next/dist/docs/`.
- **Idioma:** documentos, interfaz y código de dominio en español (es-CO).
- **La métrica que decide el éxito** es la coincidencia del dictamen cumple/no cumple por grupo con el auditor, y el tiempo ahorrado. No el mAP ni el top-1.
- **El usuario dicta por voz:** algunos términos técnicos llegan mal transcritos ("punto M" = `.env`). Interpretarlos por contexto.

## Decisiones de acceso (2026-10-06)

Detalle y razones en [docs/ACCESO_Y_SEGURIDAD.md](docs/ACCESO_Y_SEGURIDAD.md).

| Tema | Decisión |
|---|---|
| Pasarela | Supabase Auth: correo corporativo y contraseña de al menos 12 caracteres. Se rechazan contraseñas filtradas consultando Have I Been Pwned desde el servidor |
| Registro | **Directo**, sin confirmación de correo ni lista de dominios. El disparador `core.crear_perfil` crea el perfil como **supervisor** del Plan Victoria, con acceso a todas las droguerías. Solo tendrán el enlace cargos administrativos |
| Administrador principal | El usuario del proyecto: su cuenta se promovió a `admin` con SQL. Para promover a otra persona: `update core.usuario set rol = 'admin' where id = (select id from auth.users where email = '…')` |
| Sesión | Abrir la web (`/`) o `/ingresar` **cierra la sesión** y muestra el ingreso. Las cookies son `HttpOnly`, `SameSite=Lax` y **de navegador**: se pierden al cerrarlo. Recargar dentro del panel no saca a nadie |
| Cuenta desactivada | `core.usuario.activo = false` corta el acceso de inmediato y muestra `/pendiente` ("Cuenta sin acceso") |
| Aviso de privacidad | Mínimo: casilla sin marcar al registrarse. **Responsable del tratamiento: Eficacia.** La aceptación (versión y fecha) queda en `user_metadata.aviso_privacidad` |
| Riesgo aceptado | Quien consiga el enlace puede crearse una cuenta y ver toda la información. Si el enlace circula de más, se limita por dominio con el hook *Before User Created* o se vuelve a la revisión previa quitando el disparador |

**Ajustes vigentes de Auth en Supabase:**
- confirmación de correo **desactivada**;
- contraseña mínima de **12** caracteres;
- redirecciones permitidas a `http://localhost:3000/**`;
- URL del sitio `http://localhost:3000`;
- hook de token registrado en `pg-functions://postgres/app/custom_access_token_hook`, que lleva rol, programa y nombre al token.

Al desplegar en un dominio real hay que cambiar la URL del sitio y las redirecciones.

## Interfaz de acceso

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
  CATALOGO_PRODUCTOS.md     lista cerrada de productos (33), apariencias, textos (es/en), confusores y registro de decisiones (DC-n)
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
ml/                         código de visión: prueba_cpu/ (OCR + detector preentrenados), anotacion/ (preanotación,
                            Label Studio en Docker, esquema de etiquetas, guía), analisis_claude/ (API de Claude,
                            INACTIVO por costo: el análisis se hace en el chat), requirements-{base,cpu,gpu}.txt, descargar_pesos.sh.
                            No se versionan: ml/.venv/, ml/.salidas/ (se regeneran) y ml/.label-studio/ (base de
                            Label Studio, clave y token: exportar antes de cambiar de equipo)
datos/                      PDF del plan (datos/referencia/), registros, fotos de agosto, pesos (datos/modelos/) y etiquetas
                            exportadas de Label Studio (datos/etiquetas/); versionado (repo privado)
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
npm run captura -- http://localhost:3000/ingresar .pruebas/ingresar.png 1342 601 3000   # captura y errores de consola
npm run supabase:probar   # comprueba web/.env.local contra el proyecto de Supabase
npm run supabase:pruebas  # 54 pruebas de RLS e integridad contra la base (no dejan datos)
npm run supabase:tipos    # regenera src/lib/supabase/tipos-bd.ts tras una migración
npm run semilla           # regenera la migración de semilla del plan desde el dominio
npm run lint
npm run build

# Visión, prueba en CPU: desde la RAÍZ del repositorio, no desde web/ (ver ml/README.md)
python3 -m venv ml/.venv && ml/.venv/bin/pip install -r ml/requirements-cpu.txt
ml/descargar_pesos.sh                       # detector SKU-110K a datos/modelos/, con sha256
ml/.venv/bin/python ml/prueba_cpu/correr.py # ~5 min para 36 fotos; salidas en ml/.salidas/

# Anotación (necesita Docker; ver ml/README.md y ml/anotacion/GUIA.md)
ml/.venv/bin/python ml/anotacion/preanotar.py          # imágenes orientadas + predicciones (~3,6 s por foto)
ml/.venv/bin/python ml/anotacion/propagar.py           # etiqueta por apariencia las cajas sin texto (~1 min en GPU)
ml/anotacion/label_studio.sh                           # http://localhost:8080; clave en ml/.label-studio/credenciales
ml/.venv/bin/python ml/anotacion/proyecto.py montar    # proyecto + tareas nuevas
ml/.venv/bin/python ml/anotacion/proyecto.py exportar  # a datos/etiquetas/ (versionado)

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
6. El PDF del plan, los registros, las fotos y los pesos del detector **ya vienen en el repositorio** (`datos/`, `mock de fotos/`). Para la prueba en CPU: `python3 -m venv ml/.venv && ml/.venv/bin/pip install -r ml/requirements-cpu.txt`. Exige **Python 3.12** (`rapidocr-onnxruntime` no instala en 3.13+): si el sistema trae otra versión, crear el entorno con `uv` (ver `ml/README.md`). En el equipo de entrenamiento se usa `ml/requirements-gpu.txt` (PyTorch con CUDA) en lugar de `requirements-cpu.txt`.
7. **En el equipo de entrenamiento (con GPU):** las fotos, etiquetas y pesos viajan por git. Un archivo de más de 100 MB (pesos grandes) necesita Git LFS o copia a mano (`docs/MODELO.md` §6.1).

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
- [ ] **Logos vectoriales (SVG) oficiales**, si se consiguen: reemplazan a los PNG generados.
- [ ] **Token de la CLI de la cuenta anterior** (otra cuenta del usuario, con proyectos de otros clientes) guardado en `~/.supabase/access-token.cuenta-anterior` de la máquina original: borrarlo o revocarlo cuando el usuario confirme que no lo necesita. No mezclar esa cuenta con este proyecto.

**Modelo (fase M0)**
- [ ] **Piloto de anotación:** anotar ~10 fotos del programa en Label Studio para medir el tiempo por foto y ajustar `ml/anotacion/GUIA.md`; después, las 50 de la meta de M0.
- [ ] Acordar con el equipo de campo el protocolo de captura (MODELO §2.5) y recibir las fotos definitivas.

**Pendiente técnico de acceso y protección de datos**
- [ ] Marca de agua en las fotos que muestra la app y registro de descargas (`auditoria.acceso`).
- [ ] Cabeceras de seguridad (CSP con nonce, HSTS, `frame-ancestors`).
- [ ] SMTP propio: con el correo por defecto de Supabase, "recuperar contraseña" solo llega a miembros del equipo del proyecto (2 correos por hora).
- [ ] Plan Pro antes de producción: el plan Free pausa el proyecto a los 7 días sin uso.
- [ ] Renombrar el proyecto de Supabase, que conserva el nombre por defecto.
- [ ] Pantalla para que el administrador gestione usuarios (rol, activo). Hoy se hace con SQL.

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
