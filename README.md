# Haleon CV · Plan Victoria

Sistema de visión por computador de apoyo a la auditoría de exhibición del **Plan Victoria**, el programa de fidelización de Haleon para droguerías independientes. Proyecto Haleon × Eficacia.

## Estado

| Frente | Estado |
|---|---|
| Planteamiento del modelo | Definición — sin entrenamiento. Pendiente de validar con los registros de auditoría |
| App web | Prototipo navegable con datos de demostración y motor de reglas real |

## Contenido

```
CLAUDE.md                   contexto para retomar el trabajo: estado, reglas y pendientes
docs/
  PLANTEAMIENTO.md          documento vivo: alcance, evidencia, Plan Victoria, estrategia de modelado,
                            análisis de fallas, decisiones y preguntas abiertas
  ARQUITECTURA_DATOS.md     diseño del almacenamiento y gestión de datos (Supabase)
  diseno/
    IDENTIDAD_VISUAL.md     paleta, tipografía y concepto visual
    PROMPT_MOCKUP_V1.md     prompt usado para el mockup
    mockup-v1.html          mockup generado (versión previa al Plan Victoria)
web/                        app web (Next.js) — ver web/README.md
datos/                      fotos, registros de auditoría y documentos internos (no se versiona)
```

## Empezar

- Para retomar el trabajo (estado, reglas y pendientes): [CLAUDE.md](CLAUDE.md).
- Para entender el proyecto: [docs/PLANTEAMIENTO.md](docs/PLANTEAMIENTO.md), sección 0.1.
- Para ejecutar la app: `cd web && npm install && npm run dev`.

## Datos y confidencialidad

`datos/` está excluida de Git: contiene fotos de puntos de venta, registros de auditoría y el documento del Plan Victoria, que es material interno con prohibición de reproducción. En el repositorio solo viven las reglas extraídas de ese documento.
