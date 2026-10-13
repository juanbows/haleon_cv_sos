# Arquitectura de datos — Riel · Plan Victoria

**Estado:** Fase **D0 implementada** el 2026-10-06 en el proyecto `svpdgcollmmvyxfvtast` (us-east-1). Lo construido y en qué se apartó del diseño está en el §11. Las fases D1 a D5 siguen en diseño.
**Fecha:** 2026-10-05 · actualizado 2026-10-06
**Relación con otros documentos:** el qué y el porqué del sistema están en [PLANTEAMIENTO.md](PLANTEAMIENTO.md); este documento define cómo se guarda, versiona, protege y explota la información.

---

## 0. Resumen

**El reto de datos de este proyecto no es el volumen: es la trazabilidad.** Son 11 droguerías y unos cientos de fotos al año, cifras que caben holgadas en cualquier base de datos. Lo difícil es otra cosa:
- con estos resultados se paga a droguerías;
- las reglas cambian por edición (SWAT 1, 2, 3…);
- el modelo cambiará de versión;
- las correcciones del auditor alimentan el reentrenamiento.

Cualquier número que se muestre debe poder explicarse y reproducirse meses después.

**Decisiones principales**

| # | Decisión | Por qué |
|---|---|---|
| 1 | **Supabase** como plataforma: Postgres, Auth, Storage, Queues, Cron y Realtime en un solo servicio | Cubre todo lo que el sistema necesita sin infraestructura adicional, salvo el cómputo con GPU |
| 2 | **Región us-east-1 (Virginia)**, no São Paulo | EE. UU. está en la lista de países con nivel adecuado de protección de la SIC (Circular Externa 005 de 2017); **Brasil no**. La latencia desde Colombia es comparable. A validar con el área legal |
| 3 | **Lo observado es inmutable.** La foto original no se modifica nunca y se identifica por su hash | Es la evidencia ante una disputa de pago |
| 4 | **Nada se sobreescribe: todo resultado se versiona.** Reprocesar crea un análisis nuevo; corregir crea un registro nuevo | Reproducibilidad y auditoría |
| 5 | **La propuesta del sistema y la decisión humana se guardan por separado** | Medir la concordancia y el sesgo de automatización, y distinguir etiquetas independientes de aceptaciones |
| 6 | **Fichas y reglas versionadas por vigencia**; cada medición congela las versiones que usó | Una ficha o una edición del plan que cambie no altera mediciones pasadas |
| 7 | **El modelo de visión corre fuera de Supabase**, en un trabajador en Python que infiere en **CPU** (decidido el 2026-10-13; el entrenamiento corre aparte, en un equipo con GPU); las reglas corren en TypeScript compartido | Las Edge Functions tienen 2 s de CPU y 256 MB: no sirven para inferencia de visión |
| 8 | **El PDF del Plan Victoria no se sube.** Solo viven en la base las reglas extraídas | Coherente con su prohibición de reproducción |

---

## 1. Qué hay que guardar

### 1.1 Entidades del dominio

| Familia | Entidades | Naturaleza |
|---|---|---|
| **Maestros** | Programa, droguería (PDV), ficha mensual del PDV, usuarios, asignación auditor ↔ PDV | Cambian poco; la ficha cambia por vigencia |
| **Reglas del programa** | Edición del plan, grupos, clases visuales, reglas de apilado, planogramas (entrepaños, columnas, ítems, mínimos), tipos y artes de riel, discrepancias | Versionadas por edición; datos, no código |
| **Captura** | Medición mensual, fotos, chequeos de calidad, derivados (miniaturas, rectificadas, recortes) | La foto es evidencia inmutable |
| **Visión** | Modelos, versiones del pipeline, análisis (trabajos), entrepaños y cajas detectadas | Salida de máquina, versionada por pipeline |
| **Evaluación** | Caras válidas por caja, resultado por grupo, diff contra planograma, marcas para el auditor, puntaje propuesto | Determinista: función de lo anterior |
| **Revisión** | Revisión (asistida o ciega), conteo del auditor, correcciones, alertas, dictamen oficial, muestra ciega | Decisión humana; el dictamen firmado es inmutable |
| **Histórico** | Registros de auditoría manual importados | Verdad de campo para validar |
| **Aprendizaje** | Galería de embeddings, anotaciones, datasets congelados, evaluaciones de modelos | Alimenta el reentrenamiento |

### 1.2 Volumen esperado

| | Hoy (11 PDV) | Escala (500 PDV) |
|---|---|---|
| Fotos originales / año | ~400 (≈ 1,6 GB) | ~18.000 (≈ 72 GB) |
| Derivados / año (recortes, miniaturas) | ≈ 0,6 GB | ≈ 27 GB |
| Cajas detectadas / año | ~20.000 filas | ~900.000 filas |
| Galería de embeddings | ~1.500 vectores de 768 dimensiones | ~5.000 |

**Conclusión:** no hace falta particionar, ni un data warehouse, ni nada distribuido. Postgres con índices bien puestos sobra durante años. El presupuesto de diseño se gasta en **versionado, seguridad y linaje**, no en escala.

### 1.3 Actores y lo que necesitan

| Rol | Quién | Necesita |
|---|---|---|
| `auditor_campo` | Equipo de campo de Eficacia | Subir fotos de **sus** PDV; ver sus mediciones |
| `supervisor` | Supervisión Eficacia | Revisar, verificar alertas, firmar dictámenes de todos los PDV del programa |
| `analista_haleon` | Trade marketing Haleon | Leer panorama, dictámenes y evidencia. Sin escritura |
| `ciencia_datos` | Equipo del modelo | Leer fotos, detecciones y correcciones; escribir anotaciones, datasets y modelos |
| `admin` | Administración de la plataforma | Maestros, reglas, usuarios |
| `servicio` | Trabajador de visión, Edge Functions | Escribir análisis y evaluaciones. Nunca desde el navegador |

---

## 2. Arquitectura general

