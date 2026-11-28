# Tasks: Inicio unificado, proyecto por pestaña y biblioteca compartida

**Prerequisites**: [spec.md](spec.md), [plan.md](plan.md)

## Phase 1: Inicio unificado (US1)
- [x] T001 `DashboardPanel.tsx`: una sola composición `EmptyState` con y sin proyecto (Continuar, «Ir directo al paso», «Otras acciones»); `data-testid` `continue-card` / `first-use-empty-state` conservados
- [x] T002 Texto de la guía: «sigue los 4 pasos» (Inicio no tiene barra de pasos arriba)
- [x] T003 Probar `src/components/records` (69 pruebas pasan)

## Phase 2: Proyecto en curso por pestaña (US2)
- [x] T004 `idb.ts`: `createSessionKv` (id en `sessionStorage`, prefijo `s:{id}:`) y `pruneStaleSessions` (7 días y datos sin prefijo)
- [x] T005 `StoreProvider.tsx`: usar el almacén de sesión, candado de escritor por sesión; sin IndexedDB, solo memoria
- [ ] T006 Prueba automática de `createSessionKv`/`pruneStaleSessions` (hoy cubierto solo por la suite existente)

## Phase 3: Biblioteca compartida en el servidor (US3)
- [x] T007 `keys.ts`: `PROJECT_KEY_PATTERN`, `projectStorageKey`, incluidas en `isManagedKey` y excluidas de `isValidKey`
- [x] T008 `library.ts` (`ProjectLibrary`: list/get/save con revisión/rename/remove, escrituras serializadas) + `library.test.ts` (5 pruebas)
- [x] T009 Rutas `GET /api/projects`, `GET|PUT|PATCH|DELETE /api/projects/[id]`; `CONFLICT` en `ApiErrorCode`
- [x] T010 Humo de la API contra el servidor de desarrollo: guardar, 409 sin revisión, revisión 2, 409 por revisión vieja, renombrar (índice y archivo), leer, id inválido 404, borrar (204 y 404)
- [x] T011 `src/lib/projects/client.ts` + `client.test.ts` (búsqueda, orden, antigüedad)
- [x] T012 `ProjectManager`, `ProjectRow`, `RenameDialog`, página `/projects`, enlace «Proyectos» en `AppShell` y «Proyectos guardados» en Inicio
- [x] T013 `ProjectManager.test.tsx` (5 pruebas: lista, búsqueda, eliminar con confirmación, guardar actual, vacío desactivado)
- [ ] T014 Revisión visual en navegador y en móvil (320 px) de `/projects`
- [ ] T015 Pasar el índice a Postgres si se despliega con varias réplicas (D3)

## Phase 4: Gestor en PULSE (US4)
- [x] T016 Migración `20261128000000_qr_proyectos_biblioteca.sql` (`qr_proyectos_resumen`, `qr_proyecto_renombrar`) y espejo en `patch-qr-produccion.sql`
- [x] T017 `ProjectTable`: `list`, `rename`, `remove`; `RemoteProjectPersistence.discardPending`; `Runtime.projectTable` y `openRemote`
- [x] T018 `ProjectManager` de PULSE, página y ruta `/qr-produccion/proyectos`, enlace en cabecera; pruebas (10)
- [ ] T019 Probar la migración contra Supabase local (`bun run test:db`) y el flujo con RLS real

## Phase 5: Proceso (US-FR-006)
- [x] T020 Constitución 1.3.0 («Todo cambio se documenta») y sección permanente en `AGENTS.md`

