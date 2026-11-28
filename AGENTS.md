<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Regla permanente: todo cambio se documenta en Spec Kit

Aplica a **cualquier agente de IA** (Claude Code, Codex, Cursor, Antigravity, OpenCode, etc.) y a cualquier persona que use IA en este repositorio, incluido `pulse/`. Es la constitución (`.specify/memory/constitution.md`, «Flujo de trabajo») y no se negocia.

**Cada cambio se documenta, aunque sea pequeño** (un texto, un color, una corrección de una línea). Un cambio sin su registro no está terminado, y no se da por «listo» ni se hace commit sin él.

1. **Antes de empezar**, busca en [`specs/`](specs/) la feature a la que pertenece el cambio y lee su `spec.md`, `plan.md` y `tasks.md`.
2. **Capacidad o comportamiento nuevo** → spec nueva: `specs/NNN-nombre-corto/` (siguiente número libre) con `spec.md`, `plan.md` y `tasks.md`, usando los skills `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement` (con `/speckit-analyze` antes de implementar). Si el pedido ya llegó hecho, igual se escribe la spec; nunca se «deja para después».
3. **Cambio en algo que ya existe** (ajuste visual, corrección, refactor, texto) → actualiza la spec de esa feature: una tarea marcada `[x]` en su `tasks.md` (en una fase «Ajustes» si hace falta) y, si cambia una decisión, criterio de aceptación o diseño, también `spec.md`/`plan.md`. Si no hay spec que encaje, créala (paso 2).
4. **Siempre**, una línea en la bitácora de [`CHANGELOG.md`](CHANGELOG.md), con el formato existente: `[AAAA-MM-DD] · autor (humano o «Claude», «Codex»…) · spec NNN · archivos · qué cambió y por qué`. Fechas absolutas, nunca «hoy».
5. **Pruebas y verificación:** anota qué se verificó (typecheck, lint, pruebas, build) y qué **no** se pudo verificar. Un cambio que altera lógica lleva su prueba.
6. **Decisiones de la persona** (qué quiere, qué descartó, qué es ceñido a una sola sesión o compartido) van en el `plan.md` como decisión (`D#`) con su porqué: son lo que un agente nuevo no puede deducir del código.
7. **Una enmienda a los principios** de la constitución se hace solo con `/speckit-constitution`, subiendo la versión.
8. Todo esto se hace **en el mismo cambio** que el código, no en uno posterior. Si no puedes documentarlo, dilo y no cierres la tarea.