```
                       ┌──────────────────────────────────────────────────────────────┐
  Teléfono / web       │                       SUPABASE (us-east-1)                   │
  (Next.js)            │                                                              │
 ┌──────────────┐ JWT  │  Auth ── hook de token: añade rol y programa al JWT          │
 │ Captura      │─────▶│                                                              │
 │ Revisión     │      │  Storage (privado)          Postgres                         │
 │ Panorama     │◀─────│  ├ fotos-originales  ◀───▶  ├ core      maestros y fichas    │
 └──────┬───────┘ RLS  │  ├ fotos-derivadas          ├ plan      reglas y planogramas │
        │ Realtime     │  ├ galeria                  ├ captura   mediciones y fotos   │
        │ (estado)     │  ├ rieles                   ├ vision    modelos y detecciones│
        │              │  ├ importaciones            ├ evaluacion motor de reglas     │
        │              │  └ datasets                 ├ revision  decisiones humanas   │
        │              │                             ├ historico auditorías manuales  │
        │              │  Edge Functions             ├ ml        galería (pgvector)…  │
        │              │  ├ validar-foto             ├ analitica vistas materializadas│
        │              │  ├ evaluar-medicion (TS)    ├ auditoria registro de cambios  │
        │              │  └ importar-auditoria       └ api       vistas y RPC expuestas│
        │              │                                                              │
        │              │  Queues (pgmq): analisis · evaluacion · derivados            │
        │              │  Cron (pg_cron): cierre mensual · muestra ciega · refrescos  │
        │              └───────────────┬──────────────────────────────▲───────────────┘
        │                              │ pgmq.read                    │ escribe detecciones
        │                              ▼                              │ (rol de servicio)
        │                     ┌──────────────────────────────────────┴─┐
        │                     │  TRABAJADOR DE VISIÓN (CPU, externo)    │
        │                     │  Python: rieles, cajas, embeddings, OCR │
        │                     └─────────────────────────────────────────┘
```

### 2.1 Qué hace cada pieza

| Pieza | Responsabilidad | Por qué ahí |
|---|---|---|
| **Postgres** | Fuente única de verdad: maestros, reglas, resultados, decisiones | Relacional, transaccional, con RLS |
| **Storage** | Binarios: fotos, recortes, artes, datasets | Fuera de la base; acceso con URLs firmadas de corta duración |
| **Auth + hook de token** | Identidad, y el rol y el programa como claims del JWT | Las políticas RLS leen el rol sin consultar tablas en cada fila |
| **Queues (pgmq)** | Trabajos asíncronos con reintento y visibilidad | Dentro de Postgres: sin broker externo, transaccional con los datos |
| **Cron (pg_cron)** | Cierre mensual, sorteo de auditoría ciega, refresco de vistas, retención | Habilitado por defecto en Supabase |
| **Realtime** | Estado del procesamiento en la interfaz | Reemplaza la isla dinámica simulada del prototipo |
| **Edge Functions** | Validación de fotos, motor de reglas (TypeScript), importaciones | Lógica corta, con 2 s de CPU por petición |
| **pgvector** | Galería de embeddings para el reconocimiento por vecinos | La galería es pequeña; tenerla en Postgres la hace consultable y versionable |
| **Trabajador de visión (CPU)** | Inferencia de visión | Las Edge Functions tienen 2 s de CPU y 256 MB. Con ~36 fotos al mes, una CPU común alcanza; la GPU solo se usa para entrenar, en otro equipo |

### 2.2 Dónde corre el motor de reglas

Hoy el motor vive en `web/src/domain` (TypeScript). La propuesta es moverlo a un **paquete compartido** (`packages/dominio`) y usarlo en dos lugares:

- **Edge Function `evaluar-medicion`** → evaluación **oficial**, persistida con la versión del motor.
- **App web** → vistas previas y simulaciones ("¿qué pasaría si…?") que no se guardan.

El trabajador de visión será probablemente Python, por el ecosistema de modelos, y **no** reimplementa reglas: escribe detecciones y encola la evaluación. **Una sola implementación de las reglas**, sin divergencias posibles entre lo que ve el auditor y lo que se paga.

---

## 3. Principios de diseño

1. **Lo observado es inmutable.** Foto original, EXIF, hash SHA-256 y hash perceptual se guardan al subir. No hay políticas de actualización ni borrado sobre los originales para ningún usuario.
2. **Todo resultado es reproducible.** Un dictamen se explica con esta ecuación, y todas sus piezas son claves foráneas:

   ```
   dictamen = revisión_humana(
                evaluación(
                  análisis(fotos[sha256], versión_pipeline{modelos, umbrales}),
                  versión_motor,
                  edición_plan{reglas, planograma},
                  ficha_PDV vigente en el período))
   ```

3. **Nada se sobreescribe.** Reprocesar con un modelo nuevo crea otro `analisis` y otra `evaluacion`; una sola se marca como vigente. Corregir un dictamen firmado crea una versión nueva que referencia a la anterior, con motivo.
4. **La máquina propone y el humano decide, en tablas distintas.** `evaluacion_*` es la propuesta; `revision_*` es la decisión. Así se mide la concordancia y se separan las etiquetas independientes (auditoría ciega) de las aceptaciones (sospechosas de sesgo).
5. **Vigencia explícita.** Fichas, ediciones del plan, artes de riel y asignaciones tienen `vigente_desde` y `vigente_hasta`, con restricciones que impiden solapes. La medición congela la ficha y la edición con las que se creó.
6. **Datos, no código.** Planogramas, mínimos, reglas de apilado y discrepancias son filas, no constantes en el código. Una nueva edición SWAT se carga sin desplegar.
7. **Mínimo privilegio.** RLS en todas las tablas, buckets privados y URLs firmadas. Las tablas internas no se exponen: el cliente solo ve el esquema `api`.
8. **Multi-programa desde el inicio.** Una columna `programa_id` cuesta poco hoy. Si Eficacia lleva este sistema a otro cliente u otro programa, evita una migración dolorosa.

---

## 4. Modelo de datos

