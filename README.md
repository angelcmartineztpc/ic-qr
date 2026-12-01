# QR Production Generator

Herramienta interna para crear piezas físicas de metal de **70 × 70 mm** con datos de restaurante, mesa y un **QR vectorial**, y exportarlas como **PDF vectorial compatible con Adobe Illustrator** (y SVG por pieza). Incluye además un **generador rápido de QR sueltos**, una **auditoría de QR desde PDF** y una **biblioteca de proyectos compartida** por el equipo.

**Versión publicada:** https://qr-production-generator.angelcmartinez.workers.dev (Cloudflare Workers, sin contraseña: `ALLOW_UNAUTHENTICATED=true`; ver «Cloudflare Workers»).

El **charter del proyecto** (objetivos, alcance, requisitos, tecnologías, riesgos y pendientes) está en [`docs/CHARTER.md`](docs/CHARTER.md). La arquitectura completa, las decisiones y el plan por fases están en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Ese documento es normativo; su sección final, «Registro de decisiones», prevalece sobre el resto.

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Arquitectura | ✓ aprobada (2026-10-06) |
| 2 | Scaffolding, infraestructura y guardas | ✓ |
| 3 | Modelo de dominio y validación | ✓ |
| 4 | Núcleo vectorial: QR, texto, escena, SVG y PDF | ✓ (falta la verificación manual en Illustrator: [docs/ILLUSTRATOR.md](docs/ILLUSTRATOR.md)) |
| 5 | QR y storage (regla crítica de extremo a extremo en el servidor) | ✓ |
| 6 | Estado, document builder y formulario manual | ✓ |
| 7 | Importación de Excel | ✓ (falta probar con libros reales de Excel 365, Google Sheets y LibreOffice: `tests/fixtures/real/`) |
| 8 | Editor visual (`/preview`) | ✓ |
| 9 | Exportación en el servidor (`POST /api/export`) | ✓ |
| 10 | Descarga con progreso y cancelación | ✓ |
| — | Link estable del QR por resort y servicio (`/api/qr/{resort}/{servicio}`) | ✓ (integrado desde `qr-api-created`; ver «Link estable del QR») |
| — | Acortador de links del menú (`/s/{código}`) y Excel actualizado | ✓ Fase A (spec 011; Fase B en Supabase solo diseñada) |
| — | Rediseño UX/UI (`#274C69`, modo oscuro tonal) y despliegue en Cloudflare Workers con KV | ✓ publicado (spec 013) |
| — | Inicio unificado, proyecto en curso por pestaña y biblioteca de proyectos (`/projects`) | ✓ (spec 014) |
| — | Generador rápido de QR (`/generator`) y auditoría de QR desde PDF (`/audit`) | ✓ (en la app Next; llevados a PULSE en la spec 015) |
| — | Módulo PULSE «QR Producción» (`pulse/`) | en curso (specs 012 y 015; falta Supabase remoto) |
| 11–12 | Testing integral, pulido | pendiente (siguiente: **Fase 11, testing integral y endurecimiento**) |

## Requisitos

- **Node.js ≥ 22.12** (producción: Node 24)
- **Bun 1.4.2** (gestor de paquetes recomendado). npm también funciona.
- **Gotham** instalada en la máquina (tipografía de las piezas; ver «Fuentes»).

## Instalación

```bash
cp .env.example .env.local      # valores de desarrollo; sin secretos reales
bun install                     # o: npm install
bun run fonts:setup             # copia Gotham a assets/fonts/gotham (o: npm run fonts:setup)
```

### Fuentes

Gotham tiene **licencia comercial** (Hoefler & Co.), así que sus archivos **no se versionan**. `bun run fonts:setup` las busca por nombre PostScript en `~/Library/Fonts` y en la caché de Adobe Fonts, las convierte a `.woff2` si hace falta y verifica el sha256 contra [`assets/fonts/gotham/manifest.json`](assets/fonts/gotham/manifest.json). Para usar otra carpeta, define `FONTS_SOURCE_DIR=/ruta`. En Address Sans comprueba además una huella de anchos: rechaza «Address Sans Pro SemiBold» (ancho normal), que no es la **Cd** condensada de las piezas (ver [`assets/fonts/address-sans/README.md`](assets/fonts/address-sans/README.md)).

