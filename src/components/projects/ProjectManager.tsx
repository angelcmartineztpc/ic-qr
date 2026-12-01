"use client";

import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Skeleton from "@mui/material/Skeleton";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";

import { ApiError } from "@/lib/app/api-client";
import { saveBlob } from "@/lib/export/save-blob";
import { applyView, deleteProject, fetchProject, forgetRevision, knownRevision, listProjects, rememberRevision, renameProject, saveProject, type LibraryProject, type SortKey } from "@/lib/projects/client";
import { markSaved, setProjectName } from "@/lib/state/project";
import { projectFileName, serializeProjectFile } from "@/lib/state/project-file";
import { useProject, useRuntime, useSession } from "@/lib/state/StoreProvider";
import { updateProject } from "@/lib/state/stores";
import { countByScope, filterScope, groupByRecency, projectLabel, rangeIds, toggleId, type ProjectGroup, type Scope } from "@/lib/projects/view";

import { useBuilderActions } from "@/components/records/useBuilderActions";
import { PersistenceBanners } from "@/components/records/PersistenceBanners";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useNotify } from "@/components/ui/NotificationsProvider";

import { ProjectRow } from "./ProjectRow";
import { ProjectCard } from "./ProjectCard";
import { ProjectRail } from "./ProjectRail";
import { ProjectSelectionBar } from "./ProjectSelectionBar";
import { ProjectTable } from "./ProjectTable";
import { ProjectToolbar } from "./ProjectToolbar";
import { RenameDialog } from "./RenameDialog";
import { useStoredView } from "./useStoredView";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Error desconocido");

/** Tiempo para deshacer un borrado. Es también lo que dura el aviso con «Deshacer». */
const UNDO_MS = 8000;

interface PendingDelete {
  ids: string[];
  timer: ReturnType<typeof setTimeout>;
  run(): Promise<void>;
}

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

/**
 * Proyectos guardados de TODO el equipo: cualquiera puede abrir, renombrar o eliminar uno aunque quien lo guardó no esté.
 * Lo que cada persona edita sigue siendo una copia de trabajo propia de su pestaña; «Guardar proyecto actual» la publica aquí.
 * Se presenta como un gestor de archivos: acciones a la izquierda y, a la derecha, búsqueda, orden y tres vistas
 * (cuadrícula, lista, detalles) agrupadas por antigüedad. Arrastrar un .qrproj a la página lo abre.
 */
