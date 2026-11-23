# Acceso y protección de la información — Riel · Plan Victoria

**Estado:** Registro e ingreso **implementados** el 2026-10-06 (§6). **Cambio posterior del mismo día: registro directo** — las cuentas nuevas quedan habilitadas como supervisor, con acceso a todas las droguerías; ya no hay revisión previa (§7). La protección de fotos (marca de agua, registro de descargas), las cabeceras y el plan Pro siguen pendientes.
**Fecha:** 2026-10-06 (revisada el mismo día: ingreso solo con correo y contraseña; sin confirmación de correo ni lista de dominios por ahora; aviso de privacidad mínimo)
**Relación con otros documentos:** la base y sus permisos están en [ARQUITECTURA_DATOS.md](ARQUITECTURA_DATOS.md) (§6 y §11); la identidad visual, en [diseno/IDENTIDAD_VISUAL.md](diseno/IDENTIDAD_VISUAL.md).

---

## 0. Resumen

**Criterio de diseño:** entrar debe ser simple; lo que se protege es la información. Sin segundo factor, sin códigos, sin apps autenticadoras y sin ingreso con Google. Cada persona escribe su **correo corporativo** y se asigna una **contraseña**. El esfuerzo de seguridad va en que, aunque una cuenta caiga en malas manos, **solo exponga lo poco que le corresponde** y que **nada salga sin dejar rastro**.

| # | Decisión | Por qué |
|---|---|---|
| 1 | **Supabase Auth** con correo y contraseña | Ya está conectado y la base entera (121 políticas RLS) se apoya en sus tokens. Otra pasarela agregaría un proveedor más que trata datos personales |
| 2 | **Registro directo, sin confirmación por correo ni lista de dominios** (por ahora) | El enlace solo lo tendrá el equipo, y no se quiere fricción al entrar |
| 3 | **Una cuenta recién creada no ve nada** hasta que un administrador le asigna rol y droguerías | Es la protección que hace seguro el punto 2: si alguien ajeno llega a registrarse, no ve nada. Ya funciona así en la base (D0): sin perfil en `core.usuario`, el rol es `ninguno` |
| 4 | **Cada cuenta ve lo mínimo**: el auditor, solo sus droguerías; Haleon, solo lectura; nadie ve otro programa | Limita el daño de una contraseña filtrada |
| 5 | **Fotos y documentos nunca públicos**: enlaces firmados que vencen en minutos y vistas con marca de agua de quien las mira | Una captura de pantalla o un enlace reenviado deja de servir o delata su origen |
| 6 | **Toda descarga y exportación queda registrada** | Si algo se filtra, se sabe de dónde salió |
| 7 | **Las fotos dejan de pasar por grupos de mensajería** y se suben directo a la app | Hoy ese grupo es el mayor punto de fuga: copias sin control en cada teléfono |

---

## 1. Registro e ingreso

### 1.1 Registro

```
1. /registro       Correo corporativo y contraseña (dos veces) + casilla del aviso de privacidad
                   · la cuenta queda creada y con sesión iniciada, sin correo de confirmación
2. /pendiente      "Tu cuenta está creada. Un administrador te dará acceso"
                   · el administrador la ve en la lista de cuentas pendientes,
                     le pone nombre y le asigna rol y droguerías
3. Acceso          Desde ese momento ve lo que su rol permite
```

- **Sin confirmación por correo:** en Supabase se desactiva "Confirm email". Como consecuencia, alguien podría registrarse con el correo de otra persona. Lo cubre el paso 2: el administrador solo habilita cuentas de personas que reconoce.
- **Sin lista de dominios por ahora.** Si más adelante hace falta, se agrega con el hook *Before User Created* de Supabase sin cambiar las pantallas.
- Contraseña: **mínimo 12 caracteres**, sin exigir mayúsculas ni símbolos (NIST SP 800-63B-4 recomienda longitud, no composición). Se rechazan contraseñas que aparecen en filtraciones conocidas (§3.4).

### 1.2 Ingreso

Correo y contraseña. Nada más.