La **interfaz** usa Gotham (decisión del 2026-10-07; se publica en `/_next/static`, así que la licencia debe cubrir uso web). Los `.woff2` no se versionan: `bun run fonts:setup` los copia antes de `dev`/`build`. La tipografía de las **piezas** NO es Gotham: es **Address Sans Pro Cd Semibold**, la de la referencia `QR_Tropical_1M_Alimentos.pdf` (`assets/fonts/address-sans`, tampoco versionada; `bun run fonts:setup` instala ambas). La pieza `tropical-table` mide **70 × 70 mm** y reproduce el PDF de referencia. Las vistas previas de las piezas reciben el texto ya convertido en contornos desde el servidor.

## Scripts

Los nombres son iguales con Bun y con npm:

| Bun | npm | Qué hace |
|---|---|---|
| `bun run dev` | `npm run dev` | Servidor de desarrollo en http://localhost:3000 |
| `bun run build` | `npm run build` | Build de producción (`output: standalone`) |
| `bun run start` | `npm start` | Servir el build standalone (`node .next/standalone/server.js`, siempre en modo producción) |
| `bun run lint` | `npm run lint` | ESLint (calidad + capas de la arquitectura) |
| `bun run typecheck` | `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `bun run test` | `npm test` | Vitest: proyectos `unit`, `dom` e `integration` |
| `bun run test:e2e` | `npm run test:e2e` | Playwright (escritorio y móvil 390 × 844) |
| `bun run hash-password` | `npm run hash-password` | Genera `BASIC_AUTH_PASSWORD_SHA256` |
| `bun run check:sheetjs` | `npm run check:sheetjs` | Avisa si hay una versión nueva de SheetJS en su CDN |
| `bun run render:sample` | `npm run render:sample` | Genera PDF y SVG de muestra y la hoja de calibración en `out/` |

> **Atención:** `bun test` ejecuta el runner propio de Bun, no Vitest. Usa siempre `bun run test`.

**Lockfile:** `bun.lock` es el único lockfile versionado. Con npm, `npm install` genera un `package-lock.json` local que está en `.gitignore`.

**Playwright:** la primera vez hay que descargar los navegadores con `npx playwright install chromium`.

## Variables de entorno

Todas están documentadas en [`.env.example`](.env.example). Las más importantes:

| Variable | Desarrollo | Producción |
|---|---|---|
| `AUTH_MODE` | `none` | `basic` o `proxy` (con `none` el servidor **no arranca**) |
| `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD_SHA256` | — | usuario y SHA-256 de la contraseña (`bun run hash-password`) |
| `APP_ORIGINS`, `APP_ALLOWED_HOSTS` | localhost por defecto | **obligatorias** (CSRF y anti DNS-rebinding) |
| `STORAGE_PROVIDER` | `local` | `s3` (AWS S3, Cloudflare R2, Supabase, MinIO) o `r2` (binding de Workers) |
| `STORAGE_PUBLIC_BASE_URL` | `http://localhost:3000/api/storage` | dominio público del bucket |
| `NEXT_PUBLIC_QR_DOMAIN` | vacío (usa el origen de la app) | **dominio permanente** que se graba en los QR; se fija al compilar |

Al arrancar, la configuración se valida con Zod (`src/server/config/env-schema.ts`). Si falta algo o es inseguro, el proceso termina mostrando **todos** los problemas a la vez. Los secretos admiten la variante `*_FILE` (Docker/Kubernetes secrets).

## Docker

```bash
bun run fonts:setup                                  # Gotham debe estar en el contexto de build
docker build -t qr-production-generator .
docker run --rm -p 3000:3000 --read-only --tmpfs /tmp \
  -v qr-data:/app/.data --memory=1g -e NODE_OPTIONS=--max-old-space-size=700 \
  --env-file .env.production qr-production-generator
```

Con Compose (recomendado): `cp .env.docker.example .env.production`, completa los valores y `docker compose up --build -d` (`docker-compose.yml`: volumen, solo lectura, límites y healthcheck).

Bun se usa solo para instalar dependencias; el build y el runtime corren en **Node 24** (`node:24-trixie-slim`, fijada por digest). Next.js solo documenta Node como runtime, y en la imagen `oven/bun`, `node` es un alias de Bun. La imagen corre como usuario `node`, expone `HEALTHCHECK` sobre `/api/health` y solo `/app/.data` es escribible.

## Estructura