### 4.1 Mapa de entidades

```
core.programa ─┬─< core.pdv ──< core.pdv_ficha (vigencia) >── plan.planograma
               │      │
               │      └─< core.asignacion >── core.usuario
               │
               └─< plan.edicion ─┬─< plan.planograma ──< plan.planograma_entrepano ─┬─< plan.planograma_columna ──< plan.planograma_item
                                 │                                                  └─< plan.minimo_grupo
                                 ├─< plan.regla_clase >── plan.clase_visual >── plan.grupo
                                 └─< plan.discrepancia
               plan.tipo_riel ──< plan.arte_riel (vigencia por campaña)

captura.medicion (pdv, período, ficha, edición, planograma congelados)
   ├─< captura.foto ──< captura.foto_chequeo
   │        └─< captura.foto_derivado
   ├─< vision.analisis (versión_pipeline) ─┬─< vision.entrepano_detectado ──< vision.caja_detectada
   │                                       └─< evaluacion.evaluacion ─┬─< evaluacion.resultado_grupo
   │                                                                  ├─< evaluacion.caja_evaluada
   │                                                                  ├─< evaluacion.diff
   │                                                                  └─< evaluacion.marca
   ├─< revision.revision (asistida | ciega) ─┬─< revision.conteo_grupo
   │                                         └─< revision.correccion >── vision.caja_detectada
   ├─< revision.alerta >── vision.caja_detectada
   └─1 revision.dictamen (inmutable al firmar; versiones con motivo)

historico.importacion ──< historico.auditoria_manual (pdv, período, grupo, caras, mínimo)
vision.modelo >─< vision.pipeline_version
ml.galeria_item (pgvector) · ml.anotacion · ml.dataset ──< ml.dataset_item · ml.evaluacion_modelo
```

### 4.2 Catálogo de tablas

Marcadas **MVP** las que hacen falta para conectar la app y recibir fotos reales. El resto entra cuando exista el modelo.

#### `core` — maestros

| Tabla | Columnas clave | Restricciones y notas | Fase |
|---|---|---|---|
| `programa` | `id`, `nombre` ("Plan Victoria"), `cliente` ("Haleon") | Clave de aislamiento entre programas | MVP |
| `pdv` | `id`, `programa_id`, `codigo` (el mismo del registro de auditoría), `nombre`, `ciudad`, `barrio`, `ubicacion` (punto geográfico), `estado` | `unique (programa_id, codigo)`. La ubicación permite validar el GPS de la foto | MVP |
| `pdv_ficha` | `pdv_id`, `vigente_desde`, `vigente_hasta`, `categoria`, `region`, `variante_cubo`, `mueble`, `registrado_por` | **Sin solapes de vigencia por PDV** (ver §4.3) | MVP |
| `usuario` | `id` (= `auth.users.id`), `nombre`, `rol`, `programa_id`, `activo` | El rol se copia al JWT con el hook de token | MVP |
| `asignacion` | `auditor_id`, `pdv_id`, `vigencia` (rango de fechas) | Define qué PDV ve cada auditor de campo | MVP |

#### `plan` — reglas del programa

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `edicion` | `id`, `programa_id`, `nombre` ("SWAT 3"), `vigente_desde`, `vigente_hasta`, `referencia_documento` (ubicación del PDF, **no** el archivo) | Una edición agrupa todas sus reglas | MVP |
| `grupo` | `codigo` (`dolex-verdes`…), `nombre`, `color` | Catálogo | MVP |
| `clase_visual` | `codigo` (`RA`, `FO`…), `nombre`, `marca`, `grupo_codigo` (nulo para estructurales y conjunto abierto), `tipo` | ~24 + 3 estructurales + 3 abiertas | MVP |
| `regla_clase` | `edicion_id`, `clase_codigo`, `regla_apilado`, `puede_parado`, `pendiente` | Las reglas de apilado cambian por edición | MVP |
| `planograma` | `id`, `edicion_id`, `categoria`, `region`, `variante_cubo`, `mueble` | `unique (edicion_id, categoria, region, variante_cubo, mueble)` | MVP |
| `planograma_entrepano` | `planograma_id`, `prioridad`, `tipo_riel` | `unique (planograma_id, prioridad)` | MVP |
| `planograma_columna` | `entrepano_id`, `posicion` | Orden de izquierda a derecha | MVP |
| `planograma_item` | `columna_id`, `nivel`, `clase_codigo`, `parado` | Nivel 0 = a ras de anaquel | MVP |
| `minimo_grupo` | `entrepano_id`, `grupo_codigo`, `minimo` | `check (minimo > 0)` | MVP |
| `discrepancia` | `edicion_id`, `codigo` (D1…D6), `texto`, `supuesto`, `estado` (abierta, confirmada, descartada), `resuelta_por`, `resuelta_en` | Las respuestas de Haleon quedan registradas | MVP |
| `tipo_riel` | `codigo`, `nombre`, `tipo_entrepano` | Catálogo | MVP |
| `arte_riel` | `tipo_riel`, `campana`, `ruta_imagen`, `vigente_desde`, `vigente_hasta` | La galería de artes que rota por campaña | Modelo |

#### `captura` — mediciones y fotos

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `medicion` | `id`, `pdv_id`, `periodo` (primer día del mes), `ficha_id`, `edicion_id`, `planograma_id` (**congelados al crear**), `estado`, `creada_por` | Estados en §5.1. Una sola medición activa por PDV y período: índice único parcial `(pdv_id, periodo) where estado <> 'anulada'` | MVP |
| `foto` | `id`, `medicion_id`, `ruta`, `sha256` (único), `phash`, `ancho`, `alto`, `bytes`, `exif` (JSON reducido), `tomada_en`, `gps`, `dispositivo`, `origen` (app, whatsapp_documento, carga_manual), `estado_validacion`, `subida_por`, `subida_en` | Inserción únicamente. El `sha256` único bloquea la misma foto dos veces; el `phash` detecta fotos reutilizadas de otro mes | MVP |
| `foto_chequeo` | `foto_id`, `chequeo` (resolución, original, fecha, gps, duplicado, riel, ángulo, desenfoque), `estado`, `detalle`, `version_validador` | Un registro por regla y por versión del validador | MVP |
| `foto_cobertura` | `foto_id`, `entrepano_prioridad`, `fuente` (auditor, modelo) | Qué entrepaños cubre cada foto: base del agregador y de la deduplicación (§4.2 del planteamiento, A1–A3) | MVP |
| `foto_derivado` | `foto_id`, `tipo` (miniatura, rectificada, recorte), `ruta`, `parametros`, `analisis_id` | Regenerables: se pueden borrar | Modelo |