- Si fallan, el mensaje es siempre "Correo o contraseña incorrectos": no revela qué correos tienen cuenta.
- Supabase limita los intentos por IP (30 cada 5 minutos). Opcionalmente, Cloudflare Turnstile en modo **invisible** frena robots sin que la persona note nada.
- "Recordarme" no existe: la sesión dura lo que dura la jornada (§3.3).

### 1.3 Olvidé mi contraseña

Enlace por correo de un solo uso → nueva contraseña → se cierran **todas** las sesiones abiertas de esa cuenta. Si el correo no existe, la pantalla responde igual.

### 1.4 Salida de una persona

El administrador la desactiva: pierde el acceso **en ese instante** (las políticas leen `core.usuario.activo` en cada consulta) y se cierran sus sesiones. Si deja la empresa, su correo corporativo deja de existir y tampoco puede recuperar la contraseña.

---

## 2. Pantallas

La pantalla de acceso es el **"cuarto oscuro"** de la identidad visual, con los mismos recursos del resto de la app.

| Elemento | Cómo se ve |
|---|---|
| Fondo | Tinta `#0B0D0B` con guías verticales tenues, como montantes de góndola |
| Vitrina (izquierda en computador, franja arriba en teléfono) | Una góndola en *dither* cian, el "ojo de la máquina", con detecciones que aparecen y se apagan |
| El riel | Barra verde Haleon que recorre la vitrina; en el registro marca el avance |
| Marca | `Riel —` y co-branding Haleon × Eficacia en negativo |
| Formulario | Campos sobre tinta, foco en verde, botón principal verde con texto tinta (11,98 : 1) |
| Errores | Coral con ícono, nunca solo color |
| Cuenta pendiente | Los corchetes de detección enmarcando "En revisión", con hormigas en marcha |

```
┌──────────────────────────────────────────┬──────────────────────────────────┐
│ ░ ACCESO · PLAN VICTORIA                 │  Riel ━━                         │
│   ▒▓▒░▒▓▓▒   ┌─┐   ▒▓▒▒░▓▒   ┌─┐         │                                  │
│   ▓▒▒▓░▒▓▒   └─┘   ▓▒▓░▒▒▓   └─┘         │  INGRESAR                        │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━    │  Correo corporativo              │
│   ▒▓░▒▓▒▓▒▒▓   ┌─┐  ▒▓▒░▒▓▒▓▒            │  ┌────────────────────────────┐  │
│   ▓▒▓▒▒░▓▒▓▒   └─┘  ▓▒░▓▒▓▒▓▒            │  └────────────────────────────┘  │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━    │  Contraseña                 👁   │
│   góndola en dither cian; el riel verde  │  ┌────────────────────────────┐  │
│   la recorre                             │  └────────────────────────────┘  │
│                                          │  [         Ingresar          ]   │
│                                          │  ¿Olvidaste tu contraseña?       │
│  HALEON × EFICACIA                       │  ¿Primera vez? Crear cuenta      │
└──────────────────────────────────────────┴──────────────────────────────────┘
```

Detalles: `autocomplete` correcto (`email`, `current-password`, `new-password`) y pegar permitido, para que funcionen los gestores de contraseñas; botón para mostrar la contraseña; con `prefers-reduced-motion` la vitrina queda quieta.

| Ruta | Para qué |
|---|---|
| `/ingresar` | Correo y contraseña |
| `/registro` | Crear cuenta con correo y contraseña |
| `/pendiente` | Cuenta creada, esperando que un administrador la habilite |
| `/recuperar` · `/restablecer` | Pedir enlace · nueva contraseña |
| `/auth/confirmar` | Canjea el enlace de recuperación de contraseña (en el servidor) |

---

## 3. Protección de la información

### 3.1 De dónde podría filtrarse, y qué lo impide