```
src/
  app/          páginas (Server Components) y Route Handlers (api/)
  components/   UI (MUI + Tailwind), islas cliente
  lib/          núcleo isomórfico (dominio, QR, escena, SVG) — sin servidor ni React
  server/       solo Node: entorno, guardas HTTP, storage, Excel, PDF
  lib/resorts/  resorts, servicios y destinos del link estable del QR
  schemas/      Zod      types/  tipos de dominio      templates/  plantillas de pieza
assets/fonts/   Gotham y Address Sans (no versionadas) + manifest
scripts/        utilidades (fuentes, contraseña, SheetJS, fuentes embebidas para Workers)
tests/          integración, e2e, helpers
docs/           CHARTER.md, ARCHITECTURE.md, ILLUSTRATOR.md
specs/          features 001–015 y F001–F004 (ver specs/README.md)
pulse/          módulo «QR Producción» para PULSE: Vite + CSS Modules + Supabase (ver pulse/PULSE_INTEGRATION.md)
.specify/       Spec Kit: constitución (memory/constitution.md), plantillas y scripts
CHANGELOG.md    bitácora de cada cambio (obligatoria, ver AGENTS.md)
```

Las reglas de capas (por ejemplo, que `components` y `lib` no puedan importar `server`) se imponen con ESLint.

## Link estable del QR

El QR se graba en metal y no se puede reimprimir barato, así que **no codifica el destino**: codifica `{dominio}/api/qr/{resortCode}/{servicio}` (por ejemplo `/api/qr/TGPC/pool`). Esa ruta responde `302` al destino vigente de [`src/lib/resorts/properties.ts`](src/lib/resorts/properties.ts), con `Cache-Control: no-store`; un resort o servicio desconocido da `404`. Cambiar un destino es editar ese archivo, sin reimprimir.

- En el formulario de pieza y en la importación, el selector **Resort + Servicio** rellena el «Link del menú» con esa URL estable.
- `NEXT_PUBLIC_QR_DOMAIN` debe ser el dominio **definitivo**: queda grabado en cada pieza. Vacío, se usa el origen actual de la app (solo para desarrollo).
- Es pública (la abren los huéspedes al escanear), igual que `/api/health` y, con storage local, `/api/storage/**`; no acepta destinos arbitrarios, solo los de la lista.

## Acortador de links del menú

Un «Link del menú» largo produce un QR denso con módulos diminutos (a partir de ~80 caracteres ya salta el aviso de módulos pequeños y, pasados ~110, la exportación se bloquea). Por eso **todo «Link del menú» se acorta siempre** y el QR codifica `{dominio}/s/{código}` (8 caracteres, p. ej. `/s/ab3de9xk`):

- **Es automático:** al **confirmar una importación** (Excel o CSV) y al **guardar una pieza** a mano. Si el servicio no responde, no se crea ninguna pieza con el link largo y se ofrece reintentar.
- **No cambia nunca para el mismo link:** el código sale de una huella del link, así que subir otra vez el mismo Excel (o escribir el mismo link en otra pieza) da **el mismo link corto** y no crea registros nuevos.
- **El destino se cambia sin reimprimir:** en el detalle de la pieza, «Cambiar destino». El código y el QR impreso no cambian; el destino anterior queda en el historial.
- **Excel actualizado:** tras importar (o desde el menú ⋮ de Piezas) **«Descargar Excel actualizado»** genera un `.xlsx` con los mismos encabezados que reconoce la importación, **el link corto reemplazando a «Link del menú»** y una columna «Link original (referencia)» con el destino. Con ese archivo se puede seguir trabajando: las filas que ya traen link corto se conservan tal cual. «Link del QR» solo se rellena para QR que la persona aportó.
- **No se acortan** los links propios (`/s/…` y `/api/qr/{resort}/{servicio}`) ni se toca el «Link del QR».
- `GET /s/{código}` es **público** (lo abren los huéspedes al escanear), responde 302 con `Cache-Control: no-store` y guarda en memoria el destino ~30 s. Crear y cambiar destinos exige sesión (`POST /api/links/shorten`, `GET`/`PATCH /api/links/{código}`, límite `RATE_LIMIT_LINKS_PER_MIN`).
- Los registros viven como `s/v1/{código}.json` en el mismo almacenamiento que los QR (local, S3, R2 o Supabase Storage) y **nunca se sirven** por `/api/storage`.

**Limitación conocida:** la detección de duplicados compara el «Link del menú»; volver a importar el Excel **original** (con links largos) no reconoce como duplicadas las piezas que ya tienen el link corto. Se continúa con el Excel actualizado. Detalle y diseño para Supabase (Fase B) en [`specs/011-acortador-de-links/`](specs/011-acortador-de-links/spec.md).

## Cloudflare Workers

