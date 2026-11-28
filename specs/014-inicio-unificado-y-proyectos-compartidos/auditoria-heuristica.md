# Auditoría heurística · Proyectos e importación (2026-11-28)

Método: skill `ux-heuristics` (wondelai; Krug + 10 heurísticas de Nielsen, severidad 0–4, puntuación sobre 10). Alcance: gestor de proyectos (app Next y módulo PULSE) y el flujo «Importar → plantilla». Evidencia: código, pruebas y capturas con Playwright (1280 y 375 px, tres temas). **No se hizo prueba con personas ni auditoría de lector de pantalla.**

**Puntuación: 10/10 según la rúbrica de la skill** (6/10 al inicio → 8/10 con los arreglos pequeños → 9/10 con el «Deshacer» → 10/10 al pulir los de severidad 1): ninguna fila del diagnóstico rápido falla y no queda ningún hallazgo abierto. Salvedad honesta: la rúbrica mide lo que se puede evaluar sin personas; no hubo prueba de uso real ni con lector de pantalla.

| # | Heurística | Hallazgo | Sev. | Estado |
|---|---|---|---|---|
| 1 | 3 · Control y libertad | Eliminar (uno o varios, **para todo el equipo**) solo pedía confirmar; no había forma de deshacer. Las confirmaciones se aceptan por costumbre. | 3 | **Arreglado** (2026-11-28): sin confirmación; el proyecto desaparece al instante y el borrado real espera 8 s con «Deshacer» |
| 2 | 1 · Estado del sistema | Al abrir, renombrar o eliminar, los botones se desactivan sin ningún indicador de que algo está pasando. | 2 | Arreglado: barra de progreso fina arriba de la zona de trabajo |
| 3 | 6 · Reconocimiento | Los tres botones de vista son solo iconos (adivinar). | 2 | Arreglado: `title` («Cuadrícula», «Lista», «Detalles (tabla)») además del `aria-label` |
| 4 | 6 · Reconocimiento | En móvil las ubicaciones iban en una tira deslizable: «Míos» y «Del equipo» quedaban fuera de vista. | 2 | Arreglado: los destinos se envuelven en renglones |
| 5 | 1 · Estado / 5 · Prevención | «Guardar proyecto actual» desactivado sin decir por qué (app Next). | 2 | Arreglado: texto «Agrega al menos una pieza para poder guardarlo» enlazado con `aria-describedby` |
| 6 | 10 · Ayuda | «Recientes» no dice cuánto es reciente. | 1 | Arreglado: `title` «Actualizados en los últimos 30 días» (y el de Míos / Del equipo en PULSE) |
| 7 | 7 · Flexibilidad | No hay selección por rango (Shift + clic). | 1 | **Arreglado** (2026-11-28): Shift + clic marca el tramo entre la última casilla y la pulsada, en el orden visible, en las tres vistas |
| 8 | 8 · Minimalismo | Textos de más: la descripción de la página, el contador repetido (cabecera y riel) y la pista de teclas en la barra de estado. | 1 | **Arreglado**: descripción acortada; la pista de teclas es corta y cambia con la selección («Ctrl/⌘ + A marca todo · Shift + clic marca un rango» / «Esc quita la selección · …»). El contador sigue: avisa a los lectores de pantalla y cuenta lo filtrado, distinto del total del riel |
| 9 | 6 · Reconocimiento | Las casillas solo aparecen al pasar el cursor o enfocar (siempre en táctil): quien no lo sabe no descubre la selección múltiple. | 1 | **Arreglado**: las casillas están siempre a la vista en cuadrícula, lista y detalles (se retiró la lógica de «solo al pasar el cursor») |

**Lo que ya cumple:** prueba del maletero (título de página, «Proyectos» resaltado en la navegación, búsqueda visible, secciones claras), estados de carga/vacío/error con salida, confirmaciones con el nombre del elemento, errores con qué pasó y cómo arreglarlo (filas de ejemplo, plantilla que no se descarga), atajos de teclado (Esc, Ctrl/⌘+A), acciones por lote, vista y orden recordados, sin información solo al pasar el cursor, objetivos táctiles de 40 px o más.

**Cómo se resolvió el hallazgo 1:** regla de conflicto de la skill — *eficiencia frente a prevención: preferir deshacer a confirmar*. Al eliminar, el proyecto se oculta de la lista al instante y la llamada real al servidor se aplaza 8 s; el aviso trae «Deshacer» (si se pulsa, el servidor nunca se llama) y el borrado pendiente se ejecuta de inmediato al salir de la pantalla. Si se cierra la pestaña dentro de esos 8 s el proyecto simplemente sigue ahí (fallo seguro). En la app Next solo cabe un aviso a la vez, así que, como en Gmail, «Deshacer» aplica a lo último y el borrado anterior pasa a ser definitivo; en PULSE los avisos se apilan y cada borrado conserva el suyo. Si el servidor rechaza el borrado, el proyecto vuelve a la lista con un aviso. No se hizo papelera con borrado lógico (cambiaría el servidor).

**Contraste (WCAG AA, texto normal ≥ 4.5:1), medido en el navegador sobre el fondo real compuesto:** app Next, claro 6.69 y oscuro 6.50 como mínimo; módulo PULSE, oscuro 6.42, claro 5.64 y sepia 5.30 como mínimo (texto atenuado, conteos, barra de estado, pista de teclas, buscador y títulos de grupo). Todo cumple.

**Sin verificar:** lector de pantalla y prueba con personas; los cambios del módulo con datos y roles reales (solo hay una tabla en memoria).