| Vía de fuga | Control |
|---|---|
| **Grupo de mensajería con las fotos** (canal actual) | Subida directa desde la app al almacenamiento privado; el grupo deja de ser necesario. Mientras exista, se borra al cargar cada lote |
| Una contraseña robada o compartida | La cuenta solo ve su alcance (sus droguerías, su programa, su rol); cada vista de fotos lleva marca de agua con su nombre; descargas registradas; sesiones cortas |
| Alguien de afuera consigue el enlace y se registra | Su cuenta no ve nada hasta que un administrador la habilita, y el administrador solo habilita a personas que reconoce |
| Un enlace a una foto reenviado | Enlaces firmados que vencen en 5 minutos; los buckets no tienen acceso público |
| Capturas de pantalla o fotos al monitor | No se pueden impedir; se **disuaden y rastrean** con la marca de agua visible (nombre, correo y fecha) en cada imagen mostrada |
| Descarga masiva o exportación | Solo para roles que la necesitan, con límite por solicitud, y cada una queda en el registro de cambios |
| Consultas directas a la API saltándose la app | RLS en las 43 tablas; los esquemas internos no se exponen; la API devolverá solo lo que cada pantalla necesita, con paginación máxima |
| Robo de la sesión desde el navegador (XSS) | Cookies `HttpOnly` y `Secure` escritas por el servidor; política de seguridad de contenido (CSP); React escapa todo lo que muestra |
| Llaves de Supabase expuestas | En el navegador solo la clave publicable (la app se niega a usar otra); la secreta vive solo en el servidor; `.env.local` fuera de Git |
| Un fallo del framework | Next 16.3.8 y React 19.2.8 ya incluyen los parches de CVE-2025-29927 y React2Shell; parches críticos en 48 h y alertas de dependencias |
| Exempleados | Desactivación inmediata; sin correo corporativo no pueden recuperar la contraseña |
| El documento del Plan Victoria | Nunca se sube: solo viven las reglas extraídas |

### 3.2 Mínimo privilegio (ya construido en D0)

| Rol | Ve | Puede |
|---|---|---|
| Auditor de campo | Solo las droguerías que tiene asignadas, sus fotos y su dictamen | Subir fotos de esas droguerías |
| Supervisor | Las droguerías de su programa | Revisar, resolver alertas, firmar dictámenes |
| Analista Haleon | Panorama, dictámenes y evidencia, **solo lectura** | — |
| Ciencia de datos | Fotos, detecciones y correcciones | Material de entrenamiento |
| Administrador | Todo su programa | Usuarios, droguerías y reglas |
| Cuenta nueva o desactivada | **Nada** | — |

Esto lo hace cumplir la base, no la interfaz. Las 54 pruebas de `npm run supabase:pruebas` lo verifican.

### 3.3 Sesiones

- Duración máxima de una jornada (12 h) y cierre por inactividad (30 min). En el plan Pro son ajustes de Supabase; en Free, el proxy compara la hora de ingreso del token y cierra la sesión.
- Cambiar la contraseña o desactivar la cuenta cierra todas las sesiones.

### 3.4 Contraseñas

- Mínimo 12 caracteres, máximo 64 o más, sin reglas de composición ni cambios obligatorios periódicos (NIST SP 800-63B-4).
- Rechazo de contraseñas filtradas: ajuste de Supabase en Pro; en Free, la app consulta la API de rangos de HaveIBeenPwned antes de guardarla. Solo envía 5 caracteres del hash, nunca la contraseña.
- Supabase guarda solo el hash (bcrypt).

### 3.5 Fotos y documentos

- Seis buckets **privados** (ya creados en D0). Los originales no se pueden modificar ni borrar.
- La app muestra **versiones derivadas** con marca de agua de quien mira. El original, sin marca, solo lo descargan los roles que lo necesitan, y cada descarga queda registrada.
- Enlaces firmados de 5 minutos, generados por el servidor después de comprobar el permiso.
- Las personas que aparezcan por accidente en las fotos se difuminan en las versiones derivadas.

### 3.6 Trazabilidad

- `auditoria.cambio` (ya existe) registra cambios en usuarios, droguerías, fichas, reglas, mediciones, alertas y dictámenes.
- Se agrega **`auditoria.acceso`**: quién vio o descargó qué foto o exportación, y cuándo.
- Supabase registra los ingresos y los intentos fallidos. Un aviso al administrador ante picos: muchas descargas de una misma cuenta o muchos intentos fallidos.

### 3.7 Infraestructura