## Phase 6: Ajustes · Gestor de proyectos como gestor de archivos (PULSE, 2026-11-28)
- [x] T021 Lógica pura en `project-library.ts`: `parseScope/parseSort/parseView` (la URL no es de fiar), `countByScope`, `groupByRecency` (días naturales: Hoy / Esta semana / Este mes / Anteriores), `initials`, `toneOf` y `projectName`. 8 pruebas nuevas (12 en total).
- [x] T022 Tres vistas: cuadrícula (`ProjectCard`), lista (`ProjectRow`) y detalles (`ProjectTable`, con columnas ordenables y `aria-sort`). Piezas compartidas en `ProjectParts` (miniatura con iniciales, insignias, destino de apertura, menú ⋮). La tarjeta/fila entera abre el proyecto; el abierto continúa en el editor.
- [x] T023 `ProjectSidebar` (acciones «Nuevo proyecto» / «Abrir archivo» + ubicaciones Todos / Míos / Del equipo con conteo, como un riel de navegación M3; en móvil pasa a tira deslizable) y `ProjectToolbar` (búsqueda en píldora con botón de borrar, orden, selector de vista).
- [x] T024 `ProjectManager`: búsqueda, filtro, orden y vista en la URL (`?q&filtro&orden&vista`, valores por defecto omitidos); la vista se recuerda en `localStorage` (con `try/catch`); arrastrar un `.qrproj` sobre la página lo abre (siempre se evita que el navegador lo abra y pierda el proyecto actual).
- [x] T025 Pruebas de `ProjectManager` (4 nuevas, 9 en total): cambio y memoria de vista, ubicaciones con conteo, orden desde el encabezado y agrupación, aviso al arrastrar.
- [x] T026 Revisión visual con Playwright (Chromium, datos de ejemplo, vista previa temporal ya borrada): escritorio 1280 px y móvil 375 px, en dark, light y sepia, las tres vistas. Corregido tras verla: el texto oculto «Acciones» desbordaba la página (843 px en 375) → contenedor `position: relative`; cuadrícula móvil a dos columnas; sin la insignia «Del equipo» duplicada en detalles; menú ⋮ separado del borde.
- [ ] T027 Sin hacer (alcance acotado a propósito): selección múltiple y borrado por lote, menú contextual con clic derecho, carpetas/etiquetas, miniaturas reales de las piezas (hoy son iniciales + tono estable), virtualización por encima de ~50 proyectos.
- [ ] T028 Navegador real contra Supabase (la vista previa usó una tabla en memoria), teclado de punta a punta y lector de pantalla: sin verificar.

