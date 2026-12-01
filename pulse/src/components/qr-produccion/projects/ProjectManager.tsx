import { useQueryClient } from "@tanstack/react-query";
import { FileUp, FolderPlus, FolderSearch, FolderOpen, SearchX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useAuth } from "@/context/AuthContext";
import { useBuilderActions } from "@/components/qr-produccion/records/useBuilderActions";
import { PersistenceBanners } from "@/components/qr-produccion/records/PersistenceBanners";
import { useConfirm } from "@/components/qr-produccion/layout/ConfirmDialog";
import { useNotify } from "@/components/qr-produccion/layout/NotificationsProvider";
import { Alert, Button, LinearProgress, Skeleton } from "@/components/qr-produccion/ui";
import { createEmptyProject } from "@/services/qr-produccion/state/project";
import type { ProjectSummary } from "@/services/qr-produccion/state/remote-persistence";
import { useProject, useRuntime, useSession } from "@/services/qr-produccion/state/StoreProvider";

import { applyView, countByScope, groupByRecency, parseScope, parseSort, parseView, piecesLabel, projectName, rangeIds, toggleId, type ProjectGroup, type Scope, type SortKey, type ViewMode } from "./project-library";
import { ProjectCard } from "./ProjectCard";
import styles from "./ProjectManager.module.css";
import { ProjectRow } from "./ProjectRow";
import { ProjectSelectionBar } from "./ProjectSelectionBar";
import { ProjectSidebar } from "./ProjectSidebar";
import { ProjectTable } from "./ProjectTable";
import { ProjectToolbar } from "./ProjectToolbar";
import { RenameDialog } from "./RenameDialog";
import { LIBRARY_KEY, useProjectLibrary } from "./useProjectLibrary";

const ERROR_TEXT = (error: unknown) => (error instanceof Error ? error.message : "Error desconocido");

const VIEW_KEY = "qr-proyectos-vista";
/** La vista elegida se recuerda en este navegador; sin almacenamiento (ventana privada) simplemente no se recuerda. */
const storedView = (): ViewMode => {
  try {
    return parseView(localStorage.getItem(VIEW_KEY));
  } catch {
    return "grid";
  }
};

/** Ventana para deshacer un borrado; el aviso y el temporizador comparten este valor. */
const UNDO_MS = 8000;

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

/**
 * Gestor de proyectos con forma de gestor de archivos: ubicaciones (todos, míos, del equipo) a la izquierda y, a la
 * derecha, búsqueda, orden y tres vistas (cuadrícula, lista, detalles). Abre, renombra y elimina los proyectos de la
 * base (propios y del equipo), crea uno nuevo o abre un archivo .qrproj (también arrastrándolo a la página).
 * Búsqueda, filtro, orden y vista viven en la URL: se pueden compartir y sobreviven a recargar.
 */
