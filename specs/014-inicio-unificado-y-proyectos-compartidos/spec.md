# Feature Specification: Inicio unificado, proyecto en curso por pestaña y biblioteca de proyectos compartida

**Feature Branch**: `014-inicio-unificado-y-proyectos-compartidos`

**Created**: 2026-11-28

**Status**: Implemented (sin commit; verificado con typecheck, lint, pruebas y build; API probada contra el servidor de desarrollo)

**Input**: Petición del usuario (2026-11-28): (1) «Inicio» cambiaba de pantalla según hubiera o no proyecto, lo que rompía el flujo; (2) el proyecto en curso debía recordarse pero ser individual por sesión; (3) los **proyectos guardados** deben ser un repositorio **visible para todos** —si una persona no está, otra puede abrir sus proyectos— con un gestor tipo administrador de archivos, mejorando el diseño que PULSE tenía antes; (4) toda esta documentación y la regla de documentar cada cambio con Spec Kit.

## Contexto

- Inicio (`DashboardPanel`) mostraba una pantalla centrada sin proyecto y otra completamente distinta (tarjeta + lista de herramientas) con proyecto.
- La app real no guardaba nada entre recargas (`StoreProvider` sin `kv` usaba `noStore`): cada visita empezaba vacía y el `.qrproj` era la única forma de conservar trabajo.
- No existía un lugar compartido para los proyectos. En PULSE (`pulse/`) la pantalla «Proyectos guardados» tenía tres botones por fila y un diseño anterior al de este proyecto.
- No hay usuarios ni autenticación en esta app (`ALLOW_UNAUTHENTICATED`), por lo que no existe el concepto de «propietario».

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Inicio con una sola forma, con o sin proyecto (Priority: P1)

Inicio siempre muestra el encabezado único «Generador de códigos QR» con las opciones en un bento uniforme de teselas con descripción (D18, D23). Sin proyecto muestra la rejilla de 6 teselas iniciando con **+ Nueva pieza**; con proyecto abierto muestra el nombre y los conteos como `<h2>`, los accesos directos «Ir directo al paso» y dos grupos de teselas: «Tu proyecto» (**Continuar**, **+ Nueva pieza**, **Descargar respaldo (.qrproj)**, **+ Nuevo proyecto**) y «Empezar otra cosa» (D24).

**Acceptance Scenarios**:

1. **Given** un proyecto con piezas, **When** se vuelve a Inicio, **Then** se ve la misma composición bento que sin proyecto, con el nombre del proyecto, sus conteos (con indicador semántico si hay errores), «Ir directo al paso» y los dos grupos de teselas.
2. **Given** la pantalla en móvil, **When** se renderiza, **Then** las teselas, los accesos a pasos y la barra superior (incluyendo el indicador del proyecto) se acomodan sin desborde horizontal.
3. **Given** el proyecto activo, **When** se abre «+ Nuevo proyecto», **Then** pide confirmación con respaldo `.qrproj` (comportamiento existente).

---

### User Story 2 - El proyecto en curso se recuerda, pero es de cada pestaña (Priority: P1)

El proyecto que se edita se autoguarda en IndexedDB con una clave propia de la **pestaña** (id en `sessionStorage`). Sobrevive a recargar, no se comparte entre pestañas ni personas, y no hace falta el candado de «un solo escritor» entre pestañas.

**Acceptance Scenarios**:

1. **Given** un proyecto con piezas, **When** se recarga la pestaña, **Then** se restaura.
2. **Given** dos pestañas, **When** cada una edita, **Then** ninguna ve ni pisa lo de la otra y ninguna queda en solo lectura.
3. **Given** el navegador sin IndexedDB o `sessionStorage`, **When** se carga, **Then** se trabaja solo en memoria (como antes).
4. **Given** sesiones de pestañas cerradas hace más de 7 días, **When** se abre la app, **Then** se borran sus datos, y también los de versiones anteriores sin prefijo de sesión.

---

### User Story 3 - Proyectos guardados: biblioteca compartida con gestor (Priority: P1)

`/projects` lista los proyectos guardados de todo el equipo. Las acciones que agregan (**Guardar proyecto actual**, **Abrir archivo .qrproj**, **Nuevo proyecto**) van arriba junto a la búsqueda. Cada fila tiene **Abrir** (o **Continuar** si es el abierto) y un menú «⋮» con Renombrar, Descargar .qrproj y Eliminar.

**Acceptance Scenarios**:

1. **Given** proyectos guardados por otra persona, **When** se abre `/projects`, **Then** se ven, se pueden abrir, renombrar y eliminar.
2. **Given** un proyecto con piezas, **When** se pulsa «Guardar proyecto actual», **Then** se publica en la biblioteca y se recuerda la revisión (sessionStorage) para el siguiente guardado.
3. **Given** que otra persona guardó el mismo proyecto después de abrirlo, **When** se guarda, **Then** se avisa del conflicto y solo se reemplaza si la persona lo confirma.
4. **Given** «Eliminar», **When** se pulsa, **Then** pide confirmación que dice que es para todo el equipo; la copia abierta en la pestaña no se borra.
5. **Given** búsqueda sin coincidencias, **Then** se explica y se ofrece limpiar; **Given** error de red, **Then** hay «Reintentar»; **Given** carga, **Then** hay esqueletos.
6. **Given** un proyecto vacío, **Then** «Guardar proyecto actual» está desactivado.

---

### User Story 4 - Gestor equivalente en el módulo PULSE (`pulse/`) (Priority: P2)

El módulo `pulse/` incluye `/qr-produccion/proyectos` sobre `qr_proyectos` (Supabase): lista, abre, renombra, elimina, con las funciones SQL `qr_proyectos_resumen()` y `qr_proyecto_renombrar()` (SECURITY INVOKER, RLS manda) y enlace «Proyectos» en la cabecera.

**Acceptance Scenarios**:

1. **Given** proyectos del equipo, **When** se abre, **Then** se distinguen los propios de los «Del equipo» y solo su propietario o un Admin pueden eliminarlos.

## Requirements

- **FR-001**: Inicio MUST usar una sola composición con y sin proyecto.
- **FR-002**: El proyecto en curso MUST persistir por pestaña y MUST NOT compartirse entre pestañas.
- **FR-003**: `/api/projects` MUST listar, leer, guardar (con control de revisión), renombrar y borrar proyectos del equipo; sus claves MUST ser internas (nunca servidas por `/api/storage`).
- **FR-004**: Guardar sobre un proyecto existente sin la revisión correcta MUST responder 409 `CONFLICT`; solo `?overwrite=1` lo pisa.
- **FR-005**: El gestor MUST protegerse contra doble clic y MUST avisar cada error (nada silencioso).
- **FR-006**: Todo cambio posterior MUST documentarse en Spec Kit (constitución 1.3.0, `AGENTS.md`).

## Success Criteria

- **SC-001**: Inicio no cambia de composición al volver con proyecto.
- **SC-002**: Una persona abre y edita un proyecto guardado por otra sin que esa persona esté presente.
- **SC-003**: Dos guardados simultáneos de proyectos distintos no pierden ninguno del índice (prueba).
