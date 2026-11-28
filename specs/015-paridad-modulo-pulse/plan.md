# Plan · Spec 015

## Decisiones
- **D1 · Las tres funciones (decisión de la persona, 2026-11-28).** Siguientes pasos, generador universal y auditoría.
- **D2 · `jsqr` en vez de `zxing-wasm` (2026-11-28).** El original decodifica con `zxing-wasm`; su WASM exige
  `'wasm-unsafe-eval'` en la CSP de PULSE, que la guía no permite ampliar sin aprobación. `jsqr` (JS puro, Apache-2.0)
  queda aprobada por la persona como dependencia de producción y se carga solo en la ruta de auditoría. Límite: lee peor
  QR muy estilizados; se valida con los PDF de prueba del original.
- **D3 · Sin funciones nuevas.** Las rutas de servidor van dentro de funciones existentes que ya autentican rutas
  privadas: `POST qr-resolver/universal` (SVG saneado al storage) y `POST qr-enlaces/audit/validate` (estado de URL).
  Así `config.toml` no cambia y no nace ninguna función con `verify_jwt = false` nueva.
- **D4 · `pdfjs-dist` fijo en 6.4.299** (la versión del original; PULSE ya lo tiene fijado: al fusionar se usa la de PULSE).
- **D5 · Destinos de «siguientes pasos».** El original enlazaba a `/editor` y al Dashboard; en el módulo «Volver al editor» va a `/qr-produccion` (pantalla de piezas) e «Ir al Dashboard» pasa a «Ir a Proyectos» (`/qr-produccion/proyectos`), porque el módulo no tiene un dashboard con ruta propia.
- **D6 · Generador: diferencias con el original.** El SVG se guarda en `qr_activos` (`tipo = "generado"`) con la misma clave por hash que los QR de producción; cuenta para `QR_MAX_NEW_OBJECTS_PER_HOUR`, pero la ruta no bloquea por cuota (el original tampoco tenía). `origin`/`kind` viajan pero el adaptador de Supabase no los guarda. Los deslizadores del logo se muestran (el `LogoControls` del módulo no tiene `hideSliders`). WhatsApp usa el icono `MessageCircle` (lucide no tiene el de la marca).
- **D7 · Límites de jsqr frente a zxing (medidos).** Con los PDF de prueba lee el 100 %. Pero no distingue «QR ilegible» de «sin QR» (un QR dañado sale como «Sin QR»; el texto de ayuda cubre ambos casos) y devuelve un código por pasada (se tapa cada QR encontrado y se busca otra vez, hasta 32 por página). QR muy estilizados: sin fixture, no verificado.