- Cifrado en tránsito (TLS) y en reposo (Supabase cifra disco y copias).
- Región us-east-1, compatible con la lista de países adecuados de la Ley 1581.
- Cabeceras: `Content-Security-Policy`, `Strict-Transport-Security`, `frame-ancestors 'none'` (nadie puede incrustar la app), `Referrer-Policy`, `Permissions-Policy` (solo la cámara para la captura).
- Plan **Pro antes de producción**: el Free pausa el proyecto a los 7 días sin uso y no ofrece las copias diarias ni los ajustes de sesión.
- Correo: sin confirmación de registro, el único correo que envía la app es el de **recuperar contraseña**. El correo por defecto de Supabase solo envía 2 mensajes por hora y únicamente al equipo del proyecto. Para pocas personas puede bastar al inicio, pero conviene un SMTP propio antes de que lo use todo el equipo de campo.

### 3.8 Aviso de privacidad

La app solo pide el **correo**, que hace de usuario; el nombre lo pone el administrador al habilitar la cuenta. Un correo corporativo de una persona identificable sigue siendo dato personal para la Ley 1581, pero el aviso puede ser corto y sin trámites extra:

- **Qué se guarda:** correo, nombre, rol, droguerías asignadas y el registro de lo que la persona hace en la app (ingresos, descargas, cambios).
- **Para qué:** dar acceso y dejar trazabilidad de la auditoría del Plan Victoria. No se usa para nada más ni se comparte fuera de Eficacia y Haleon.
- **Fotos:** son de góndolas. Si aparece una persona por accidente, se difumina en las imágenes que muestra la app.
- **Dónde:** servidores de Supabase en EE. UU., país con nivel adecuado de protección según la SIC.
- **Responsable del tratamiento:** **Eficacia** (decidido el 2026-10-06). Haleon recibe la información como cliente del programa.
- **Derechos:** consultar, corregir o pedir que se borre la cuenta, escribiendo a Eficacia.

En la pantalla es **una casilla sin marcar** junto al botón de registro ("Acepto el aviso de privacidad"), con el texto completo a un clic. Se guarda la fecha y la versión aceptada: la prueba que exige el Decreto 1377 de 2013.

---

## 4. Cambios necesarios

| Dónde | Qué |
|---|---|
| Ajustes de Auth | Desactivar "Confirm email" (hoy activo); contraseña mínima 12 (hoy 6); URL del sitio y redirecciones del dominio real; contraseñas filtradas y límites de sesión al pasar a Pro |
| Base (migración nueva) | `core.consentimiento`; `auditoria.acceso`; vista de cuentas pendientes; funciones del esquema `api` para el perfil y la habilitación de cuentas |
| App | Pantallas de §2; proxy con redirecciones; capa de datos en el servidor que verifica la sesión en cada página y acción; cookies `HttpOnly`; cabeceras; marca de agua en las imágenes mostradas |
| Correo | Plantilla de recuperación en español con la marca; SMTP propio cuando crezca el número de usuarios |
| Pruebas | Ampliar `npm run supabase:pruebas` (cuenta pendiente sin acceso, registro de descargas) y pruebas de extremo a extremo de registro, ingreso y recuperación |

---

## 5. Decisiones pendientes

- [x] ~~¿Quién habilita las cuentas pendientes?~~ → el usuario del proyecto será el **administrador principal**, con su correo de Eficacia. Su cuenta se crea registrándose en la app como cualquier otra; después se le asigna el rol `admin` una sola vez con SQL, porque todavía no existe otro administrador que pueda habilitarlo.
- [ ] **Dominio** de la app y del correo saliente.
- [ ] ¿Se pasa a **Pro** antes de producción?
- [x] ~~¿Responsable del tratamiento?~~ → **Eficacia** (§3.8).

---

## 6. Implementado (2026-10-06)