export function ProjectManager() {
  const runtime = useRuntime();
  const actions = useBuilderActions();
  const router = useRouter();
  const confirm = useConfirm();
  const notify = useNotify();
  const readOnly = useSession((s) => s.writer === "read-only");
  const currentId = useProject((p) => p.projectId);
  const currentPieces = useProject((p) => p.order.length);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [view, setView] = useStoredView();
  const [dragging, setDragging] = useState(false);
  const [scope, setScope] = useState<Scope>("all");
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());

  const [loaded, setProjects] = useState<LibraryProject[] | null>(null);
  /** Proyectos eliminados que aún pueden deshacerse: se ocultan al instante, pero el servidor no se toca hasta que pasa la ventana. */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const pending = useRef(new Map<number, PendingDelete>());
  /** Última casilla marcada: el ancla de Shift + clic. */
  const anchor = useRef<string | null>(null);
  const batchId = useRef(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<LibraryProject | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setProjects(await listProjects());
      setLoadError(null);
      setNow(Date.now());
    } catch (error) {
      setLoadError(messageOf(error));
    }
  }, []);
  useEffect(() => {
    let cancelled = false;
    listProjects().then(
      (list) => !cancelled && (setProjects(list), setNow(Date.now())),
      (error: unknown) => !cancelled && setLoadError(messageOf(error)),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const projects = useMemo(() => (loaded ? loaded.filter((p) => !hidden.has(p.id)) : null), [loaded, hidden]);
  const currentOpen = currentPieces > 0 ? currentId : null;
  const shown = useMemo(() => applyView(filterScope(projects ?? [], scope, now, currentOpen), query, sort), [projects, scope, now, currentOpen, query, sort]);
  const counts = useMemo(() => (projects ? countByScope(projects, now, currentOpen) : null), [projects, now, currentOpen]);
  /** Las marcas de proyectos que ya no se ven (filtro, búsqueda o eliminados) no cuentan. */
  const selectedShown = useMemo(() => shown.filter((p) => selected.has(p.id)), [shown, selected]);
  const groups: ProjectGroup<LibraryProject>[] = useMemo(() => (sort === "recent" ? groupByRecency(shown, now) : shown.length ? [{ key: "all", label: "Proyectos", items: shown }] : []), [shown, sort, now]);

  /** Una sola acción de escritura a la vez (evita dobles clics); los errores se avisan, nunca se tragan. */
  const guarded = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      notify({ message: messageOf(error), severity: "error", group: "persistence" });
    } finally {
      setBusy(false);
    }
  };

  const saveCurrent = () =>
    guarded(async () => {
      const project = runtime.project.getState().project;
      const file = serializeProjectFile(project, new Date().toISOString());
      let summary: LibraryProject;
      try {
        summary = await saveProject(project.projectId, file, { rev: knownRevision(project.projectId) });
      } catch (error) {
        if (!(error instanceof ApiError && error.code === "CONFLICT")) throw error;
        const overwrite = await confirm({
          title: "Otra persona guardó este proyecto",
          message: "Después de que lo abriste, alguien guardó cambios en este mismo proyecto. Si sigues, su versión se reemplaza por la tuya.",
          confirmLabel: "Reemplazar con la mía",
          cancelLabel: "Cancelar",
          destructive: true,
        });
        if (!overwrite) return;
        summary = await saveProject(project.projectId, file, { overwrite: true });
      }
      rememberRevision(summary.id, summary.revision);
      updateProject(runtime.project, (p) => markSaved(p, new Date().toISOString()));
      notify({ message: `«${summary.name || "Proyecto sin nombre"}» guardado en Proyectos`, severity: "success", group: "persistence" });
      await load();
    });

  const open = (project: LibraryProject) =>
    guarded(async () => {
      // Un QR rápido no se abre en el editor de placas: lo carga el generador (que vuelve a pedirlo por su id).
      if (project.kind === "quick") {
        router.push(`/generator?proyecto=${encodeURIComponent(project.id)}`);
        return;
      }
      const { text, revision } = await fetchProject(project.id);
      if (!(await actions.openProjectFile(text))) return;
      rememberRevision(project.id, revision);
      router.push("/editor");
    });

  const rename = (project: LibraryProject, name: string) =>
    guarded(async () => {
      const summary = await renameProject(project.id, name);
      if (project.id === currentId) {
        // Tu copia sigue la revisión nueva; si no, tu próximo guardado chocaría con tu propio cambio.
        rememberRevision(summary.id, summary.revision);
        updateProject(runtime.project, (p) => markSaved(setProjectName(p, name), new Date().toISOString()));
      }
      setRenaming(null);
      notify({ message: `Proyecto renombrado a «${name}»`, severity: "success", group: "persistence" });
      await load();
    });

  const download = (project: LibraryProject) =>
    guarded(async () => {
      const { text } = await fetchProject(project.id);
      saveBlob(projectFileName(project), new Blob([text], { type: "application/json" }));
    });

  const unhide = (ids: readonly string[]) =>
    setHidden((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });

  /**
   * Eliminar con «Deshacer» (mejor que una confirmación que se acepta por costumbre): el proyecto desaparece de la lista
   * al instante y el borrado real, que afecta a todo el equipo, se hace al pasar UNDO_MS. Si la persona cierra la pestaña
   * dentro de esa ventana el proyecto simplemente sigue ahí (fallo seguro). Al salir de la pantalla se ejecuta de inmediato.
   */
  const scheduleDelete = (targets: readonly LibraryProject[]) => {
    if (targets.length === 0) return;
    // Solo cabe un aviso con «Deshacer» a la vez (como en Gmail, deshacer aplica a lo último): el borrado anterior pasa a ser definitivo.
    for (const batch of [...pending.current.values()]) {
      clearTimeout(batch.timer);
      void batch.run();
    }
    const id = batchId.current++;
    const ids = targets.map((p) => p.id);
    setHidden((prev) => new Set([...prev, ...ids]));
    setSelected(new Set());
    const run = async () => {
      pending.current.delete(id);
      const results = await Promise.allSettled(
        targets.map(async (p) => {
          await deleteProject(p.id);
          forgetRevision(p.id);
        }),
      );
      const failed = targets.filter((_, i) => results[i]?.status === "rejected");
      if (failed.length > 0) {
        const reason = (results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason;
        unhide(failed.map((p) => p.id));
        notify({ message: `No se pudo eliminar ${failed.length === 1 ? `«${projectLabel(failed[0]!)}»` : `${failed.length} proyectos`}: ${messageOf(reason)}`, severity: "error", group: "persistence" });
      }
      await load();
      unhide(ids); // hasta aquí siguen ocultos: así no parpadean de vuelta mientras se actualiza la lista
    };
    pending.current.set(id, { ids, timer: setTimeout(() => void run(), UNDO_MS), run });
    notify({
      message: targets.length === 1 ? `«${projectLabel(targets[0]!)}» eliminado` : `${targets.length} proyectos eliminados`,
      severity: "success",
      group: "undo",
      durationMs: UNDO_MS,
      action: {
        label: "Deshacer",
        onClick: () => {
          const batch = pending.current.get(id);
          if (!batch) return;
          clearTimeout(batch.timer);
          pending.current.delete(id);
          unhide(batch.ids);
          notify({ message: targets.length === 1 ? "Proyecto restaurado" : `${targets.length} proyectos restaurados`, severity: "info", group: "undo" });
        },
      },
    });
  };

  useEffect(() => {
    const batches = pending.current;
    return () => {
      for (const batch of batches.values()) {
        clearTimeout(batch.timer);
        void batch.run();
      }
      batches.clear();
    };
  }, []);

  const remove = (project: LibraryProject) => scheduleDelete([project]);
  const removeSelected = () => scheduleDelete(selectedShown);

  const createNew = () =>
    guarded(async () => {
      if (await actions.newProject()) router.push("/editor");
    });

  const openFile = (file: File | undefined) =>
    guarded(async () => {
      if (file && (await actions.openProjectFromFile(file))) router.push("/editor");
    });

  const hasProjects = (projects?.length ?? 0) > 0;
  const locked = readOnly || busy;
  const selecting = selectedShown.length > 0;
  const selectAll = () => setSelected(new Set(shown.map((p) => p.id)));
  const clearSelection = () => {
    anchor.current = null;
    setSelected(new Set());
  };
  /** Marca o desmarca un proyecto; con Shift marca todo el tramo (en el orden visible) desde la última casilla. */
  const selectItem = (id: string, range = false) => {
    const from = anchor.current;
    anchor.current = id;
    const span = range && from !== null && from !== id ? rangeIds(shown.map((p) => p.id), from, id) : [];
    setSelected((prev) => (span.length > 0 ? new Set([...prev, ...span]) : toggleId(prev, id)));
  };
  const totalPieces = (selecting ? selectedShown : shown).reduce((sum, p) => sum + p.pieces, 0);
  const itemProps = (project: LibraryProject) => ({
    project,
    current: project.id === currentOpen,
    now,
    disabled: locked,
    selected: selected.has(project.id),
    onSelect: (range?: boolean) => selectItem(project.id, range),
    onOpen: () => void open(project),
    onRename: () => setRenaming(project),
    onDownload: () => void download(project),
    onDelete: () => void remove(project),
  });

  // Esc quita la selección; Ctrl/⌘+A marca todo lo visible (salvo al escribir en un campo de texto).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && selecting) clearSelection();
    else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a" && !(event.target as HTMLElement).closest("input:not([type=checkbox]), textarea, select, [contenteditable]")) {
      event.preventDefault();
      selectAll();
    }
  };

  // Arrastrar un archivo a la página: siempre se evita que el navegador lo abra (perdería la pestaña); solo se acepta si se puede escribir.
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

  const emptyShell = "flex flex-col items-center gap-3 rounded-3xl bg-surface-subtle px-4 py-12 text-center";
  const emptyIcon = "flex h-18 w-18 items-center justify-center rounded-[24px] bg-primary/10 text-primary";
  const scopeLabel = scope === "recent" ? "recientes" : scope === "open" ? "abiertos aquí" : "";

  return (
    <div className="flex flex-1 flex-col gap-4 pb-4" onKeyDown={onKeyDown} {...dropHandlers}>
      <PersistenceBanners actions={actions} />

      {/* La «ventana» del gestor: riel, zona de trabajo y barra de estado en un solo contenedor, redondeado arriba y contenido abajo. */}
      <div className="relative grid min-h-[34rem] flex-1 overflow-clip rounded-[28px_28px_12px_12px] border border-divider bg-surface grid-cols-[minmax(0,1fr)] md:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="bg-surface-subtle md:border-r md:border-divider">
          <ProjectRail scope={scope} counts={counts} disabled={locked} canSave={currentPieces > 0} onScope={setScope} onNew={() => void createNew()} onSave={() => void saveCurrent()} onOpenFile={() => fileInput.current?.click()} />
        </div>

        <div className="relative flex min-w-0 flex-col">
          {/* Mientras se abre, guarda o elimina algo, se ve que el sistema trabaja (y por qué los botones están desactivados). */}
          {busy ? <LinearProgress aria-label="Procesando…" className="!absolute !inset-x-0 !top-0 !z-10 !h-1" /> : null}
          <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 xl:p-8">
            <ProjectToolbar query={query} sort={sort} view={view} onQuery={setQuery} onSort={setSort} onView={setView} />

            {selecting ? (
              <ProjectSelectionBar count={selectedShown.length} total={shown.length} disabled={locked} onClear={clearSelection} onSelectAll={selectAll} onDelete={() => void removeSelected()} />
            ) : (
              <p className="m-0 flex min-h-12 items-center px-2 text-sm text-muted tabular-nums" aria-live="polite">
                {projects ? `${shown.length.toLocaleString("es-MX")} ${shown.length === 1 ? "proyecto" : "proyectos"}${scopeLabel ? ` ${scopeLabel}` : ""}${query.trim() || scope !== "all" ? ` de ${projects.length.toLocaleString("es-MX")}` : ""}` : " "}
              </p>
            )}

            {loadError ? (
              <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void load()}>Reintentar</Button>}>
                No se pudieron cargar los proyectos: {loadError}
              </Alert>
            ) : projects === null ? (
              <div className={view === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(18rem,1fr))]" : "flex flex-col gap-0.5"} aria-busy="true" aria-label="Cargando proyectos">
                {[0, 1, 2].map((i) =>
                  view === "grid" ? (
                    <div key={i} className="flex min-h-[136px] flex-col justify-between rounded-3xl bg-surface-subtle p-6">
                      <Skeleton width="70%" />
                      <Skeleton width="45%" />
                    </div>
                  ) : (
                    <div key={i} className="flex min-h-[72px] items-center gap-3 rounded-[4px] bg-surface-subtle px-4 first:rounded-t-3xl last:rounded-b-3xl">
                      <div className="flex-1">
                        <Skeleton width="40%" />
                        <Skeleton width="60%" />
                      </div>
                    </div>
                  ),
                )}
              </div>
            ) : !hasProjects ? (
              <div role="status" className={emptyShell}>
                <span className={emptyIcon} aria-hidden="true">
                  <FolderOpenIcon fontSize="large" />
                </span>
                <h2 className="m-0 text-xl font-semibold">Aún no hay proyectos guardados</h2>
                <p className="m-0 max-w-lg text-sm text-muted">Cuando guardes uno con «Guardar proyecto actual», lo verá todo el equipo y cualquiera podrá retomarlo.</p>
              </div>
            ) : shown.length === 0 ? (
              <div role="status" className={emptyShell}>
                <span className={emptyIcon} aria-hidden="true">
                  <SearchOffIcon fontSize="large" />
                </span>
                <h2 className="m-0 text-xl font-semibold">{query.trim() ? `Sin resultados para «${query.trim()}»` : scope === "open" ? "Esta pestaña no tiene un proyecto abierto" : "Nada por aquí todavía"}</h2>
                <p className="m-0 text-sm text-muted">{query.trim() ? "Prueba con otro nombre o cambia de ubicación." : "Cambia de ubicación para ver los demás proyectos."}</p>
                <Button
                  onClick={() => {
                    setQuery("");
                    setScope("all");
                  }}
                >
                  Limpiar búsqueda y filtros
                </Button>
              </div>
            ) : view === "table" ? (
              <div key={view} className="projects-settle min-w-0">
                <ProjectTable
                  groups={groups}
                  sort={sort}
                  onSort={setSort}
                  currentId={currentOpen}
                  selected={new Set(selectedShown.map((p) => p.id))}
                  total={shown.length}
                  onToggle={(project, range) => selectItem(project.id, range)}
                  onToggleAll={() => (selectedShown.length === shown.length ? setSelected(new Set()) : selectAll())}
                  now={now}
                  disabled={locked}
                  onOpen={(project) => void open(project)}
                  onRename={setRenaming}
                  onDownload={(project) => void download(project)}
                  onDelete={(project) => void remove(project)}
                />
              </div>
            ) : (
              <div key={view} className="projects-settle flex min-w-0 flex-col gap-8">
                {groups.map((group) => (
                  <section key={group.key} className="flex flex-col gap-3" aria-label={group.key === "all" ? "Proyectos guardados" : undefined} aria-labelledby={group.key === "all" ? undefined : `grupo-${group.key}`}>
                    {group.key !== "all" ? (
                      <h2 id={`grupo-${group.key}`} className="m-0 px-3 text-[0.9375rem] font-semibold text-muted">
                        {group.label}
                      </h2>
                    ) : null}
                    <ul className={view === "grid" ? "m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] sm:gap-5" : "m-0 flex list-none flex-col gap-0.5 p-0"}>
                      {group.items.map((project) => (view === "grid" ? <ProjectCard key={project.id} {...itemProps(project)} /> : <ProjectRow key={project.id} {...itemProps(project)} />))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Barra de estado, como la de un gestor de archivos: qué hay a la vista y qué está marcado. */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-divider bg-surface-subtle px-6 py-3 text-[0.8125rem] xl:px-8 text-muted tabular-nums">
            <span>
              {projects ? `${totalPieces.toLocaleString("es-MX")} ${totalPieces === 1 ? "pieza" : "piezas"}${selecting ? " en la selección" : " a la vista"}` : " "}
            </span>
            <span className="max-sm:hidden">{selecting ? "Esc quita la selección · Shift + clic marca un rango" : "Ctrl/⌘ + A marca todo · Shift + clic marca un rango"}</span>
          </div>
        </div>

        {dragging ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed border-primary bg-surface/90 text-lg font-semibold text-foreground">
            Suelta el archivo .qrproj para abrirlo
          </div>
        ) : null}
      </div>

      <RenameDialog name={renaming ? renaming.name : null} busy={busy} onClose={() => setRenaming(null)} onSave={(name) => renaming && void rename(renaming, name)} />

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
