# Cómo subir el módulo QR Producción a PULSE

> **Para quién:** la persona (o el agente) que lleva este módulo al repositorio de PULSE (`production-tracker`).
> **Situación de partida:** PULSE **ya tiene** QR Producción fusionado (rol, rutas, `tsconfig.qr.json`, `qrProduccionAccess.ts`,
> `qr_tiene_acceso()`, Edge Functions `qr-*`). Esto es una **actualización** sobre lo que hay, no un alta desde cero.
> **Norma que manda:** `docs/PULSE-guia-para-agentes.md` de PULSE (§8 Seguridad y §11 Prohibiciones no se negocian).
> Si algo de aquí contradice el código de PULSE, **gana PULSE**: avisa de la discrepancia y no la "arregles" por tu cuenta.

Orden de despliegue, siempre: **1) migración SQL → 2) Edge Functions → 3) frontend.**

---

## Paso 0 · Verificar en el arnés (antes de tocar PULSE)

Desde `pulse/` en este repo:

```bash
bun install
bun run lint          # 0 errores (hoy quedan 15 advertencias de fast-refresh/deps, no bloquean)
bun run test          # 107 archivos, 1182 pruebas
bun run build         # tsc -b + tsc -p tsconfig.qr.json + vite build
bun run verify:edge   # deno check de las 7 Edge Functions, sin empaquetar
bun run test:db       # requiere Docker + `supabase start` (SQL/RLS y funciones contra Supabase local)
```

Si algo falla, **no subas nada**. `test:db` necesita Docker; si no lo corriste, dilo en el PR.

## Paso 1 · Rama en PULSE

```bash
cd production-tracker
git checkout main && git pull
git checkout -b feat/qr-produccion-<lo-que-cambia>
npm ci
```

Nunca trabajes en `main`. Nada de `git push --force`.

## Paso 2 · Qué se copia y qué no

**Se copia (código del módulo):**

| Origen (arnés `pulse/`) | Destino en PULSE |
|---|---|
| `src/pages/qr-produccion/` | `src/pages/qr-produccion/` |
| `src/components/qr-produccion/` | `src/components/qr-produccion/` |
| `src/services/qr-produccion/` | `src/services/qr-produccion/` |
| `src/assets/qr-logos/` | `src/assets/qr-logos/` (los seis logos predeterminados del QR; Vite los emite como archivos del propio origen, sin tocar la CSP) |
| `supabase/functions/qr-*/` | `supabase/functions/qr-*/` |
| `supabase/functions/_shared/*.ts` | `supabase/functions/_shared/` (**ver Paso 3: no sobrescribas a ciegas**) |
| `supabase/functions/import_map.json` | se **fusiona** con el de PULSE (Paso 3) |
| `supabase/migrations/20261128000000_qr_proyectos_biblioteca.sql` | `supabase/migrations/` (nueva) |
| `supabase/migrations/20261201000000_qr_proyectos_tipo_rapido.sql` | `supabase/migrations/` (nueva; guardar «QR rápido» en Proyectos) |
| Bloque «Tipos del módulo QR Producción» de `src/types/index.ts` | se **reemplaza** el bloque equivalente en `src/types/index.ts` de PULSE |

**No se copia (arnés, PULSE ya tiene el suyo):**
`index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/integrations/supabase/client.ts`,
`src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `src/i18n/index.ts`, `package.json`, `bun.lock`,
`tsconfig*.json`, `eslint.config.js`, `vite.config.ts`, `vitest.db.config.ts`, `supabase/config.toml`,
`supabase/seed.sql` (**solo local**: crea una `user_roles` de prueba), `supabase/build-functions.ts`, `supabase/dist/`,
`supabase/check-imports.ts`, `supabase/smoke-test.ts`, `supabase/tests/`, cualquier `.env*`.

Copia con `rsync` en modo prueba primero y **revisa la lista** antes de quitar `--dry-run`:

```bash
A=../ic-qr-integracion/pulse   # ajusta la ruta
for d in src/pages/qr-produccion src/components/qr-produccion src/services/qr-produccion src/assets/qr-logos; do
  rsync -av --delete --dry-run "$A/$d/" "$d/"