- **Pantallas** (`web/src/app/(acceso)/`): `/ingresar`, `/registro`, `/pendiente`, `/recuperar`, `/restablecer`, más `/auth/confirmar` para canjear el enlace de recuperación. Siguen la pantalla 6 del mockup: vitrina oscura animada a la izquierda (retícula, rieles que se encienden y laten, productos en dither, detecciones con hormigas en marcha, línea de escaneo, contador de ciclos, titular que aparece palabra por palabra) y columna de papel a la derecha. En el teléfono la vitrina se reduce a una franja. Con `prefers-reduced-motion` todo queda quieto.
- **Seguridad**:
  - el proxy redirige a `/ingresar` sin sesión;
  - `lib/acceso/sesion.ts` verifica con `getClaims()` en cada página del panel y manda a `/pendiente` a las cuentas sin rol;
  - las cookies de sesión son `HttpOnly` y `SameSite=Lax`;
  - las contraseñas se validan en el servidor (12 caracteres como mínimo, máximo 72 bytes) y se rechazan las que aparecen en Have I Been Pwned;
  - los mensajes no revelan si un correo tiene cuenta;
  - `?siguiente=` solo acepta rutas internas;
  - al restablecer la contraseña se cierran las demás sesiones.
- **Supabase**: confirmación de correo desactivada, contraseña mínima de 12 caracteres y redirecciones permitidas a `http://localhost:3000/**`. El hook de token ahora también lleva el nombre de la persona (migración `20261006170000_hook_nombre`).
- **Probado de punta a punta** con una cuenta temporal, ya borrada: error de ingreso, contraseña filtrada, contraseña corta, registro, cuenta pendiente, salir, reingreso, habilitación y entrada al panel con nombre y rol.
- **Limitación conocida:** Supabase limita los intentos por IP, y como las acciones corren en el servidor de la app, todos comparten la IP del servidor. Con pocas decenas de usuarios no afecta; si crece, conviene limitar también por IP del cliente en la app.

## 7. Registro directo (2026-10-06)

Decisión del usuario: el enlace solo lo tendrán cargos administrativos que revisan toda la información, así que no hace falta aprobar cuentas.

- La migración `20261006180000_registro_directo` crea el perfil al registrarse (disparador en `auth.users`). El rol es **supervisor** del Plan Victoria: ve todas las droguerías, mediciones, alertas, revisiones e histórico, pero no cambia reglas ni usuarios ni ve el registro de cambios. El nombre se deduce del correo ("maria.perez@…" → "Maria Perez").
- El administrador principal es el usuario del proyecto: su cuenta se promovió a `admin` una vez, con SQL.
- `/pendiente` queda solo para cuentas que un administrador **desactive**: muestra "Cuenta sin acceso".
- **Riesgo aceptado:** cualquiera que consiga el enlace puede crear una cuenta y ver toda la información del programa. Si el enlace circula más allá de lo previsto, hay dos salidas: limitar el registro a dominios corporativos con el hook *Before User Created* o volver a la revisión previa quitando el disparador. Ninguna cambia las pantallas.
- Pruebas: `npm run supabase:pruebas` cubre ahora 54 casos, incluidos el perfil automático y su alcance.

## 8. La cuenta no queda abierta (2026-10-06)

- **Abrir la web siempre lleva al inicio de sesión.** Entrar a la raíz o a `/ingresar` cierra en el servidor la sesión que hubiera (`signOut` en el proxy) y muestra el ingreso. Las precargas de enlaces de Next.js no cierran la sesión.
- **Las cookies de sesión son del navegador**, sin fecha de vencimiento: al cerrar el navegador la sesión se pierde. Recargar una página dentro del panel no saca a nadie.
- **Pantalla de carga** (`web/src/components/carga/`) al abrir la web, inspirada en [diseno/pantalla-carga-mock.jpeg](diseno/pantalla-carga-mock.jpeg): marco con corchetes de detección; anillo doble (exterior de azul a verde, interior azul) con estelas de energía, volutas, destellos y chispas en la punta; porcentaje con degradado cian → verde; logos en versión neón que se encienden parpadeando, y el texto en dos líneas "Cargando Plan Victoria / Espere un momento…". Ajustada el 2026-10-13 para acercarla al mock. Mientras se ve, la página de abajo queda inerte (`inert`) y el campo de correo recibe el foco solo al terminar: si no, el navegador abría su lista de contraseñas guardadas encima de la animación (`web/src/lib/carga.ts`). Se ve una vez por pestaña: un script en línea la oculta antes de pintar si ya se vio, así recargar no la repite.

