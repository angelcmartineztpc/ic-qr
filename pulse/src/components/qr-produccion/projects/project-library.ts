import type { ProjectSummary } from "@/services/qr-produccion/state/remote-persistence";

/** Ubicaciones del riel: todos, tocados en los últimos 30 días, míos o del equipo (PULSE tiene propietarios). */
export type Scope = "all" | "recent" | "mine" | "team";
export type SortKey = "recent" | "name" | "pieces";

export interface LibraryView {
  query: string;
  scope: Scope;
  sort: SortKey;
  /** Reloj para «Recientes»; por defecto, ahora. */
  now?: number;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const RECENT_DAYS = 30;

/** Ubicación del riel: «recent» = actualizado en los últimos 30 días; «mine»/«team» por propietario. Devuelve una copia. */
export function filterScope<T extends { esMio: boolean; updatedAt: string }>(projects: readonly T[], scope: Scope, now: number): T[] {
  if (scope === "all") return [...projects];
  if (scope === "recent") {
    const since = now - RECENT_DAYS * 24 * 60 * 60_000;
    return projects.filter((p) => new Date(p.updatedAt).getTime() >= since);
  }
  return projects.filter((p) => (scope === "mine") === p.esMio);
}

/** Filtra por búsqueda (sin acentos ni mayúsculas) y por propietario, y ordena. «recent» conserva el orden de la base. */
export function applyView(projects: readonly ProjectSummary[], view: LibraryView): ProjectSummary[] {
  const needle = fold(view.query.trim());
  const shown = filterScope(projects, view.scope, view.now ?? Date.now()).filter((p) => needle === "" || fold(p.nombre).includes(needle));
  if (view.sort === "name") return shown.sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base", numeric: true }));
  if (view.sort === "pieces") return shown.sort((a, b) => b.piezas - a.piezas);
  return shown.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** «hace 4 días», «hace 5 min», «justo ahora». */
export function timeAgo(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  if (Number.isNaN(diff)) return "";
  if (diff < MINUTE) return "justo ahora";
  const plural = (n: number, one: string, many: string) => `hace ${n} ${n === 1 ? one : many}`;
  if (diff < HOUR) return `hace ${Math.floor(diff / MINUTE)} min`;
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hora", "horas");
  if (diff < 30 * DAY) return plural(Math.floor(diff / DAY), "día", "días");
  if (diff < 365 * DAY) return plural(Math.floor(diff / (30 * DAY)), "mes", "meses");
  return plural(Math.floor(diff / (365 * DAY)), "año", "años");
}

export const projectName = (project: ProjectSummary) => project.nombre || "Proyecto sin nombre";

export const piecesLabel = (n: number) => `${n.toLocaleString("es-MX")} ${n === 1 ? "pieza" : "piezas"}`;

/** Lo que cuenta un proyecto en la lista: «N piezas», o «QR rápido» si es un QR suelto guardado. */
/** Tipo en palabras, para la columna «Tipo» de la vista de detalles. */
export const typeLabel = (project: Pick<ProjectSummary, "tipo">) => (project.tipo === "rapido" ? "QR rápido" : "Proyecto de placas");

/** Contenido de la entrada: «12 piezas» o «1 QR». */
export const contentLabel = (project: Pick<ProjectSummary, "piezas" | "tipo">) => (project.tipo === "rapido" ? "1 QR" : piecesLabel(project.piezas));

/** Fecha y hora del último cambio, como en un gestor de archivos; "" si la fecha no es válida. */
export function lastChangeLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

export const sizeLabel = (project: Pick<ProjectSummary, "piezas" | "tipo">) => (project.tipo === "rapido" ? "QR rápido" : piecesLabel(project.piezas));

// ---------- vistas, URL y agrupación (gestor de proyectos) ----------

export type ViewMode = "grid" | "list" | "table";

const SCOPES: readonly Scope[] = ["all", "recent", "mine", "team"];
const SORTS: readonly SortKey[] = ["recent", "name", "pieces"];
const VIEWS: readonly ViewMode[] = ["grid", "list", "table"];

/** Valores que vienen de la URL o del almacenamiento: nunca se confía en ellos, se cae al valor por defecto. */
export const parseScope = (v: string | null): Scope => SCOPES.find((s) => s === v) ?? "all";
export const parseSort = (v: string | null): SortKey => SORTS.find((s) => s === v) ?? "recent";
export const parseView = (v: string | null | undefined): ViewMode => VIEWS.find((s) => s === v) ?? "grid";

export function countByScope(projects: readonly ProjectSummary[], now: number): Record<Scope, number> {
  const mine = projects.filter((p) => p.esMio).length;
  return { all: projects.length, recent: filterScope(projects, "recent", now).length, mine, team: projects.length - mine };
}

/** ¿El clic que cambió la casilla llevaba Shift? (el evento nativo de una casilla es el clic). */
export const withShift = (event: { nativeEvent: Event }) => (event.nativeEvent as { shiftKey?: boolean }).shiftKey === true;

/** Ids desde `from` hasta `to` (ambos incluidos, en cualquier sentido) según el orden visible; [] si falta alguno. */
export function rangeIds(order: readonly string[], from: string, to: string): string[] {
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a < 0 || b < 0) return [];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}

/** Alterna un id en un conjunto sin mutar el anterior (el estado de React nunca se muta). */
export function toggleId(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export type RecencyKey = "today" | "week" | "month" | "older";
export const RECENCY_LABELS: Record<RecencyKey, string> = { today: "Hoy", week: "Esta semana", month: "Este mes", older: "Anteriores" };

export interface ProjectGroup {
  /** «all» = sin agrupar (cuando el orden no es por fecha). */
  key: RecencyKey | "all";
  label: string;
  items: ProjectSummary[];
}

/** Agrupa por antigüedad conservando el orden de entrada. Los límites son días naturales locales, no «hace 24 h». */
export function groupByRecency(projects: readonly ProjectSummary[], now: number): ProjectGroup[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60_000;
  const edges = { today: today.getTime(), week: today.getTime() - 6 * day, month: today.getTime() - 29 * day };
  const groups = new Map<RecencyKey, ProjectSummary[]>();
  for (const project of projects) {
    const at = new Date(project.updatedAt).getTime();
    const key: RecencyKey = at >= edges.today ? "today" : at >= edges.week ? "week" : at >= edges.month ? "month" : "older";
    groups.set(key, [...(groups.get(key) ?? []), project]);
  }
  return (Object.keys(RECENCY_LABELS) as RecencyKey[]).flatMap((key) => (groups.has(key) ? [{ key, label: RECENCY_LABELS[key], items: groups.get(key)! }] : []));
}
