# Spec 015 · Paridad del módulo PULSE con la app original

**Estado:** en curso (2026-11-28) · **Origen:** petición de la persona («refactor con la versión del proyecto original»).
**Relación:** 012 (módulo PULSE), 014 (inicio y proyectos). Las funciones ya existen en la app Next (`src/`); aquí se llevan
al módulo `pulse/` con las reglas de `PULSE-guia-para-agentes.md` (spec 012 D7).

## Historias
- **US1 · Siguientes pasos al exportar.** Tras descargar el PDF, la persona ve qué puede hacer (seguir editando, empezar
  otro proyecto, ir a Proyectos), igual que en `src/components/editor/ExportNextSteps.tsx`.
- **US2 · Generador universal de QR** (`/qr-produccion/generador`). Un QR suelto de URL, WiFi, WhatsApp, correo, texto,
  contacto… con el mismo estilo del módulo; se descarga el SVG y se guarda saneado en el storage del módulo
  (como `POST /api/qr/universal`), por contenido: repetir no duplica.
- **US3 · Auditar QRs desde PDF** (`/qr-produccion/auditar`). La persona sube un PDF; cada QR se lee **en el navegador**
  (el PDF nunca se sube) y el servidor solo comprueba las direcciones; informe por página y CSV.

## Criterios de aceptación
- AC1 Sin MUI/Tailwind/Next: kit `components/qr-produccion/ui`, CSS Modules con tokens, iconos `lucide-react`, tres temas.
- AC2 Rutas privadas con `ProtectedRoute`; las rutas nuevas de Edge Function autentican dentro (`authenticate()` + rol).
- AC3 La comprobación de URL de la auditoría usa la protección SSRF del módulo (`backend/net/safe-fetch`).
- AC4 El SVG del generador se sanea en el servidor antes de guardarse (`sanitize-svg`); nunca se sube desde el cliente.
- AC5 Pruebas portadas del original (payload builders, modelos de auditoría, probe de URL, siguientes pasos) en verde.
- AC6 Lint 0 errores, `build`, `verify:edge` verdes.