## 9. Cuentas otra vez y despliegue en Vercel (2026-11-20)

- **Cuentas reactivadas.** Entre el 2026-11-17 y el 2026-11-20 la app funcionó sin cuentas (`CON_CUENTAS = false` en `web/src/lib/acceso/modo.ts`). Volver a `true` restituye todo lo de §6–§8 sin otros cambios: el proxy exige sesión, las pantallas de acceso vuelven y el panel deja la sesión de demostración.
- **Despliegue** en https://plan-victoria.vercel.app (proyecto `plan-victoria` de Vercel, funciones en `iad1`, la misma zona que Supabase). Se despliega con la CLI desde `web/`, sin integración con GitHub, para que Vercel no tenga acceso al repositorio entero (fotos, PDF del plan, registros). `web/.vercelignore` deja fuera los `.env*` y las capturas de prueba, y las dos variables públicas de Supabase se cargan en el proyecto de Vercel.
- **Comprobado en Vercel:** sin sesión, la raíz y todas las páginas del panel redirigen a `/ingresar` (307) y `/registro` responde. Vercel sirve HTTPS con HSTS. El ingreso y el registro se ven bien en 1342 × 600 y en 390 × 844, sin errores de consola (capturas en `web/.pruebas/cuentas/`).
- **Cuenta de ejemplo, de punta a punta en Vercel.** El correo pedido ya existía: era la única cuenta del proyecto y tenía rol `admin`, sin datos que apuntaran a ella. Se borró por pedido del usuario y se registró de nuevo desde https://plan-victoria.vercel.app/registro. Quedó como supervisor, activa y con el aviso de privacidad aceptado. Luego se probó en producción:
  - el ingreso con la clave;
  - el regreso a la página pedida (`?siguiente=`);
  - las páginas del panel, en escritorio y en teléfono;
  - el cierre de sesión al abrir la raíz.

  No hubo errores de consola. **Desde entonces el proyecto no tiene administrador.**
- **HTTPS habilita la captura guiada en teléfonos reales:** la cámara y los sensores del navegador exigen un contexto seguro, que con el servidor local solo existía en el mismo equipo.
- **Lo que cambia con la web en internet:**
  - el riesgo aceptado de §7 deja de ser teórico: el registro está abierto y cualquiera con el enlace se crea una cuenta de supervisor;
  - el dominio de producción de Vercel es público y lo protege solo el inicio de sesión. Las URL propias de cada despliegue sí quedan tras la autenticación de Vercel.
- **Pendiente:**
  - en los ajustes de Auth, agregar `https://plan-victoria.vercel.app/**` a las redirecciones y decidir la URL del sitio. Hasta entonces, el enlace de recuperación pedido desde Vercel apunta a localhost;
  - el plan Hobby de Vercel es para uso no comercial: Pro antes del uso real.

## Fuentes

- Supabase — Auth en Next.js con SSR: https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase — Hook "Before User Created" (lista de dominios): https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook
- Supabase — Contraseñas, recuperación y protección contra enumeración: https://supabase.com/docs/guides/auth/passwords · https://supabase.com/docs/guides/auth/password-security
- Supabase — Sesiones: https://supabase.com/docs/guides/auth/sessions
- Supabase — Límites de Auth: https://supabase.com/docs/guides/auth/rate-limits
- Supabase — SMTP propio: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase — CAPTCHA (Turnstile): https://supabase.com/docs/guides/auth/auth-captcha
- Plan Free y pausa por inactividad: https://uibakery.io/blog/supabase-pricing
- Next.js 16 — Autenticación, seguridad de datos y CSP: `web/node_modules/next/dist/docs/01-app/02-guides/`
- CVE-2025-29927: https://securitylabs.datadoghq.com/articles/nextjs-middleware-auth-bypass/
- React2Shell, CVE-2025-55182: https://securitylabs.datadoghq.com/articles/cve-2025-55182-react2shell-remote-code-execution-react-server-components/
- NIST SP 800-63B-4: https://www.enzoic.com/blog/nist-sp-800-63b-rev4/
- Decreto 1377 de 2013: https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646