done
```

`--delete` borra en PULSE los archivos que ya no existen en el módulo: revisa en la salida del `--dry-run` que solo
sean archivos de QR Producción.

## Paso 3 · Archivos compartidos: comparar, no pisar

Haz `diff` antes de copiar y fusiona a mano:

1. **`supabase/functions/_shared/`**: en PULSE también lo usan `send-email`, `workshop-daily-report`, etc.
   `log.ts` existe en los dos lados: **quédate con el de PULSE** si es distinto y comprueba que las funciones `qr-*`
   usan la misma firma (`log.info/warn/error` con objeto JSON). El resto de `_shared/*.ts` del módulo son propios de QR.
   **`_shared/xlsx-reader.ts`** ganó `writeTemplate()` (escribe la plantilla de importación con SheetJS, incluidas las notas de cabecera): si PULSE tiene su propia versión del archivo, **añade esa función a la de PULSE** en vez de reemplazarlo.
2. **`import_map.json`**: añade solo las claves que falten. Versiones **exactas** (no rangos):
   `zod` → `npm:zod@4.6.7`, `@supabase/supabase-js` → `jsr:@supabase/supabase-js@2.118.0`, `@/types/` → carpeta
   (ahora los imports son `@/types/index.ts`). No crees `deno.lock`.
3. **`src/services/qr-produccion/app/runtime-config.ts`**: la guía dice que PULSE ya lo tiene. **Conserva el de PULSE.**
   El módulo lo usa como `publicEnv().VITE_QR_DOMAIN` (objeto con las cinco claves de la allowlist). Si la firma de
   PULSE es otra (p. ej. `publicEnv("VITE_QR_DOMAIN")`), adapta los tres usos: `app/api-client.ts`,
   `links/own-links.ts` y `components/qr-produccion/forms/ResortLinkPicker.tsx`. El nombre del global
   (`window.__PULSE_RUNTIME_CONFIG__`) del arnés **es una suposición**.
4. **`supabase/functions/deno.json`**: el módulo ya no usa `sloppy-imports` (todos los imports de código compartido
   llevan `.ts`) y declara `types: ["./import-meta-env.d.ts"]`. Copia también `import-meta-env.d.ts` si PULSE no
   declara ya `ImportMeta.env` para Deno.

## Paso 4 · Rutas, tipos y configuración en PULSE

1. **`src/App.tsx`**: las páginas ahora son **exports con nombre**. Regístralas con `lazyNamed` y
   `ProtectedRoute` (mismos roles que las rutas QR existentes, definidos en `lib/qrProduccionAccess.ts`):
   ```tsx
   const QrProyectos = lazyNamed(() => import('./pages/qr-produccion/Proyectos'), 'Proyectos');
   // …igual para Piezas, Importar, EstiloQr, Diseno y Exportar
   <Route path="/qr-produccion/proyectos" element={<ProtectedRoute allowedRoles={QR_ROLES}><QrProyectos /></ProtectedRoute>} />
   ```
   **Nuevas:** `/qr-produccion/proyectos` (`Proyectos`, spec 014), `/qr-produccion/generador` (`Generador`, QR
   rápido) y `/qr-produccion/auditar` (`Auditar`, auditoría de PDF), estas dos de la spec 015. Las demás ya existen:
   solo cambia el import de `default` a con nombre. `StoreProvider`, `NotificationsProvider` y `ConfirmProvider` envuelven
   **solo** las rutas del módulo (layout de ruta), no toda la app. No reordenes los providers globales.
2. **`tsconfig.qr.json`**: comprueba que su `include` cubre `src/pages/qr-produccion`, `src/components/qr-produccion`,
   `src/services/qr-produccion` y que tiene `allowImportingTsExtensions: true` (los imports del código compartido
   con Deno llevan `.ts`). Usa como referencia el `tsconfig.qr.json` del arnés.
3. **ESLint**: añade al config de PULSE, limitado al módulo, la regla que impide a la UI importar el código de Deno:
   ```js
   { files: ['src/components/qr-produccion/**', 'src/pages/qr-produccion/**'], ignores: ['**/*.test.*'],
     rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['@/services/qr-produccion/backend/*'],
       message: 'La UI no importa backend/ (corre en Deno).' }] }] } }
   ```
4. **Ruta nueva dentro de una función existente (sin cambiar `config.toml`)**: `GET …/qr-importar-excel/template` entrega la plantilla de importación (`plantilla-importacion-piezas.xlsx`). Autentica igual que las demás rutas privadas de la función (JWT por `getUser` + rol con `qr_tiene_acceso()` evaluado como la persona), solo acepta GET y responde 404 a cualquier otra ruta; el POST de importación no cambia.
5. **`supabase/config.toml`**: solo `qr-resolver`, `qr-enlaces` y `qr-estable` con `verify_jwt = false`.
   `qr-exportar`, `qr-importar-excel`, `qr-vista-previa` y `qr-logo` → **`verify_jwt = true`** (si en PULSE ya
   está así, no cambies nada). Ver `supabase/config.qr-produccion.toml`.
6. **Tema**: el módulo usa además `--bg-page`, `--bg-elevated`, `--bg-hover`, `--overlay`. Si PULSE no las tiene,
   defínelas en los **tres** bloques (`:root`, `[data-theme="light"]`, `[data-theme="sepia"]`) de `src/index.css`
   o mapéalas a tokens existentes. `--text-disabled`, `--primary-hover` y `--on-primary` ya existen en PULSE.
7. **Dependencias**: comprueba que PULSE ya tiene `qr`, `fflate`, `zustand`, `zundo`, `idb-keyval`, `@dnd-kit/*`,
   `@tanstack/react-virtual`, `@xmldom/xmldom`, `pdf-lib` y `pdfjs-dist` (usa **la versión fijada de PULSE**; el
   arnés usa 6.4.299). **Nueva:** `jsqr@1.4.0` (exacta, aprobada por el responsable el 2026-11-28 para la auditoría;
   JS puro, sin WASM, así que **no** hace falta tocar la CSP). Si falta otra, **pregunta** antes de `npm install`.
   No cambies versiones fijadas (`zod` 4.6.7).
8. **CSP**: la auditoría carga el worker de pdfjs desde el propio origen (Vite lo emite como `pdf.worker.min-*.mjs`).
   Si PULSE ya usa pdfjs, `worker-src` ya lo permite; compruébalo en `index.html` **y** `nginx.conf`, sin ampliarla.
9. **Avisos y diseño de la pantalla de proyectos (cambios que tocan archivos compartidos del módulo):** `layout/NotificationsProvider.tsx` acepta `durationMs` (la ventana de «Deshacer» de 8 s) y `layout/AppShell.tsx` tiene una prop `wide` (ancho 1680 px) que usa solo `Proyectos.tsx`. Si PULSE tiene su propio proveedor de avisos o su propio layout, añade esas dos capacidades allí en lugar de reemplazar los archivos.
10. **Fixtures de la auditoría**: `audit/read-pdf-qr.test.ts` lee `tests/fixtures/audit` del repo original (2,6 MB).
   En PULSE esa carpeta no existe y la prueba queda **omitida**: copia los dos PDF o dilo en el PR (spec 015 T-007).

## Paso 5 · Verificar en PULSE

```bash
npm run lint          # 0 errores
npm test              # todo en verde
npm run build         # tsc -b (incluye tsconfig.qr.json) + vite build
npm run verify:edge   # Edge Functions
```

A mano, con `npm run dev` y Supabase **local** (nunca producción):
- [ ] Cuenta con rol «QR Producción»: entra a `/qr-produccion`, crea un proyecto, ábrelo desde **Proyectos**, renómbralo.
- [ ] **Eliminar con «Deshacer»**: elimina un proyecto: desaparece al instante y aparece «“nombre” eliminado · Deshacer». Pulsa «Deshacer»: vuelve y nada se borra. Repite sin deshacer: a los 8 s se borra de verdad. Con una cuenta que no es propietaria ni Admin, el borrado por lote debe avisar de cuáles no se borran.
- [ ] **Proyectos como gestor de archivos**: cambia entre cuadrícula, lista y detalles; filtra por Todos / Recientes / Míos / Del equipo; marca dos proyectos (casilla), comprueba la barra «2 seleccionados», Esc la quita y Ctrl/⌘+A marca todo. Con una cuenta que **no** es propietaria ni Admin, «Eliminar» por lote debe avisar de cuáles no puede borrar (y el RLS lo impide igual). En detalles, marcar una casilla **no** debe abrir el proyecto. Arrastra un `.qrproj` sobre la página.
- [ ] **Importar → «Descargar plantilla»**: baja `plantilla-importacion-piezas.xlsx` (hojas «Piezas» e «Instrucciones», con notas en las cabeceras). Súbela **sin tocar**: debe mostrar «Válidas 0 · Con errores 2» con «Fila de ejemplo» y «Importar 0 piezas». Cámbiale las filas por datos reales: se importan.
- [ ] Cuenta **sin** el rol: `/qr-produccion` redirige y las llamadas a funciones devuelven 401/403.
- [ ] Sesión caducada: el mensaje es «Tu sesión expiró o no es válida. Vuelve a iniciar sesión.» (no un texto en inglés).
- [ ] Temas **dark**, **light** y **sepia**; ancho de **320 px**; navegación con teclado.
- [ ] Exportar un PDF y leer el QR con un teléfono; al terminar aparece «Exportación completada» con los siguientes pasos.
- [ ] **QR rápido** (`/qr-produccion/generador`): crear uno de WiFi y uno de link, descargar el SVG y leerlo con un teléfono.
- [ ] **QR rápido guardado**: en el generador, escribe un nombre y «Guardar en Proyectos»; aparece en Proyectos como «QR rápido» (en detalles: Tipo «QR rápido», Contenido «1 QR»); ábrelo desde ahí (carga datos y estilo en el generador), cambia algo y «Actualizar en Proyectos». Con la migración `…tipo_rapido` sin aplicar saldría «0 piezas». El editor de placas no debe cargarlo como «proyecto más reciente».
- [ ] **Logos predeterminados** (estilo del QR y generador): los seis (Baglioni, Corona Palace, Le Blanc, Palace Elite, Fundación, Palace Contigo) se suben y se dibujan al centro; confirma que la Edge Function `qr-logo` acepta `Fundacion.svg` y `Palace Contigo.svg`.
- [ ] **Barra superior**: «Auditar QRs» abre la auditoría; el Inicio (tarjetas) aún no tiene ruta en el arnés.
- [ ] **Auditar** (`/qr-produccion/auditar`): sube un PDF exportado **y también una imagen PNG/JPG con un QR**; en el PDF todas las páginas salen «OK» y el CSV se descarga.
      Con un PDF sin QR, la página sale «Sin QR». En la pestaña de red, el PDF **no** se sube (solo viajan las URL).

## Paso 6 · PR

- Commits en **inglés**, Conventional Commits, un cambio lógico por commit. Ejemplo:
  `feat(qr-produccion): Add shared project library and align module with agent guide`.
- No toques `version.json`.
- Descripción del PR: contexto, qué cambió, cómo se probó, **qué no se pudo probar**, riesgos y **orden de despliegue**:
  1. Persona autorizada aplica `20261128000000_qr_proyectos_biblioteca.sql` en el SQL Editor (trae `ROLLBACK`
     comentado) y verifica con `SELECT * FROM public.qr_proyectos_resumen() LIMIT 1;` como usuario con rol.
     Después, `20261201000000_qr_proyectos_tipo_rapido.sql` (añade `tipo` a esa función; también con `ROLLBACK`
     comentado) y verifica que `SELECT tipo FROM public.qr_proyectos_resumen() LIMIT 1;` devuelve `placas` o `rapido`.
     Sin esta segunda, un QR rápido guardado aparece en Proyectos como «0 piezas».
  2. Desplegar las Edge Functions `qr-*` (con el cambio de `verify_jwt`).
  3. Desplegar el frontend (CI → `gh-cd.yml` con aprobación humana). **Un agente no despliega.**

## Pendientes que siguen abiertos (decírselo al revisor)

- `qr_roles_del_usuario()` lee `user_roles` o `profiles.roles`: confirmar que coincide con donde PULSE guarda los
  roles (`users.roles`, según la guía). Si no, es el **único** sitio que cambiar (spec 012 T-018).
- `qr-exportar` (tope de 100 piezas por llamada) no se ha medido en un Supabase remoto (T-019).
- Dominio de los QR (`VITE_QR_DOMAIN` / `QR_PUBLIC_BASE`): **permanente**, va impreso. Debe ser el definitivo (T-031).
- El SVG de cada QR generado se sirve público por `qr-resolver` (decisión D6 abierta).
- Rutas nuevas dentro de funciones existentes (no hay funciones nuevas ni cambios de `config.toml` por ellas):
  `POST qr-resolver/universal` (guarda el SVG saneado) y `POST qr-enlaces/audit/validate` (abre las URL de los QR
  con la protección SSRF del módulo). Solo tienen pruebas unitarias: no se han probado contra Supabase real.
- La auditoría usa `jsqr` en vez de `zxing-wasm` (spec 015 D7): un QR dañado sale como «Sin QR» en vez de «QR
  ilegible», y no se ha probado con QR muy estilizados.
- La ruta `GET qr-importar-excel/template` y la detección de filas de ejemplo (`EXAMPLE_ROW`, spec 003 US8) solo tienen pruebas unitarias y `deno check`: no se han probado contra un Supabase real.
- El gestor de proyectos solo se revisó con una tabla en memoria (capturas con Playwright en tres temas, 1280 y 375 px); falta probarlo con datos y roles reales.
- El arnés no ha corrido `test:db` tras este cambio (Docker apagado): el cambio a `verify_jwt = true` en cuatro
  funciones no se ha probado contra Supabase local.