#### `vision` — salida del modelo

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `modelo` | `id`, `componente` (detector_cajas, detector_estructura, embeddings, ocr, emparejador_rieles), `version`, `artefacto_uri`, `hash`, `dataset_id`, `metricas`, `estado` (experimental, sombra, produccion, retirado) | Registro de modelos | Modelo |
| `pipeline_version` | `id`, `nombre`, `version_motor_reglas`, `umbral_rechazo`, `config`; tabla puente `pipeline_modelo` | Una "versión del sistema completo". Cada análisis apunta a una | MVP (versión `demo`) |
| `analisis` | `id`, `medicion_id`, `pipeline_version_id`, `estado` (en_cola, procesando, listo, error), `vigente`, `intento`, `error`, `iniciado`, `terminado` | Un solo análisis vigente por medición. Reprocesar crea otro | MVP |
| `entrepano_detectado` | `analisis_id`, `foto_id`, `tipo_riel`, `arte_riel_id`, `confianza`, `poligono`, `homografia`, `px_por_cm`, `visible`, `planograma_entrepano_id` | `visible = false` distingue "no visible" de "ausente" | MVP |
| `caja_detectada` | `id`, `analisis_id`, `entrepano_detectado_id`, `foto_id`, `bbox` (en la foto original), `columna`, `nivel`, `parado`, `fondo`, `clase_codigo`, `confianza`, `distancia`, `top_k`, `ocr_texto`, `decision_conjunto_abierto` (haleon, otro_haleon, no_haleon, no_identificable), `ruta_recorte` | La salida mínima que el motor de reglas necesita | MVP |

#### `evaluacion` — motor de reglas

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `evaluacion` | `id`, `analisis_id`, `version_motor`, `version_formula`, `puntaje_propuesto`, `completa`, `creada_en` | Determinista: recalcularla con las mismas entradas da lo mismo | MVP |
| `caja_evaluada` | `evaluacion_id`, `caja_id`, `cuenta`, `motivo`, `grupo_codigo` | El "por qué" de cada caja | MVP |
| `resultado_grupo` | `evaluacion_id`, `entrepano_prioridad`, `grupo_codigo`, `caras`, `minimo`, `cumple`, `margen`, `evaluado` | Lo que ve la tabla de grupos | MVP |
| `diff` | `evaluacion_id`, `entrepano_prioridad`, `indice`, `tipo`, `columna_plan_id`, `columna_observada` | El diff contra el planograma | MVP |
| `marca` | `evaluacion_id`, `tipo` (riesgo, criterio, supuesto, duda, intruso, no_visible, fuera), `texto`, `referencia` | "Para el auditor" | MVP |

#### `revision` — decisiones humanas

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `revision` | `id`, `medicion_id`, `evaluacion_id`, `auditor_id`, `modo` (asistida, ciega), `iniciada`, `cerrada` | La auditoría ciega se identifica aquí | MVP |
| `conteo_grupo` | `revision_id`, `entrepano_prioridad`, `grupo_codigo`, `caras`, `cumple`, `acepto_propuesta`, `comentario` | El conteo **del humano**, independiente del sistema | MVP |
| `correccion` | `revision_id`, `caja_id`, `campo` (clase, existe, nivel, fondo, parado, cuenta), `valor_anterior`, `valor_nuevo`, `motivo`, `comentario` | Insumo directo del reentrenamiento | MVP |
| `alerta` | `id`, `caja_id`, `medicion_id`, `tipo` (intruso, no_identificable), `estado` (pendiente, confirmada, es_haleon, saltada), `motivo`, `resuelta_por`, `resuelta_en` | La cola de verificación | MVP |
| `dictamen` | `id`, `medicion_id`, `revision_id`, `version`, `reemplaza_a`, `puntaje_exhibicion`, `detalle`, `firmado_por`, `firmado_en`, `hash_evidencia`, `motivo_cambio` | **Inmutable al firmar** (ver §4.3). Es lo que va al pago | MVP |
| `muestra_ciega` | `periodo`, `medicion_id`, `semilla`, `sorteada_en` | Sorteo mensual reproducible | MVP |

#### `historico` — auditorías manuales

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `importacion` | `id`, `ruta_archivo` (bucket `importaciones`), `formato`, `importado_por`, `filas`, `errores`, `edicion_inferida` | Trazabilidad de cada carga | MVP |
| `auditoria_manual` | `importacion_id`, `pdv_id`, `periodo`, `grupo_codigo`, `caras`, `minimo`, `cumple`, `puntaje`, `datos_originales` | Verdad de campo. Se cruza con `evaluacion` en `analitica` | MVP |

#### `ml` — aprendizaje

| Tabla | Columnas clave | Notas | Fase |
|---|---|---|---|
| `galeria_item` | `id`, `clase_codigo`, `fuente` (packshot, jornada_captura, laboratorio, recorte_real, render), `ruta`, `modelo_embedding_id`, `embedding` (vector 768), `valido` | Índice HNSW. Fuente de verdad del reconocimiento por vecinos | Modelo |
| `anotacion` | `id`, `foto_id`, `tipo` (caja, entrepano, riel), `geometria`, `clase_codigo`, `atributos`, `fuente` (manual, preanotacion, correccion_auditor, auditoria_ciega), `autor`, `version` | La fuente permite excluir aceptaciones sin mirar (sesgo, H1) | Modelo |
| `dataset` + `dataset_item` | `nombre`, `version`, `congelado`, `estrategia` (leave-one-store-out), `manifiesto`; ítems con `split` y `pliegue` | Un dataset congelado no se modifica: se versiona | Modelo |
| `evaluacion_modelo` | `modelo_id`, `dataset_id`, `metricas` | Conteo exacto por grupo, concordancia, mAP… | Modelo |