La app también corre como Worker de Cloudflare con el adaptador [OpenNext](https://opennext.js.org/cloudflare) (`open-next.config.ts`, `wrangler.jsonc`). **Docker/Node sigue siendo la referencia**; el Worker es una segunda forma de desplegarla.

**Publicada en** https://qr-production-generator.angelcmartinez.workers.dev. Tal como está `wrangler.jsonc`, **no pide contraseña** (`ALLOW_UNAUTHENTICATED=true`): sirve para enseñar el diseño, no para datos reales. Para cerrarla, quita esa variable y configura `AUTH_MODE=basic` con sus secretos (ver abajo).

Qué cambia en el Worker:

- **Almacenamiento:** `STORAGE_PROVIDER=r2` usa el binding `QR_BUCKET` (R2) si existe; si no, el KV `QR_KV`, que es el que usa hoy la versión publicada (el bucket R2 está comentado en `wrangler.jsonc`). Ahí viven los SVG de QR (`qr/v1/*.svg`), los links cortos (`s/v1/*.json`) y los proyectos compartidos. Los archivos se sirven por `/api/storage/**`, que solo entrega claves de QR.
- **Fuentes de las piezas:** no hay disco. `bun run build` incrusta Address Sans en el bundle (`scripts/embed-server-fonts.mjs` → `src/server/fonts/embedded-fonts.generated.ts`, fuera de git), así que basta con haber hecho `bun run fonts:setup` antes. Con R2 también se pueden subir al prefijo privado `fonts/` con `bun run cf:fonts`. Nunca son públicas. Gotham (interfaz) va dentro del build.
- **Importación de Excel:** sin hilos, se lee dentro de la petición; el aislamiento lo da la plataforma.
- **Verificar un QR existente (Link del QR) no está disponible:** necesita `sharp`, que no existe en Workers. La pieza muestra un error visible y no se genera nada. Los QR nuevos, la exportación y la vista previa funcionan igual.
- **Licencias:** las de las fuentes deben cubrir subirlas a Cloudflare (van dentro del Worker).

```bash
cp .dev.vars.example .dev.vars   # y pon el sha256 de tu clave
bun run fonts:setup                          # fuentes (se incrustan al compilar)
bun run cf:build && bun run cf:preview       # http://localhost:8787 (Workers en local)

# Publicar (requiere tu cuenta; no se hace desde el repositorio sin tu permiso)
bunx wrangler login
bun run cf:deploy                            # build + subida; imprime la URL *.workers.dev

# Opcional: cerrar con contraseña
bunx wrangler secret put BASIC_AUTH_PASSWORD_SHA256   # y AUTH_MODE, BASIC_AUTH_USER
```

Detalle y decisiones en [`specs/009-cloudflare-workers/`](specs/009-cloudflare-workers/spec.md) y [`specs/013-rediseno-ux-ui-y-despliegue-cloudflare/`](specs/013-rediseno-ux-ui-y-despliegue-cloudflare/spec.md) (KV y fuentes embebidas).

## Seguridad (resumen)

Todo Route Handler se declara con `withApiGuards` (`src/server/http`), que comprueba en este orden:

1. Host permitido.
2. Autenticación.
3. `Content-Type` exacto y mismo origen (CSRF).
4. Rate limit.
5. Concurrencia (semáforo).
6. Tamaño del cuerpo.

Las páginas se autentican en `src/proxy.ts`. Las cabeceras de seguridad (CSP, `X-Frame-Options`, etc.) se definen en `next.config.ts`. Detalle completo en `docs/ARCHITECTURE.md` §S8.

## Cómo probar la Fase 2

```bash
bun run lint && bun run typecheck && bun run test && bun run build

# Servidor de producción con autenticación basic
H=$(printf 'una-clave-larga' | shasum -a 256 | cut -d' ' -f1)
NODE_ENV=production AUTH_MODE=basic BASIC_AUTH_USER=diseno BASIC_AUTH_PASSWORD_SHA256=$H \
  APP_ORIGINS=http://localhost:3000 APP_ALLOWED_HOSTS=localhost:3000 ALLOW_LOCAL_STORAGE_IN_PROD=true \
  PORT=3000 bun run start
curl -i localhost:3000/api/health                       # 200 {"ok":true}
curl -o /dev/null -w '%{http_code}\n' localhost:3000/   # 401
curl -I -u diseno:una-clave-larga localhost:3000/       # 200 + cabeceras CSP
NODE_ENV=production bun run start                       # se niega a arrancar y lista los problemas
```

## Cómo probar la Fase 3

```bash
bun run test:unit          # 170+ tests del dominio, sin navegador ni servidor
bun run test:coverage      # ≥ 90 % en lib/records, lib/layout y lib/document
```

Qué cubre (todo en `src/lib`, `src/schemas`, `src/types`, `src/templates`):

- **Regla crítica del QR** (`lib/records/qr-state.ts`): con Link del QR nunca se genera; un QR generado se reutiliza; si cambia el Link del menú queda *stale* y bloquea la exportación hasta decidir, con confirmación ligada que caduca.
- **Validación** (`lib/validation`): campos de texto libre; obligatorios Área, Mesa y Link del menú; URLs seguras (bloquea `javascript:`, `data:`, `file:`…); mensajes exactos del spec («Fila 18: Falta Link del menú»).
- **Duplicados** (`lib/records/duplicates.ts`): clave configurable y estrategias Mantener / Eliminar / Revisar; nada se borra en silencio.
- **Plantillas** (`src/templates`): TropicalTable con Gotham, `restaurant-default` y `custom-template` (guía en su README).
- **Empaquetado** (`lib/document/sheet.ts`): A4 por defecto → 3 × 5 = 15 piezas por página, 17 páginas para 248.
- **Editor** (`lib/layout`): límites de 50 × 50 mm, redimensionar, imantar y presets del QR.

## Cómo probar la Fase 4

```bash
bun run fonts:setup        # Gotham (una vez)
bun run test               # incluye PDF real con Gotham; sin Gotham esos tests se saltan
bun run render:sample      # archivos en out/ para abrir en Illustrator
```

Después sigue la guía [docs/ILLUSTRATOR.md](docs/ILLUSTRATOR.md): abre los archivos de `out/` y ejecuta `scripts/illustrator-check.jsx` dentro de Illustrator. Qué se verifica por código:

- **PDF vectorial:** 0 imágenes (ni objetos ni operadores de pintura), MediaBox A4 exacta (595.2756 × 841.8898 pt), cada pieza de 141.732 pt (50 mm), QR como un único path `f*`, texto en contornos (0 fuentes) o vivo (Gotham incrustada con ToUnicode y texto extraíble).
- **SVG:** `width="50mm" height="50mm" viewBox="0 0 500 500"`, XML bien formado, ids únicos, una capa por grupo y ninguna imagen, estilo ni script; el texto del usuario nunca inyecta elementos.
- **Rendimiento:** 1000 piezas (67 hojas) en menos de 10 s.

## Cómo probar la Fase 5

```bash
bun run test               # 490+ tests; incluye storage real, SDK de AWS y rutas
```

Con el servidor en marcha (`bun run build && PORT=3000 … bun run start`, ver «Cómo probar la Fase 2» para las variables) y `STORAGE_PROVIDER=local`:

```bash
A='-u diseno:una-clave-larga'; J='-H Content-Type:application/json -H Sec-Fetch-Site:same-origin'
# Sin Link del QR → se genera una sola vez y devuelve la URL pública
curl $A $J -X POST localhost:3000/api/qr/resolve -d '{"items":[{"recordId":"r1","menuUrl":"https://menu.example.com/tropical","expectedRevision":0}]}'
# Repetir → "reused"; nada nuevo en el storage
# Con Link del QR → nunca se genera ("failed", código unsafe-url)
# Verificar un QR existente (SVG): "existing-ok" y su contenido decodificado
curl $A $J -X POST localhost:3000/api/qr/resolve -d '{"verify":[{"recordId":"r2","qrUrl":"https://qr.cliente.com/m1.svg","menuUrl":"https://menu.example.com/tropical"}]}'
```

Los QR generados se guardan como `qr/v1/{sha256}.svg` (el mismo link siempre da el mismo archivo). Con S3, R2 o Supabase configura `STORAGE_*` en `.env` (ver `.env.example`); la ruta `/api/storage/*` solo existe con el proveedor `local`.

## Cómo probar la Fase 6

```bash
bun run test        # 660+ tests: estado, persistencia, acciones, QR en el cliente, interfaz (jsdom)
bun run test:e2e    # Playwright en escritorio y móvil (390 × 844) contra el servidor de producción
bun run dev         # y abre http://localhost:3000/editor
```

Qué se puede hacer en `/editor`:

- **+ Agregar nuevo:** formulario con validación en vivo y vista previa de la pieza (Área, Estación, Mesa, Sub-grupo, Concepto, Link del menú y Link del QR; todos de texto libre). Sin Link del QR se genera uno al guardar; con Link del QR se verifica ese archivo y **no** se genera otro.
- **Navegar y editar:** «Pieza N de M», rejilla paginada, búsqueda y filtros por contador (Con QR, Necesitan QR, Con errores).
- **Duplicar, eliminar (siempre con confirmación y [Deshacer]) y reordenar:** arrastrando, con teclado, «Mover a…» u «Ordenar por…».
- **Descargar SVG** de una pieza lista (50 × 50 mm, texto en contornos).
- **Proyecto:** autoguardado en el navegador, guardar y abrir `.qrproj.json` (abrirlo no regenera ningún QR), una sola pestaña escritora (la otra queda en solo lectura con «Tomar el control»).

La vista previa la dibuja el servidor con Gotham (`bun run fonts:setup` antes de `dev` o `start`); sin las fuentes responde 503 con un mensaje claro.

## Cómo probar la Fase 7

```bash
bun run test        # 790+ tests: guard del contenedor, cabeceras, pipeline, API real con el worker, interfaz
bun run test:e2e    # incluye tests/e2e/import.spec.ts (escritorio y móvil) contra el servidor de producción
bun run dev         # y abre http://localhost:3000/import
```

En `/import` (también desde «Importar Excel» en la barra):

- **Subir un .xlsx o un .csv** (arrastrar o «Seleccionar archivo»; en el móvil abre el selector). El CSV puede separar con coma, punto y como tabulador, y estar en UTF-8 o Windows-1252. Cualquier otro formato (PDF, imagen, .xls, texto sin tabla) se rechaza con el motivo.
- **Link del menú común (opcional):** si el archivo no trae la columna o la trae vacía, se usa ese link en esas filas. El archivo nunca se guarda: el servidor lo lee en memoria, dentro de un worker con límite de memoria y de tiempo.
- **Resumen:** filas encontradas, válidas, con errores y duplicadas, y pestañas **Errores** («Fila 18: Falta Link del menú»), **Duplicados** y **Avisos**, filtrables y copiables.
- **Columnas:** se reconocen alias y erratas pequeñas («No. Mesa», «Link del menú (URL)»). Si falta una columna obligatoria o hay una ambigua, se abre «Confirma las columnas».
- **Duplicados:** Mantener, Eliminar duplicados o Revisar manualmente (un interruptor por fila); la clave de duplicados es editable.
- **Añadir o Reemplazar** el proyecto, y opcionalmente **importar las filas con error como piezas a corregir**.
- **Informe de errores (.csv)** y resultado guardado en el navegador: recargar no pierde las filas con error hasta que lo descartes.
- Al confirmar se crean las piezas y se lanza la resolución de QR en lote: con **Link del QR** se verifica ese QR y **no se genera otro**; sin él se genera uno nuevo.

Archivos reales: copia libros de Excel 365, Google Sheets o LibreOffice en `tests/fixtures/real/` (no se versionan) y `bun run test` los importa con la ruta real.

## El flujo: cuatro pasos

La interfaz es un **stepper**: **1 Piezas → 2 Estilo del QR → 3 Diseño → 4 Exportar**. El logotipo vuelve al Inicio, que tiene siempre la misma forma: sin proyecto ofrece **+ Nueva pieza**, importar o abrir un `.qrproj.json`; con proyecto muestra su nombre, los conteos, **Continuar →** y atajos a cada paso.

El proyecto en curso se guarda en el navegador (IndexedDB) y **es de cada pestaña**: recargar no lo pierde y dos pestañas no se pisan.

| Paso | Ruta | Qué se hace |
|---|---|---|
| 1 · Piezas | `/editor` (e `/import`) | Crear o importar piezas, buscar, editar y comprobar el QR. |
| 2 · Estilo del QR | `/style` | Forma del QR y de sus módulos, esquinas, colores y logo SVG, con vista previa en vivo. |
| 3 · Diseño | `/preview` | Mover y redimensionar el QR y el texto, plantilla, deshacer. |
| 4 · Exportar | `/export` | Nombre, hoja, formato (PDF, ZIP de SVG u «Un PDF por Estación» en un ZIP), vista de hojas y **Descargar**. Al terminar, «Exportación completada» y los siguientes pasos (guardar `.qrproj`, empezar otro, volver al editor). |

Cada paso termina en una barra fija con **Atrás** y **Siguiente**; los pasos 2 a 4 esperan a que haya piezas. En el móvil el Stepper se resume en «Paso N de 4».

En la importación, **«Descargar plantilla»** entrega `plantilla-importacion-piezas.xlsx` con las cabeceras exactas y dos filas de ejemplo; esas filas de ejemplo se rechazan al importar («Fila de ejemplo») para que no acaben grabadas en metal.

### Otras herramientas (fuera del stepper)

| Ruta | Qué hace |
|---|---|
| `/projects` | **Biblioteca de proyectos compartida por todo el equipo** (sin dueños: la app no tiene usuarios). Gestor tipo administrador de archivos: guardar con control de revisión (409 si otra persona guardó antes), abrir, renombrar, descargar, eliminar con «Deshacer», tres vistas, búsqueda y selección múltiple. API: `/api/projects`, `/api/projects/{id}`. |
| `/generator` | **Crear QR rápido:** un QR suelto de URL, WiFi, contacto (vCard), WhatsApp, correo o texto, con el mismo estilo del paso 2. Se descarga el SVG, que el servidor sanea y guarda por contenido (`POST /api/qr/universal`; repetir no duplica). |
| `/audit` | **Auditar QRs (PDF o imágenes):** cada QR del PDF —o de imágenes sueltas (PNG, JPG, WebP…), de piezas propias o de cualquier QR existente— se lee **en el navegador** (el archivo no se sube) y el servidor solo comprueba que cada dirección abra (`POST /api/audit/validate`, con protección SSRF). Informe por página y CSV. |

### Estilo del QR (paso 2)

Parecido a [QR Code Styling](https://qr-code-styling.com/), pero **vectorial**: todo sale como paths (sin imágenes), listo para Illustrator y para grabado.

- **Forma:** contorno cuadrado o circular y seis formas de módulo (cuadrado, redondeado, muy redondeado, puntos, hoja, hoja suave).
- **Esquinas:** forma del marco y del centro de los tres cuadros de ubicación.
- **Colores:** módulos, marco, centro y fondo; cada uno puede quedarse «Automático» (el de la plantilla).
- **Logo:** un **SVG con contornos** (paths y rectángulos con relleno) al centro, con tamaño (5–30 %), espacio libre y, si quieres, un solo color. Se sanea en el servidor (`POST /api/qr/logo`): solo se guarda su geometría, nunca el SVG original.
- **Legibilidad:** el paso avisa cuando el contraste es bajo o el QR está invertido, y **bloquea la descarga** si el contraste es casi nulo o el logo tapa más de lo que la corrección de errores puede recuperar.

Reglas que no cambian: el estilo solo cambia **cómo se dibuja** la matriz; el contenido del QR y el archivo guardado en el storage son los mismos. Una pieza con **Link del QR** conserva ese recurso tal cual y **no se estiliza**. El estilo vive en `templateOverrides.qrStyle`: se guarda con el proyecto, se puede deshacer y viaja a la vista previa y a la exportación, que usan la misma escena.

## Cómo probar la Fase 8

```bash
bun run test        # 840+ tests (incluye la geometría, el estado y la pantalla /preview en jsdom)
bun run test:e2e    # Playwright: arrastre real con el ratón, teclado y 1000 piezas
bun run dev         # y abre http://localhost:3000/preview
```

En `/preview` (menú «Generar PDF»):

- **Mover y redimensionar** el QR (4 esquinas, siempre cuadrado) y el bloque de texto (8 manejadores) con el ratón o el dedo. Imán a los bordes, el centro, el margen de seguridad y la otra caja (6 px); reglas en mm y rejilla opcional de 1, 2 o 5 mm. **Esc** cancela el arrastre.
- **Teclado:** con una caja enfocada, flechas = 0,5 mm, Mayús = 5 mm, Alt = 0,1 mm. Cada caja anuncia sus coordenadas al lector de pantalla.
- **Coordenadas exactas** (X, Y, ancho, alto) en mm o cm; se validan al salir del campo y **nunca se corrigen en silencio**: si no caben, se explica por qué.
- **Posición del QR** (abajo centrado / izquierda / derecha / centro) y aviso de solape con «Ajustar bloque de texto».
- **Ámbito:** «Todas las piezas» o «Solo esta pieza»; con piezas personalizadas aparece «Aplicar también a ellas».
- **Plantilla:** cambiar de plantilla y ajustar texto, tamaño, alineación, color, peso, margen y visibilidad de cada línea, zona de silencio y color del QR; un valor no válido se rechaza con su motivo.
- **PDF:** nombre del archivo (por defecto con fecha y hora locales), hoja o una pieza por página, A4 / Carta / personalizada, márgenes, separación y sangrado, y el resultado en vivo («6 por página · 2 páginas» o por qué no cabe). Las hojas se ven en miniatura, virtualizadas.
- **Deshacer / rehacer** (Ctrl/⌘ + Z) del diseño, la plantilla y las opciones del PDF.

## Cómo probar la Fase 9

```bash
bun run test                                   # incluye tests/integration/export.test.ts (la ruta real, el storage real y el PDF/ZIP resultantes)
```

`POST /api/export` recibe las piezas ya proyectadas (`lib/export/build-request.ts`) y devuelve un **stream de frames** (`lib/export/frames.ts`): progreso, metadatos de cada archivo, trozos de 64 KB, avisos y `DONE`. Genera el **PDF vectorial** y, si se pide, el **ZIP de SVG** (`001.svg`, `002.svg`… numerado sobre la lista exportada). No sube nada al storage, no genera QR y no sale a la red: solo lee. Antes de dibujar comprueba que el QR de cada pieza es exactamente el archivo al que apunta; si una pieza está pendiente, desactualizada sin confirmar o con errores, responde 400 indicando cuál.

## Cómo probar la Fase 10

```bash
bun run test        # 900+ tests (acciones de exportación, cliente del stream, avisos)
bun run test:e2e    # incluye export.spec.ts y export-1000.spec.ts (descarga real de PDF y ZIP)
bun run dev         # /preview → «Descargar PDF»
```

En `/preview`, **Descargar PDF**:

1. Si hay QR pendientes o sin verificar, los **resuelve primero** (con progreso). Los QR que ya tienen Link del QR solo se verifican: nunca se genera otro.
2. Si alguna pieza bloquea (QR con error, desactualizado sin confirmar, datos con errores), un diálogo la **lista con su motivo** y ofrece **Ir a corregir** o **Excluir N piezas de esta exportación**. Las excluidas no viajan y el resto se numera 1…n; «Volver a incluirlas» las recupera.
3. Si el QR se solapa con el texto en alguna pieza, **pide confirmación**.
4. Muestra el progreso real: «Generando PDF…» (piezas), «Preparando descarga…» y «Descargando…» (MB), con **Cancelar**. El PDF se descarga solo; con «También un ZIP con un SVG por pieza», el ZIP se ofrece aparte («Descargar ZIP»).
5. Al terminar el proyecto cuenta como exportado («Cambios sin descargar» desaparece). Si la descarga se corta: «La descarga se interrumpió» con **Reintentar**; sin conexión, un mensaje claro.

Mientras se genera, cerrar o recargar la pestaña pide confirmación al navegador.

## Módulo PULSE (`pulse/`)

La misma herramienta reescrita como módulo «QR Producción» de PULSE: Vite + React 19 + CSS Modules, con el servidor en **Supabase** (Edge Functions, Storage y Postgres con RLS) en lugar de Node. Ruta `/qr-produccion`, rol «QR Producción», tres temas (Dark/Light/Sepia). Tiene su propio `package.json`; desde `pulse/`: `bun install`, `bun run test`, `bun run build`.

Estado: validado contra Supabase **local**; falta Supabase remoto. Cómo llevarlo al repositorio de PULSE: [`pulse/PULSE_INTEGRATION.md`](pulse/PULSE_INTEGRATION.md). Specs: [012](specs/012-modulo-pulse/spec.md) (migración) y [015](specs/015-paridad-modulo-pulse/spec.md) (paridad con esta app: generador, auditoría y siguientes pasos).

## Spec Kit (desarrollo guiado por especificaciones)

[Spec Kit](https://github.com/github/spec-kit) 1.1.1 está instalado en el repositorio para **Claude Code** (`.claude/skills/speckit-*`) y para **GitHub Copilot** (`.github/skills/speckit-*`); el default de la CLI sigue siendo Copilot (`specify integration use claude` lo cambia). La constitución del proyecto está en `.specify/memory/constitution.md` (v1.3.0) y se enmienda solo con `/speckit-constitution`.

**Regla permanente (ver [`AGENTS.md`](AGENTS.md)):** todo cambio, por pequeño que sea, se documenta en la spec de su feature (`specs/NNN-*/tasks.md`, y `spec.md`/`plan.md` si cambia una decisión) y con una línea en [`CHANGELOG.md`](CHANGELOG.md), en el mismo cambio que el código. Vale para personas y para cualquier agente de IA.

En Claude Code, los skills son `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement`, `/speckit-analyze`, `/speckit-checklist`, `/speckit-constitution`, `/speckit-converge` y `/speckit-taskstoissues`. Estado de la instalación: `specify integration status` (el aviso `unsafe-multi-install` es esperado: Copilot no está declarado compatible con otras integraciones).

