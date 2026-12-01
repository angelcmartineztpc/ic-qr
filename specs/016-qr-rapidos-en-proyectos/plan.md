# Plan · Spec 016

## Decisiones
- **D1 · Dónde se guarda (decisión de la persona, 2026-12-01).** En la **biblioteca de Proyectos** del equipo, con la misma estructura que un proyecto de placas; no en el navegador ni en una biblioteca aparte. Se descartaron «solo este navegador» y una biblioteca nueva.
- **D2 · Una entrada = un QR.** Mismo envoltorio `project: { projectId, name }` que los proyectos de placas, para que renombrar, listar y borrar no cambien; contenido en `quick: { data, style }`. Formato `qr-quick-project`, versión 1 (`src/schemas/quick-project.ts`).
- **D3 · Distinguir por `kind`.** El resumen de la biblioteca gana `kind?: "quick"` (ausente = placas); `pieces = 1`. `PUT /api/projects/{id}` elige el esquema según `format`. Las entradas existentes no cambian.
- **D4 · Abrir.** El gestor no carga un QR rápido en el editor de placas; navega a `/generator?proyecto=<id>` y el generador lo pide por su id (`QuickSave.tsx`, efecto en `UniversalGeneratorScreen`).
- **D5 · PULSE.** Misma idea sobre `qr_proyectos` (columna `datos`), ver la sección PULSE de `tasks.md` (T003).

## Archivos (app Next)
`src/schemas/quick-project.ts`, `src/lib/projects/{quick,view,client}.ts`, `src/server/projects/library.ts`, `src/app/api/projects/[id]/route.ts`, `src/components/universal-qr/{QuickSave,UniversalGeneratorScreen}.tsx`, `src/app/generator/page.tsx`, `src/components/projects/{ProjectManager,ProjectCard,ProjectRow,ProjectTable}.tsx`.