#### `auditoria` y `api`

| Objeto | Qué es |
|---|---|
| `auditoria.cambio` | Registro genérico por disparador sobre tablas sensibles (fichas, reglas, dictámenes, usuarios): tabla, registro, operación, antes, después, actor, momento |
| `api.*` | Vistas (`security_invoker`) y funciones RPC que consume la app. **Es el único esquema expuesto por la API**; las tablas internas no son accesibles directamente desde el navegador |

### 4.3 Patrones críticos en SQL

Estos son los cuatro patrones en los que se apoya la integridad del sistema. El resto del esquema es convencional.

**Fichas sin solapes de vigencia**

```sql
create extension if not exists btree_gist;

create table core.pdv_ficha (
  id             uuid primary key default gen_random_uuid(),
  pdv_id         uuid not null references core.pdv(id),
  vigente_desde  date not null,
  vigente_hasta  date,                         -- null = vigente
  categoria      plan.categoria not null,
  region         plan.region not null,
  variante_cubo  plan.variante_cubo not null,
  mueble         plan.mueble not null,
  registrado_por uuid not null references core.usuario(id),
  registrado_en  timestamptz not null default now(),
  -- Un PDV no puede tener dos fichas vigentes el mismo día.
  exclude using gist (
    pdv_id with =,
    daterange(vigente_desde, coalesce(vigente_hasta, 'infinity'::date), '[)') with &&
  )
);
```

**Dictamen inmutable una vez firmado**

```sql
create function revision.proteger_dictamen() returns trigger
language plpgsql as $$
begin
  if old.firmado_en is not null then
    raise exception 'El dictamen % está firmado: registra una versión nueva con motivo', old.id;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger dictamen_inmutable
  before update or delete on revision.dictamen
  for each row execute function revision.proteger_dictamen();
```

**Rol en el JWT y políticas RLS**

> Implementado de otra forma: las políticas leen el rol de `core.usuario`, no del JWT (ver §11).

```sql
-- El hook de token copia core.usuario.rol a app_metadata.rol.
create function app.rol() returns text language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'rol', 'ninguno')
$$;

create function app.puede_ver_pdv(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.rol() in ('admin', 'supervisor', 'analista_haleon', 'ciencia_datos')
      or exists (
        select 1 from core.asignacion a
        where a.pdv_id = p
          and a.auditor_id = (select auth.uid())
          and current_date <@ a.vigencia
      )
$$;

alter table captura.medicion enable row level security;

create policy medicion_ver on captura.medicion
  for select to authenticated using (app.puede_ver_pdv(pdv_id));

create policy medicion_crear on captura.medicion
  for insert to authenticated
  with check (app.rol() in ('auditor_campo', 'supervisor') and app.puede_ver_pdv(pdv_id));
```

**Originales inmutables en Storage**

> Implementado con la ruta `{pdv_id}/{AAAA-MM}/…` en lugar del código del PDV (ver §11).

```sql
-- Ruta: fotos-originales/{codigo_pdv}/{AAAA-MM}/{uuid}.jpg
create policy originales_subir on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos-originales'
    and app.puede_subir_a_pdv((storage.foldername(name))[1])
  );

create policy originales_ver on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos-originales' and app.puede_ver_pdv_codigo((storage.foldername(name))[1]));

-- No hay políticas de UPDATE ni DELETE: ningún usuario puede alterar un original.
```

**Galería de embeddings consultable**

```sql
create extension if not exists vector;

create index galeria_hnsw on ml.galeria_item
  using hnsw (embedding vector_cosine_ops);

-- Los 5 vecinos más cercanos de un recorte: la "distancia al más parecido" de la pantalla de alertas.
select clase_codigo, embedding <=> $1 as distancia
from ml.galeria_item
where valido and modelo_embedding_id = $2
order by embedding <=> $1
limit 5;
```

---

## 5. Flujos de datos

### 5.1 Ciclo de vida de una medición

```
borrador ──fotos válidas──▶ fotos_cargadas ──analizar──▶ en_analisis ──▶ propuesta_lista
                                                                              │
              anulada ◀── (supervisor, con motivo)                     revisión
                                                                              ▼
                                         cerrada ◀── dictamen firmado ── en_revision
```

Las transiciones se hacen solo con funciones RPC (`api.analizar_medicion`, `api.firmar_dictamen`…), que validan el estado de origen. Nadie actualiza `estado` directamente.

### 5.2 Ingesta y validación

1. La app pide una **URL firmada de subida** para `fotos-originales/{pdv}/{AAAA-MM}/{uuid}.jpg` y sube el archivo. Por encima de 6 MB se usa la subida reanudable (TUS, en fragmentos de 6 MB), algo útil en la red móvil del punto de venta.
2. Inserta la fila en `captura.foto` con el `sha256` calculado en el teléfono.
3. Un disparador encola `validar-foto`. La Edge Function:
   - recalcula el hash y verifica que coincida;
   - relee el EXIF;
   - calcula el hash perceptual;
   - compara contra fotos de otros meses (reutilizadas);
   - compara el GPS contra la ubicación del PDV;
   - escribe en `foto_chequeo`.

   Repite en el servidor las reglas del validador del navegador, porque el cliente no es confiable.
4. Con al menos una foto válida, el auditor indica qué entrepaños cubre cada foto (`foto_cobertura`) y pulsa *Analizar*.

### 5.3 Análisis y evaluación