## Phase 7: Ajustes · Gestor de proyectos de la app Next (src/, 2026-11-28)
La Phase 6 rediseñó solo el módulo PULSE; la persona señaló que `/projects` de la app original seguía igual. Mismo rediseño, adaptado a MUI + Tailwind y a la ausencia de propietarios (D5).
- [x] T029 `src/lib/projects/view.ts` (+ 9 pruebas): `parseView`, `groupByRecency` (genérica), `initials`, `toneOf`, `projectLabel`.
- [x] T030 Tres vistas en `src/components/projects/`: `ProjectCard` (cuadrícula), `ProjectRow` (lista), `ProjectTable` (detalles, columnas ordenables con `aria-sort`), piezas compartidas en `ProjectParts` (miniatura con iniciales y tono de tokens del tema, destino de apertura, menú con Renombrar / Descargar / Eliminar), `ProjectToolbar` (búsqueda en píldora, orden, vista) y `useStoredView` (`useSyncExternalStore`: el servidor y la primera pintura usan la cuadrícula, sin desajuste de hidratación).
- [x] T031 `ProjectManager`: acciones a la izquierda (sin ubicaciones Míos/Del equipo: no hay propietarios), contenido agrupado por antigüedad, arrastrar un `.qrproj` abre, un único gesto de movimiento (`.projects-settle` en `globals.css`, respeta `prefers-reduced-motion`). Pruebas del gestor: 8 (3 nuevas).
- [x] T032 Revisión visual con Playwright sobre el servidor de desarrollo real (`/api/projects` interceptado con datos de ejemplo): 1280 y 375 px, claro y oscuro, tres vistas; sin errores de consola ni avisos de hidratación. Corregido tras verla: el tema de MUI hace los campos de ancho completo (el selector de orden ocupaba una fila entera) y el botón principal partía su texto; en móvil la búsqueda va en su propia fila.
- [x] T033 Skill `ui-ux-pro-max` (instalada a petición de la persona): su `--design-system` devuelve una estructura de landing page y una paleta que no corresponden a un gestor interno ni a la marca (#274C69), así que no se aplicó; las búsquedas UX (sin resultados, confirmación al eliminar, separación táctil, animaciones cancelables) coinciden con lo ya implementado. La búsqueda de su pila `nextjs` devolvió 0 resultados.
- [ ] T034 Sin hacer: `next build` (escribiría en `.next` mientras corre el servidor de desarrollo de la persona), selección múltiple, clic derecho, miniaturas reales.

## Phase 8: Ajustes · «Más gestor de archivos» (app Next, 2026-11-28)
Petición: la Phase 7 «se perdía»; que se parezca a un gestor de archivos de Material 3 Expressive, solo dentro de `/projects` (sin pantallas nuevas).
- [x] T035 Investigación (ver D11). Fuentes: 9to5Google (Files, Drive ×3), paquetes M3E de la comunidad (`@m3e/list`, `m3e_segmented_list`) y la skill `ui-ux-pro-max`. **No se pudo leer la especificación oficial** (m3.material.io); Android Authority dio 403.
- [x] T036 «Ventana» única: riel expandido + zona de trabajo + barra de estado en un contenedor (esquina superior grande 28, inferior 12, `overflow-clip`).
- [x] T037 Riel (`ProjectRail`): «Nuevo proyecto» como botón flotante extendido de esquina redondeada, «Guardar proyecto actual» y «Abrir archivo» debajo, y destinos con indicador tonal y conteo: Todos / Recientes (30 días) / Abierto aquí. Lógica pura y 4 pruebas en `view.ts` (`filterScope`, `countByScope`, `parseScope`, `toggleId`).
- [x] T038 Lista segmentada M3E (`ProjectRow`): esquinas externas 24 e internas 4, 2 px entre ítems, altura 72, la forma se redondea al pasar el ratón/enfocar/seleccionar, escala 0.98 al pulsar. Cuadrícula con vistas previas de cuadrado redondeado y detalles con casilla por fila.
- [x] T039 Selección múltiple: casilla en cada elemento (visible al pasar el ratón o enfocar, siempre en táctil y en cuanto hay una marca), barra contextual «N seleccionados · Seleccionar todos · Eliminar», eliminación por lote con una sola confirmación, Esc y Ctrl/⌘+A, y barra de estado con las piezas a la vista o en la selección.
- [x] T040 Pruebas del gestor: 12 (7 nuevas en esta fase). **Error real hallado en la revisión visual y corregido:** en detalles, marcar una casilla propagaba el clic a la fila y abría el proyecto; ahora hay una prueba que lo impide.
- [x] T041 Revisión visual con Playwright (1280 y 375 px, claro y oscuro, tres vistas, con selección): corregidas la columna única de móvil que cortaba el contenido, el botón «Guardar proyecto actual» que partía su texto y los botones secundarios que se montaban en móvil.
- [ ] T042 Sin hacer: deshacer tras eliminar / papelera (ver Voyager, D12), clic derecho, arrastrar para ordenar, `next build`. (El port a `pulse/` se hizo en la Phase 9.)
- [x] T043 Portar el gestor de archivos (Phase 8) y la plantilla de importación con su detección de filas de ejemplo (spec 003, US8) al módulo `pulse/` → hecho, ver Phase 9.
- [x] T044 «Deshacer» al eliminar proyectos, en la app Next y en `pulse/` → hecho en la Phase 11 (D14). Sigue sin hacerse una papelera con borrado lógico (cambiaría el servidor).

## Phase 9: Port al módulo PULSE (2026-11-28)
Petición: «puedes portar en el módulo de pulse, parece que ya está todo listo».
- [x] T045 `pulse/src/components/qr-produccion/projects/*` al nivel de la app Next: ventana única (riel + trabajo + barra de estado), riel con botón flotante extendido y destinos Todos / Recientes / Míos / Del equipo con conteo, lista segmentada (72 px, esquinas 24/4, 2 px, morfología), cuadrícula, detalles con casilla y «seleccionar todos» (indeterminado), selección múltiple con barra contextual, Esc y Ctrl/⌘+A, barra de estado. `ProjectSelectionBar` nuevo; `project-library.ts` gana `recent`, `filterScope`, `countByScope`, `toggleId`.
- [x] T046 Diferencias deliberadas con la app Next (D13): PULSE tiene propietarios, así que no hay «Abierto aquí» sino Míos / Del equipo; no hay «Guardar proyecto actual» (PULSE autoguarda); el borrado por lote solo toca lo que la persona puede borrar (propietario o Admin), la confirmación dice cuántos no se borrarán y por qué (el RLS lo impone igual); Esc y Ctrl/⌘+A se ignoran si el evento viene de un diálogo o un menú. El tono «subtle» se define en la propia pantalla con `color-mix()` sobre tokens porque el `index.css` del arnés no lo trae.
- [x] T047 Pruebas: 31 del gestor (selección, lote con una confirmación, lote sin permiso en algunos, ninguno borrable, seleccionar todos, filtro Recientes y el error de la casilla en detalles, comprobado quitando el `stopPropagation` y viendo que la prueba falla). Revisión visual con Playwright (tabla en memoria): 1280 y 375 px en dark, light y sepia, tres vistas, con selección; sin errores de consola ni desbordes.
- [x] T048 La plantilla de importación y la detección de filas de ejemplo en `pulse/` (spec 003 T095).
- [x] T049 Verificación del módulo: lint 0 errores (15 advertencias), 106 archivos / 1159 pruebas, `build` (tsc -b + tsc -p tsconfig.qr.json + vite), `verify:edge` 7/7, `build:functions` 7/7.
- [ ] T050 Sin verificar: el módulo contra Supabase y roles reales (solo hay tabla en memoria), teclado y lector de pantalla de punta a punta, la ruta `template` contra un Supabase real.

## Phase 10: Auditoría heurística (2026-11-28)
Petición: ejecutar la skill `ux-heuristics`. Informe completo en [auditoria-heuristica.md](auditoria-heuristica.md).
- [x] T051 Auditoría de Proyectos e importación: **6/10 → 8/10**; 9 hallazgos (1 de severidad 3, 4 de 2, 4 de 1).
- [x] T052 Arreglos de bajo riesgo en la app Next y en `pulse/` (en pares, D13): barra de progreso mientras se trabaja, `title` en los botones de vista y en «Recientes» (y Míos / Del equipo en PULSE), destinos que se envuelven en móvil, motivo visible de «Guardar proyecto actual» desactivado (solo Next). Pruebas: +1 en cada gestor (13 y 32).
- [x] T053 Hallazgo 1 (severidad 3) = T044: deshacer el borrado → hecho en la Phase 11.
- [x] T054 Hallazgos 7, 8 y 9 (severidad 1): selección por rango, recorte de textos, descubrimiento de la selección múltiple → hechos en la Phase 12.

## Phase 11: «Deshacer», sin miniaturas y ventana más amplia (2026-11-28)
Petición: aplicar el «Deshacer»; la miniatura «se ve rara» (un bloque gris con un punto: proyecto sin nombre) y es redundante (todos son QR; solo distinguiría el logo de la propiedad o del centro de consumo, que el proyecto no guarda); y «la sección se ve comprimida: extiéndela y acomódala».
- [x] T055 «Deshacer» al eliminar (uno o varios) en la app Next y en `pulse/` (D14). `NotificationsProvider` gana `durationMs` en ambos; en la app Next, un aviso con acción ya no lo reemplaza uno pasajero y el botón de acción se cierra *antes* de ejecutar la acción (error latente: un aviso lanzado desde la acción se cerraba con el anterior). Pruebas de eliminación reescritas con relojes simulados: oculta al instante sin llamar al servidor, «Deshacer» restaura y nunca llama, a los 8 s llama, fallo del servidor restaura solo lo fallido, al desmontar se ejecuta ya, lote, y (Next) un segundo borrado vuelve definitivo el anterior.
- [x] T056 Sin miniaturas (D15) en ambas bases: se eliminan `ProjectTile`, las iniciales y los tonos (código muerto fuera). Cuadrícula = tarjeta de texto con el nombre como protagonista; lista y detalles = casilla a la vista + nombre.
- [x] T057 Ventana más amplia y con más aire (D16): ocupa todo el alto disponible (barra de estado anclada abajo), el ancho sube de 1280 a 1680 px solo en esta pantalla (`AppShell` por ruta en Next; prop `wide` en PULSE), riel de 19–20 rem, relleno interno de 24–32 px, ritmo claro entre grupos, tarjetas de 136 px con rejilla de 18 rem, filas de 72 px y tipografía un paso mayor. Descripción de la página acortada (hallazgo 8).
- [x] T058 Verificación: app Next (`tsc` limpio, 27+ pruebas de los gestores, capturas a 1440 / 1920 / 375 px, y el flujo borrar → «Deshacer» → sin llamadas, en el navegador real); PULSE (lint 0 errores, pruebas, build, capturas a 1440 / 1920 y el mismo flujo en el navegador).
- [ ] T059 Pendiente: el logo de la propiedad o del centro de consumo en cada proyecto, si algún día el proyecto guarda ese dato (hoy solo guarda nombre, piezas y fecha). (La selección por rango y el recorte de textos se hicieron en la Phase 12.)

## Phase 12: Pulido de la auditoría y medición de contraste (2026-11-28)
Petición: «pule esos detalles de las auditorías y ajústalos también en PULSE». Auditoría: 9/10 → 10/10 según la rúbrica.
- [x] T060 Hallazgo 7: selección por rango. `rangeIds(order, from, to)` pura (+ pruebas) en `view.ts` (Next) y `project-library.ts` (PULSE); Shift + clic añade el tramo entre la última casilla (ancla) y la pulsada según el orden visible; sin ancla, o si un filtro oculta el ancla, es un toggle normal. Funciona en cuadrícula, lista y detalles. El estado se calcula antes de `setSelected` (sin efectos dentro del updater).
- [x] T061 Hallazgo 9: las casillas están siempre a la vista en las tres vistas; se elimina la lógica de «solo al pasar el cursor / enfocar / táctil / con selección» y la prop `selecting`.
- [x] T062 Hallazgo 8: la pista de la barra de estado es contextual y corta (sin selección «Ctrl/⌘ + A marca todo · Shift + clic marca un rango»; con selección «Esc quita la selección · Shift + clic marca un rango»); descripción de la página de proyectos acortada (app Next).
- [x] T063 Contraste medido (WCAG AA) en el navegador sobre el fondo compuesto real: app Next 6.50–15.2 (claro y oscuro); PULSE 5.30–12.6 (oscuro, claro y sepia). Todo ≥ 4.5:1: no hizo falta cambiar colores.
- [x] T064 Pruebas: app Next (view.ts +2, gestor +5: rango hacia abajo, hacia arriba sumando lo ya marcado, sin ancla, en detalles, pista contextual); PULSE (`rangeIds` +3, gestor +6, incl. ancla oculta por un filtro). Verificado en el navegador real: Shift + clic de la 1.ª a la 3.ª atravesando dos grupos marca 3.
- [ ] T065 Pendiente: lector de pantalla y prueba de uso con personas; el módulo con datos y roles reales.