export function ProjectManager() {
  const runtime = useRuntime();
  const actions = useBuilderActions();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const notify = useNotify();
  const { isAdmin } = useAuth();
  const library = useProjectLibrary();
  const readOnly = useSession((s) => s.writer === "read-only");
  const currentId = useProject((p) => p.projectId);
  const currentName = useProject((p) => p.name);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const scope = parseScope(params.get("filtro"));
  const sort = parseSort(params.get("orden"));
  const [fallbackView] = useState(storedView);
  const view = params.has("vista") ? parseView(params.get("vista")) : fallbackView;
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [renaming, setRenaming] = useState<ProjectSummary | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [now] = useState(() => Date.now());
  /** Proyectos eliminados (en espera o ya borrados pero aún en la caché de la lista): se aplican ANTES de contar, filtrar y agrupar. */
  /** Última casilla marcada: punto de partida de Shift + clic. */
  const anchor = useRef<string | null>(null);
  const clearSelection = () => {
    anchor.current = null;
    setSelected(new Set());
  };
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const pending = useRef(new Map<string, { batch: ProjectSummary[]; timer: ReturnType<typeof setTimeout> }>());
  const currentIdRef = useRef(currentId);
  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  /** Cambia un parámetro de la URL sin apilar historial; el valor por defecto se quita para dejar la dirección limpia. */
  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === fallback || value === "") next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  const changeView = (next: ViewMode) => {
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* sin almacenamiento: la vista vive solo en la URL */
    }
    setParam("vista", next, "");
  };

  const projects = useMemo(() => (library.data ?? []).filter((p) => !hidden.has(p.id)), [library.data, hidden]);
  const shown = useMemo(() => applyView(projects, { query, scope, sort, now }), [projects, query, scope, sort, now]);
  /** Las marcas de proyectos que ya no se ven (filtro, búsqueda o eliminados) no cuentan. */
  const selectedShown = useMemo(() => shown.filter((p) => selected.has(p.id)), [shown, selected]);
  const selectedIds = useMemo(() => new Set(selectedShown.map((p) => p.id)), [selectedShown]);
  const groups: ProjectGroup[] = useMemo(() => (sort === "recent" ? groupByRecency(shown, now) : shown.length ? [{ key: "all", label: "Proyectos", items: shown }] : []), [shown, sort, now]);
  const counts = useMemo(() => (library.isSuccess ? countByScope(projects, now) : null), [library.isSuccess, projects, now]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: LIBRARY_KEY });

  /** Evita dobles clics: una sola acción de escritura a la vez. */
  const guarded = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      notify({ message: `No se pudo completar la acción: ${ERROR_TEXT(error)}`, severity: "error", group: "persistence" });
    } finally {
      setBusy(false);
    }
  };

  const open = (project: ProjectSummary) =>
    guarded(async () => {
      if (project.tipo === "rapido") {
        navigate(`/qr-produccion/generador?proyecto=${encodeURIComponent(project.id)}`); // un QR rápido se abre en el generador, no en el editor de placas
        return;
      }
      let result = await runtime.openRemote(project.id);
      if (result === "unsaved") {
        const ok = await confirm({
          title: "El proyecto actual no se pudo guardar",
          message: "Hay cambios que no llegaron a la base de datos. Si abres otro proyecto se perderán. Descarga una copia (.qrproj) antes si los necesitas.",
          confirmLabel: "Abrir y descartar cambios",
          destructive: true,
        });
        if (!ok) return;
        result = await runtime.openRemote(project.id, { force: true });
      }
      if (result === "opened") navigate("/qr-produccion");
      else if (result === "missing") {
        notify({ message: "Ese proyecto ya no existe. Se actualizó la lista.", severity: "warning", group: "persistence" });
        await refresh();
      } else notify({ message: result === "invalid" ? "Ese proyecto no se pudo leer (formato no reconocido)." : "No hay conexión con la base de datos.", severity: "error", group: "persistence" });
    });

  const rename = (project: ProjectSummary, name: string) =>
    guarded(async () => {
      if (project.id === currentId) await runtime.flush(); // lo pendiente se guarda antes: renombrar sube la revisión
      const ok = await runtime.projectTable?.rename(project.id, name);
      if (!ok) {
        notify({ message: "No se pudo renombrar: el proyecto ya no existe o no tienes permiso.", severity: "error", group: "persistence" });
      } else {
        // Si es el abierto, se actualiza también en memoria; si no, el siguiente guardado pisaría el nombre nuevo.
        if (project.id === currentId) await runtime.openRemote(project.id);
        notify({ message: `Proyecto renombrado a «${name}»`, severity: "success", group: "persistence" });
      }
      setRenaming(null);
      await refresh();
    });

  /**
   * Eliminar = ocultar ya y borrar de verdad pasados UNDO_MS, con «Deshacer» entre tanto (mejor que un diálogo de confirmar).
   * Si la pestaña se cierra dentro de esa ventana el proyecto simplemente sobrevive: el fallo es seguro, nunca se borra de más.
   */
  const commitDelete = async (batch: ProjectSummary[]) => {
    const results = await Promise.allSettled(
      batch.map(async (p) => {
        if (p.id === currentIdRef.current) await runtime.flush();
        if (!(await runtime.projectTable?.remove(p.id))) throw new Error("ya no existe o solo su propietario puede hacerlo");
      }),
    );
    const failed = batch.filter((_, i) => results[i]?.status === "rejected");
    const removed = batch.filter((_, i) => results[i]?.status === "fulfilled");
    // El editor se reinicia al confirmar el borrado, no antes: deshacer deja el editor intacto.
    if (removed.some((p) => p.id === currentIdRef.current)) runtime.project.setState({ project: createEmptyProject(new Date().toISOString()) });
    const failedIds = new Set(failed.map((p) => p.id));
    // Los que fallaron reaparecen de inmediato; los borrados dejan de ocultarse solo cuando la lista ya se actualizó (sin parpadeo).
    if (failed.length > 0) setHidden((prev) => new Set([...prev].filter((id) => !failedIds.has(id))));
    try {
      await refresh();
    } finally {
      const removedIds = new Set(removed.map((p) => p.id));
      setHidden((prev) => new Set([...prev].filter((id) => !removedIds.has(id))));
    }
    if (failed.length > 0) {
      const first = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
      notify({
        message: `${failed.length === 1 ? "1 proyecto no se pudo eliminar" : `${failed.length} proyectos no se pudieron eliminar`}: ${ERROR_TEXT(first?.reason)}.`,
        severity: "error",
        group: "persistence",
      });
    }
  };

  const commitSafely = (batch: ProjectSummary[]) => void commitDelete(batch).catch((error: unknown) => notify({ message: `No se pudo eliminar: ${ERROR_TEXT(error)}`, severity: "error", group: "persistence" }));

  // Al salir de la pantalla no se pierde ni se filtra nada: cada lote pendiente se confirma de inmediato (sin esperar ni bloquear).
  const commitRef = useRef(commitSafely);
  useEffect(() => {
    commitRef.current = commitSafely;
  });
  useEffect(() => {
    const queue = pending.current;
    return () => {
      for (const { batch, timer } of queue.values()) {
        clearTimeout(timer);
        commitRef.current(batch);
      }
      queue.clear();
    };
  }, []);

  const scheduleDelete = (candidates: ProjectSummary[]) => {
    const batch = candidates.filter(canDelete);
    const skipped = candidates.length - batch.length;
    if (batch.length === 0) {
      notify({ message: "No se eliminó nada: solo su propietario o un administrador puede borrar un proyecto.", severity: "warning", group: "persistence" });
      return;
    }
    const ids = batch.map((p) => p.id);
    const key = ids.join(",");
    const timer = setTimeout(() => {
      pending.current.delete(key);
      commitSafely(batch);
    }, UNDO_MS);
    pending.current.set(key, { batch, timer });
    setHidden((prev) => new Set([...prev, ...ids]));
    clearSelection();
    const base = batch.length === 1 ? `“${projectName(batch[0]!)}” eliminado` : `${batch.length} ${skipped > 0 ? "eliminados" : "proyectos eliminados"}`;
    notify({
      message: skipped > 0 ? `${base} · ${skipped} ${skipped === 1 ? "no se eliminó porque no es tuyo" : "no se eliminaron porque no son tuyos"}` : base,
      severity: "success",
      durationMs: UNDO_MS,
      action: {
        label: "Deshacer",
        onClick: () => {
          const entry = pending.current.get(key);
          if (!entry) return; // ya se confirmó el borrado
          clearTimeout(entry.timer);
          pending.current.delete(key);
          setHidden((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
          notify({ message: "Se restauró", severity: "info", group: "persistence" });
        },
      },
    });
  };
  const remove = (project: ProjectSummary) => scheduleDelete([project]);
  const removeSelected = () => scheduleDelete(selectedShown);

  const createNew = () =>
    guarded(async () => {
      if (await actions.newProject()) navigate("/qr-produccion");
    });

  const openFile = (file: File | undefined) =>
    guarded(async () => {
      if (file && (await actions.openProjectFromFile(file))) navigate("/qr-produccion");
    });

  const locked = readOnly || busy;
  const canDelete = (project: ProjectSummary) => project.esMio || isAdmin;
  const filtering = query.trim() !== "" || scope !== "all";
  const withCurrent = (project: ProjectSummary) => (project.id === currentId && currentName ? { ...project, nombre: currentName } : project);
  const selecting = selectedShown.length > 0;
  /** Marca/desmarca; con Shift y un ancla visible AÑADE todo el rango según el orden en pantalla (si no hay rango, alterna). */
  const select = (id: string, range?: boolean) => {
    const from = anchor.current;
    const ids = range && from ? rangeIds(shown.map((p) => p.id), from, id) : [];
    anchor.current = id;
    setSelected((prev) => (ids.length > 0 ? new Set([...prev, ...ids]) : toggleId(prev, id)));
  };
  const selectAll = () => setSelected(new Set(shown.map((p) => p.id)));
  const totalPieces = (selecting ? selectedShown : shown).reduce((sum, p) => sum + (p.tipo === "rapido" ? 0 : p.piezas), 0);
  const itemProps = (project: ProjectSummary) => ({
    project: withCurrent(project),
    current: project.id === currentId,
    now,
    disabled: locked,
    canDelete: canDelete(project),
    selected: selectedIds.has(project.id),
    onSelect: (range?: boolean) => select(project.id, range),
    onOpen: () => void open(project),
    onRename: () => setRenaming(project),
    onDelete: () => remove(project),
  });

  // Esc quita la selección; Ctrl/⌘+A marca todo lo visible (salvo al escribir en un campo de texto o con un diálogo o menú abierto).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("dialog, [role='menu']")) return;
    if (event.key === "Escape" && selecting) clearSelection();
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a" && !target.closest("input:not([type=checkbox]), textarea, select, [contenteditable]")) {
      event.preventDefault();
      selectAll();
    }
  };

  // Arrastrar un archivo a la página: siempre se evita que el navegador lo abra (perdería el proyecto actual); solo se acepta si se puede escribir.
  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepth.current += 1;
      if (!locked) setDragging(true);
    },
    onDragLeave: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    onDragOver: (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      if (!locked) void openFile(event.dataTransfer.files[0]);
    },
  };

  return (
    <div className={styles.root} onKeyDown={onKeyDown} {...dropHandlers}>
      <PersistenceBanners actions={actions} />

      {/* La «ventana» del gestor: riel, zona de trabajo y barra de estado en un solo contenedor, redondeado arriba y contenido abajo. */}
      <div className={styles.window}>
        <div className={styles.sidebar}>
          <ProjectSidebar scope={scope} counts={counts} disabled={locked} onScope={(next: Scope) => setParam("filtro", next, "all")} onNew={() => void createNew()} onOpenFile={() => fileInput.current?.click()} />
        </div>

        <div className={styles.main}>
          {/* Mientras se abre, renombra o elimina algo se ve que el sistema trabaja (y por qué los botones están desactivados). */}
          {busy ? <LinearProgress aria-label="Procesando…" className={styles.busy} /> : null}
          <div className={styles.content}>
            <ProjectToolbar query={query} sort={sort} view={view} onQuery={(next) => setParam("q", next, "")} onSort={(next: SortKey) => setParam("orden", next, "recent")} onView={changeView} />

            {selecting ? (
              <ProjectSelectionBar count={selectedShown.length} total={shown.length} disabled={locked} onClear={() => clearSelection()} onSelectAll={selectAll} onDelete={removeSelected} />
            ) : (
              <p className={styles.count} aria-live="polite">
                {library.isSuccess ? `${shown.length.toLocaleString("es-MX")} ${shown.length === 1 ? "proyecto" : "proyectos"}${filtering ? ` de ${projects.length.toLocaleString("es-MX")}` : ""}` : " "}
              </p>
            )}

            {library.isPending ? (
              <div className={view === "grid" ? styles.grid : styles.list} aria-busy="true" aria-label="Cargando proyectos">
                {[0, 1, 2].map((i) =>
                  view === "grid" ? (
                    <div key={i} className={styles.skeletonCard}>
                      <Skeleton width="70%" />
                      <Skeleton width="45%" />
                    </div>
                  ) : (
                    <div key={i} className={styles.skeletonRow}>
                      <div className={styles.skeletonText}>
                        <Skeleton width="40%" />
                        <Skeleton width="60%" />
                      </div>
                    </div>
                  ),
                )}
              </div>
            ) : library.isError ? (
              <Alert severity="error" title="No se pudieron cargar los proyectos" action={<Button onClick={() => void library.refetch()}>Reintentar</Button>}>
                {ERROR_TEXT(library.error)}
              </Alert>
            ) : projects.length === 0 ? (
              <div className={styles.empty} role="status">
                <span className={styles.emptyIcon} aria-hidden>
                  <FolderSearch size={32} />
                </span>
                <h2 className={styles.emptyTitle}>Aún no hay proyectos guardados</h2>
                <p className={styles.emptyText}>Crea uno nuevo o abre un archivo .qrproj. Cada proyecto se guarda solo mientras trabajas.</p>
                <div className={styles.emptyActions}>
                  <Button variant="contained" startIcon={<FolderPlus size={18} />} onClick={() => void createNew()} disabled={locked}>
                    Crear el primero
                  </Button>
                  <Button variant="outlined" color="inherit" startIcon={<FileUp size={18} />} onClick={() => fileInput.current?.click()} disabled={locked}>
                    Abrir un archivo
                  </Button>
                </div>
              </div>
            ) : shown.length === 0 ? (
              <div className={styles.empty} role="status">
                <span className={styles.emptyIcon} aria-hidden>
                  <SearchX size={32} />
                </span>
                <h2 className={styles.emptyTitle}>{query.trim() ? `Sin resultados para «${query.trim()}»` : scope === "recent" ? "Nada se ha tocado en 30 días" : "Nada por aquí todavía"}</h2>
                <p className={styles.emptyText}>{query.trim() ? "Prueba con otro nombre o cambia la ubicación." : "Cambia de ubicación para ver los demás proyectos."}</p>
                <Button
                  startIcon={<FolderOpen size={18} />}
                  onClick={() =>
                    setParams(
                      (prev) => {
                        const next = new URLSearchParams(prev);
                        next.delete("q");
                        next.delete("filtro");
                        return next;
                      },
                      { replace: true },
                    )
                  }
                >
                  Limpiar búsqueda y filtros
                </Button>
              </div>
            ) : view === "table" ? (
              <div className={styles.settle} key={view}>
                <ProjectTable
                  groups={groups}
                  sort={sort}
                  onSort={(next) => setParam("orden", next, "recent")}
                  currentId={currentId}
                  currentName={currentName}
                  selected={selectedIds}
                  total={shown.length}
                  onToggle={(project, range) => select(project.id, range)}
                  onToggleAll={() => (selectedShown.length === shown.length ? clearSelection() : selectAll())}
                  now={now}
                  disabled={locked}
                  canDelete={canDelete}
                  onOpen={(project) => void open(project)}
                  onRename={setRenaming}
                  onDelete={remove}
                />
              </div>
            ) : (
              <div className={styles.settle} key={view}>
                {groups.map((group) => (
                  <section key={group.key} className={styles.group} aria-label={group.key === "all" ? "Proyectos" : undefined} aria-labelledby={group.key === "all" ? undefined : `grupo-${group.key}`}>
                    {group.key !== "all" ? (
                      <h2 id={`grupo-${group.key}`} className={styles.groupTitle}>
                        {group.label}
                      </h2>
                    ) : null}
                    <ul className={view === "grid" ? styles.grid : styles.list}>
                      {group.items.map((project) => (view === "grid" ? <ProjectCard key={project.id} {...itemProps(project)} /> : <ProjectRow key={project.id} {...itemProps(project)} />))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Barra de estado, como la de un gestor de archivos: qué hay a la vista y qué está marcado. */}
          <div className={styles.status}>
            <span>{library.isSuccess ? `${piecesLabel(totalPieces)}${selecting ? " en la selección" : " a la vista"}` : " "}</span>
            <span className={styles.hint}>{selecting ? "Esc quita la selección" : "Ctrl/⌘ + A marca todo"} · Shift + clic marca un rango</span>
          </div>
        </div>

        {dragging ? (
          <div className={styles.drop} aria-hidden>
            Suelta el archivo .qrproj para abrirlo
          </div>
        ) : null}
      </div>

      <RenameDialog name={renaming ? renaming.nombre : null} busy={busy} onClose={() => setRenaming(null)} onSave={(name) => renaming && void rename(renaming, name)} />

      <input
        ref={fileInput}
        type="file"
        hidden
        accept=".qrproj.json,.qrproj,.json,application/json"
        data-testid="open-project-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void openFile(file);
        }}
      />
    </div>
  );
}