1. `api.analizar_medicion` crea el `analisis` (en cola) y hace `pgmq.send('analisis', …)`.
2. El **trabajador de visión** hace `pgmq.read` con un tiempo de visibilidad de 10 minutos, descarga las fotos con URLs firmadas, ejecuta el pipeline y escribe `entrepano_detectado`, `caja_detectada` y los recortes, todo con el rol de servicio. Al terminar, `pgmq.archive` y encola `evaluacion`.
3. La Edge Function **`evaluar-medicion`** carga detecciones, planograma, reglas y ficha congelados, ejecuta el motor TypeScript compartido y escribe `evaluacion` y sus tablas hijas. Si hay intrusos, crea las `alerta`.
4. El `analisis` pasa a `listo` y **Realtime** avisa a la interfaz.
5. Si algo falla, el mensaje vuelve a ser visible y se reintenta; con 3 fallos va a error y queda visible para soporte.

### 5.4 Revisión y dictamen

1. El 1 de cada mes, `pg_cron` sortea la **muestra ciega** (por ejemplo, un 20 % de las mediciones del período) con semilla guardada, para que el sorteo sea reproducible.
2. Si la medición está en la muestra, la revisión se abre en **modo ciego**: el API no devuelve la evaluación hasta que el auditor registra su `conteo_grupo`. La regla se aplica en la base, no en la interfaz.
3. El auditor resuelve alertas, registra correcciones y firma. **El dictamen queda inmutable.**

### 5.5 Retroalimentación al modelo

```
correccion + conteo_grupo(ciego) + alerta.resuelta
            │  proceso periódico: cura etiquetas
            ▼
      ml.anotacion (fuente = correccion_auditor | auditoria_ciega)
            │  congelar
            ▼
      ml.dataset vN (leave-one-store-out) ──▶ entrenamiento (fuera de Supabase)
                                                 │
                                                 ▼
      vision.modelo (sombra) ──▶ vision.pipeline_version nueva
            │  reprocesar mediciones pasadas → análisis no vigentes
            ▼
      analitica: concordancia nueva vs actual ──▶ promover a producción
```

**Regla:** las anotaciones que vienen de **aceptar la propuesta sin cambios** no entran como verdad de campo por defecto, porque podrían ser sesgo de automatización. Las que vienen de la auditoría ciega sí.

### 5.6 Cambio de edición del plan

Cuando llegue SWAT 4 se crea una `edicion` nueva con sus reglas, planogramas y discrepancias. Las mediciones viejas siguen apuntando a SWAT 3, así que comparar meses es honesto. **No se edita nunca una edición que ya tiene mediciones.**

### 5.7 Importación de auditorías manuales

El archivo crudo va al bucket `importaciones`; la Edge Function `importar-auditoria` lo valida contra los maestros y escribe `historico.auditoria_manual`. Las filas que no casan (PDV desconocido, grupo inexistente) quedan en `importacion.errores` para corregirse, no se descartan en silencio.

---

## 6. Seguridad y gobierno

### 6.1 Matriz de acceso

| Entidad | auditor_campo | supervisor | analista_haleon | ciencia_datos | admin |
|---|---|---|---|---|---|
| Maestros y fichas | L (sus PDV) | L | L | L | **E** |
| Reglas y planogramas | L | L | L | L | **E** |
| Mediciones y fotos | **E** (sus PDV) | **E** | L | L | L |
| Detecciones y evaluaciones | L (sus PDV) | L | L | L | L |
| Revisiones, alertas y correcciones | — | **E** | L | L | L |
| Dictamen | L (sus PDV) | **E y firma** | L | L | L |
| Auditorías manuales | — | **E** | L | L | **E** |
| Galería, anotaciones, datasets y modelos | — | — | — | **E** | L |
| Registro de cambios | — | — | — | — | L |

L = lectura · E = escritura. Las escrituras de visión y evaluación las hace solo el rol de servicio.

### 6.2 Protección de datos (Colombia)

> Esto es un análisis técnico, no una opinión legal: hay que validarlo con el área jurídica de Eficacia y de Haleon.

- **Hay datos personales en juego.** Los usuarios (nombre, correo) lo son. Las fotos pueden capturar a clientes o personal de la droguería. Los registros pueden traer nombres de propietarios y montos de pago.
- **Transferencia internacional.** La Ley 1581 de 2012 (art. 26) prohíbe transferir datos a países sin nivel adecuado de protección. La lista de la SIC (Circular Externa 005 de 2017) **incluye a EE. UU. y no incluye a Brasil**. Por eso la recomendación es **us-east-1** y no São Paulo. En ambos casos hace falta el acuerdo de tratamiento de datos con Supabase.
- **Minimización:**
  - el protocolo de captura pide no fotografiar personas;
  - el pipeline puede difuminar rostros en los derivados que se muestran a Haleon;
  - no se guardan datos de tarjetas ni de pagos más allá del puntaje y el valor del indicador.
- **Aviso de privacidad** a las droguerías participantes sobre el uso de las fotos.

### 6.3 Retención

| Dato | Retención propuesta | Justificación |
|---|---|---|
| Fotos originales | Vigencia del programa + plazo de reclamación (a definir con Haleon) | Evidencia ante disputas de pago |
| Derivados | 90 días después del cierre, salvo que estén en un dataset | Se pueden regenerar |
| Recortes en datasets | Mientras el dataset esté vigente | Reproducibilidad del entrenamiento |
| Dictámenes y registro de cambios | Igual que la contabilidad del programa | Auditoría |
| Usuarios inactivos | Anonimización a los N meses | Minimización |

Las purgas las ejecuta `pg_cron` y quedan en `auditoria.cambio`.

---

## 7. Analítica

Todo el Panorama de la app sale de **vistas materializadas** en el esquema `analitica`, refrescadas por `pg_cron` y al cerrar cada medición:

| Vista | Para qué |
|---|---|
| `mv_panorama_periodo` | Indicadores del período: PDV, exhibición promedio, grupos bajo mínimo, alertas |
| `mv_cumplimiento_grupo` | Qué grupos fallan más, por categoría y región |
| `mv_concordancia` | **Sistema frente a auditor** por grupo: la métrica que dice si el producto sirve (§8 del planteamiento) |
| `mv_concordancia_historica` | Sistema frente a los registros manuales importados |
| `mv_sesgo_automatizacion` | Tasa de aceptación sin cambios y discrepancia en revisiones ciegas (H1) |
| `mv_precision_alertas` | Alertas confirmadas frente a descartadas, por motivo |
| `mv_tiempo_auditoria` | Minutos por revisión: la métrica de valor (H3) |

A esta escala no hace falta un warehouse. Si algún día se necesita cruzar con ventas, se exporta a Parquet o al data warehouse de Eficacia.

---

## 8. Entornos, código y costo

| Entorno | Qué es |
|---|---|
| **Local** | Supabase CLI con Docker; los datos de demostración actuales cargados como semilla |
| **Desarrollo** | Proyecto Supabase con datos sintéticos; ramas de vista previa para cambios de esquema |
| **Producción** | Proyecto Supabase Pro en us-east-1, con copias de seguridad diarias; recuperación a un punto en el tiempo cuando el sistema afecte pagos |

- **El esquema es código.** Las migraciones viven en `supabase/migrations/` dentro del repo; nada se cambia a mano en el panel.
- **Tipos generados.** `supabase gen types` produce los tipos de TypeScript que usa la app. El dominio actual (`web/src/domain/tipos.ts`) se alinea con ellos.
- **Semilla desde el dominio.** Un script convierte los planogramas y catálogos de `web/src/domain` en SQL. Hay una sola fuente al migrar; después, la base pasa a ser la fuente de verdad.
- **Secretos.** La app solo usa la clave pública con la sesión del usuario. La clave de servicio vive únicamente en Edge Functions y en el trabajador.
- **Costo.** El plan Pro cubre de sobra el volumen previsto (base y almacenamiento). La recuperación a un punto en el tiempo y las ramas tienen costo adicional. **Con inferencia en CPU, el trabajador de visión es barato; el entrenamiento corre en un equipo propio con GPU.**

### Del prototipo a la base

| Hoy en `web/src/domain` | Pasa a |
|---|---|
| `catalogo.ts` (clases, grupos, rieles, categorías) | `plan.clase_visual`, `plan.grupo`, `plan.tipo_riel`, `plan.regla_clase` |
| `planogramas.ts` (16 planogramas) | `plan.planograma` y sus tablas hijas, en la edición SWAT 3 |
| `catalogo.ts` → `DISCREPANCIAS` | `plan.discrepancia` |
| `droguerias.ts` | `core.pdv` + `core.pdv_ficha` |
| `mediciones.ts` (demostración) | `captura.medicion` + `vision.analisis` con la versión de pipeline `demo` |
| `reglas.ts` + `alineacion.ts` | Paquete compartido `packages/dominio`, usado por la Edge Function y la app |
| `alertas.ts` | `revision.alerta`, creada por la evaluación |

---

## 9. Implementación por fases

> **No se ejecuta sin aprobación.** Es el orden propuesto.

| Fase | Entregable | Depende de |
|---|---|---|
| **D0 · Fundaciones** ✅ 2026-10-06 | Proyecto en us-east-1, migraciones `core` + `plan` + `captura` + `vision` + `evaluacion` + `revision` + `historico`, RLS, buckets, hook de token y semilla del Plan Victoria (ver §11) | — |
| **D1 · App conectada** | La app lee de Supabase por el esquema `api` en lugar de los módulos TypeScript; inicio de sesión | D0 |
| **D2 · Ingesta real** | Subida de fotos con URL firmada, validación en el servidor, cobertura de entrepaños | D1 + canal de fotos |
| **D3 · Histórico** | Importación de los registros de auditoría manual y vista de concordancia | Formato de los registros |
| **D4 · Revisión persistida** | Revisiones, alertas, correcciones, dictamen firmado y muestra ciega | D1 |
| **D5 · Visión** | Colas, trabajador de visión (CPU), evaluación oficial en Edge Function, esquema `ml` | Existencia del modelo |

---

## 10. Preguntas abiertas

> **Cambios propuestos tras el primer registro real** (agosto de 2026), sin aplicar:
> - códigos externos por PDV;
> - sección y origen de cada foto;
> - campos del sello;
> - ventas para el KPI;
> - importador del formato de liquidación.
>
> Detalle en [PLANTEAMIENTO.md](PLANTEAMIENTO.md) §2.9.7.

- [ ] **¿Quién es el dueño de los datos?** ¿Haleon, Eficacia o ambos? Define el contrato con Supabase, quién firma el acuerdo de tratamiento de datos y qué pasa si termina la relación.
- [ ] **Región:** ¿el área legal confirma us-east-1? ¿Hay alguna política de Haleon que exija otra región o proveedor?
- [ ] **¿Quién firma el dictamen**: el supervisor de Eficacia o alguien de Haleon? ¿Hace falta doble firma?
- [ ] **¿Cuánto tiempo hay que conservar las fotos** como evidencia de pago?
- [ ] **¿Qué formato tienen los registros de auditoría** que vas a compartir? Define el importador.
- [x] ~~¿Dónde se ejecuta la GPU?~~ **Decidido (2026-10-13):** la inferencia corre en CPU; el entrenamiento, en un equipo propio con GPU que tiene el mismo repositorio.
- [ ] ¿Dónde corre el trabajador de visión en producción? Basta un servidor con CPU.
- [ ] **¿Inicio de sesión corporativo?** ¿Eficacia y Haleon usan Microsoft Entra o Google Workspace? Supabase Auth soporta SSO por SAML 2.0; hay que confirmar en qué plan.
- [ ] **¿Qué porcentaje de auditoría ciega es operable?** El diseño asume 20 %.

---

## 11. Implementación de D0 (2026-10-06)

**Dónde:** proyecto `svpdgcollmmvyxfvtast`, región us-east-1, Postgres 17. Migraciones en `supabase/migrations/`, aplicadas con `supabase db push`.

