# Haleon CV · Plan Victoria

Sistema de visión por computador de apoyo a la auditoría de exhibición del **Plan Victoria**, el programa de fidelización de Haleon para droguerías independientes. Proyecto Haleon × Eficacia.

## Estado

| Frente | Estado |
|---|---|
| Planteamiento del modelo | Definición — sin entrenamiento. Pendiente de validar con los registros de auditoría |
| App web | Prototipo navegable con motor de reglas real, registro e inicio de sesión reales y pantalla de carga; el panel aún muestra datos de demostración |
| Datos | Base creada en Supabase (fase D0): esquema completo con RLS, Storage y reglas del Plan Victoria SWAT 3 |

## Contenido

```
CLAUDE.md                   contexto para retomar el trabajo: estado, reglas y pendientes
docs/
  PLANTEAMIENTO.md          documento vivo: alcance, evidencia, Plan Victoria, estrategia de modelado,
                            análisis de fallas, decisiones y preguntas abiertas
  ARQUITECTURA_DATOS.md     diseño del almacenamiento y gestión de datos (Supabase); D0 implementada
  ACCESO_Y_SEGURIDAD.md     registro, inicio de sesión, sesión y protección contra filtraciones
  diseno/
    IDENTIDAD_VISUAL.md     paleta, tipografía y concepto visual
    PROMPT_MOCKUP_V1.md     prompt usado para el mockup
    mockup-v1.html          mockup generado (versión previa al Plan Victoria)
    pantalla-carga-mock.jpeg  referencia de la pantalla de carga
logos/                      logos originales de Haleon y Eficacia
supabase/                   migraciones, pruebas y semilla de la base (CLI de Supabase)
web/                        app web (Next.js) — ver web/README.md
datos/                      fotos, registros de auditoría y documentos internos (versionado: el repositorio es privado)
```

## Empezar

- Para retomar el trabajo (estado, reglas y pendientes): [CLAUDE.md](CLAUDE.md).
- Para entender el proyecto: [docs/PLANTEAMIENTO.md](docs/PLANTEAMIENTO.md), sección 0.1.
- Para ejecutar la app: `cd web && npm install && npm run dev`. Necesita `web/.env.local` (ver `web/.env.example` y la sección "En una máquina nueva" de [CLAUDE.md](CLAUDE.md)).

## Datos y confidencialidad

`datos/` está excluida de Git: contiene fotos de puntos de venta, registros de auditoría y el documento del Plan Victoria, que es material interno con prohibición de reproducción. En el repositorio solo viven las reglas extraídas de ese documento.