| Migración | Contenido |
|---|---|
| `…150000_fundaciones` | `btree_gist`, los 9 esquemas, tipos del programa y roles |
| `…150100_core_y_plan` | Maestros, reglas por edición, `plan.planograma_para()` y protección de ediciones en uso |
| `…150200_captura` | Mediciones (congeladas al crearse, máquina de estados), fotos inmutables, chequeos, cobertura, derivados y ficha congelada al usarse |
| `…150300_vision_y_evaluacion` | Modelos, versiones de pipeline, análisis, entrepaños y cajas detectadas; evaluación y sus hijas |
| `…150400_revision_e_historico` | Revisión, conteos, correcciones, alertas, dictamen inmutable al firmar, muestra ciega; importaciones y auditoría manual |
| `…150500_auditoria` | `auditoria.cambio` y disparadores sobre las tablas sensibles |
| `…150600_seguridad` | Funciones de RLS, políticas, permisos y hook de token |
| `…150700_storage` | 6 buckets privados y sus políticas por carpeta |
| `…150800_semilla_plan_swat3` | Plan Victoria SWAT 3: programa, catálogos, reglas, categorías, D1–D6 y los 16 planogramas. **Generada** desde `web/src/domain` (`npm run semilla`) |
| `…160000_politicas_por_comando` | Separa las políticas de escritura por comando (aviso de rendimiento del asesor de Supabase) |
| `…170000_hook_nombre` | El hook de token también lleva el nombre de la persona (para la interfaz) |
| `…180000_registro_directo` | Disparador `core.crear_perfil`: toda cuenta nueva queda como supervisor del Plan Victoria (ver ACCESO_Y_SEGURIDAD §7) |

**Verificación**

- `npm run supabase:pruebas` corre 54 pruebas de comportamiento en una transacción que se deshace: lo que ve cada rol, mediciones congeladas, evidencia inmutable, auditoría ciega, dictamen firmado, ediciones protegidas, registro de cambios, hook y Storage. Pasan las 54.
- El asesor de Supabase (`supabase db advisors`) no reporta avisos de seguridad ni de rendimiento.
- `plan.planograma_para()` elige el mismo planograma que `planogramaPara()` del dominio en las 24 combinaciones de ficha.
- `web/src/lib/supabase/coherencia.ts` hace fallar `tsc` si los tipos de la base y los del dominio dejan de coincidir.

**En qué se apartó del diseño**

| Diseño (§4) | Implementado | Por qué |
|---|---|---|
| Las políticas leen el rol del JWT | Las políticas leen `core.usuario`; el hook copia rol y programa al JWT **solo para la interfaz** | Desactivar a alguien surte efecto de inmediato, sin esperar a que venza su token (1 h) |
| Rutas de Storage `{codigo_pdv}/…` | `{pdv_id}/{AAAA-MM}/…` | El código del PDV puede cambiar y solo es único dentro de un programa; el uuid no |
| Valores como `auditor_campo`, `no_visible` | `auditor-campo`, `no-visible` | Misma ortografía que el dominio en TypeScript: el motor escribe sin traducir |
| `ubicacion` geográfica | `latitud` y `longitud` | No hace falta PostGIS para validar la distancia del GPS |
| — | `plan.categoria_edicion` | Entrepaños, pago y transferencia por categoría también cambian por edición |
| — | `plan.region_planograma` (`costa`, `resto`, `total`) | Plata y Bronce no distinguen región |
| Validaciones descritas en §5 | Disparadores en la base: la medición resuelve ficha, edición y planograma al crearse; la ruta de la foto debe caer en la carpeta de su PDV y su mes; una ficha usada solo puede cerrar su vigencia | Las reglas se cumplen aunque el cliente mande otra cosa |
| Muestra ciega como regla de la interfaz | RLS oculta cajas, evaluación y alertas de una medición sorteada hasta que se cierra una revisión ciega, y obliga a que la revisión sea ciega | La regla no depende de la interfaz |

**Lo que todavía no existe**

- **Esquema `api`.** Ningún esquema propio está expuesto por la API de datos; las tablas no son accesibles desde el navegador. Las vistas y funciones RPC llegan en D1.
- **Esquema `ml`, colas (pgmq) y cron.** Llegan con el modelo (D5) y con la muestra ciega automática (D4).
- **Datos reales.** La base solo tiene las reglas del plan. Los 11 PDV de demostración están en `supabase/seed.sql`, que solo se carga en una base local (`supabase db reset`), nunca en el proyecto remoto.
- **Ajustes de Auth.** El hook de token quedó registrado. El registro sigue abierto, la contraseña mínima es de 6 caracteres y la protección contra contraseñas filtradas está apagada: se definen con el diseño del inicio de sesión.

## Fuentes

- Supabase — Processing large jobs with Edge Functions, Cron, and Queues: https://supabase.com/blog/processing-large-jobs-with-edge-functions
- Supabase Cron: https://supabase.com/modules/cron
- Límites de Edge Functions (CPU 2 s, 256 MB, tiempo de reloj 150/400 s): https://crontap.com/guides/supabase-cron-jobs
- Supabase Storage v3, subidas reanudables: https://supabase.com/blog/storage-v3-resumable-uploads
- Supabase Storage, políticas y URLs firmadas: https://www.runxbuild.com/blog/supabase-storage/
- Custom Access Token Hook: https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook
- JWT Claims Reference: https://supabase.com/docs/guides/auth/jwt-fields
- Regiones disponibles: https://supabase.com/docs/guides/platform/regions
- Read Replicas: https://supabase.com/blog/introducing-read-replicas
- Copias de seguridad y recuperación a un punto en el tiempo: https://supabase.com/features/database-backups
- Precios: https://supabase.com/pricing
- SIC, Circular Externa 005 de 2017 (lista de países con nivel adecuado): https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/circular_superindustria_0005_2017.htm
- Holland & Knight, cambios en la transferencia internacional de datos: https://www.hklaw.com/en/insights/publications/2017/08/cambios-en-la-transferencia-de-datos-personales-a
