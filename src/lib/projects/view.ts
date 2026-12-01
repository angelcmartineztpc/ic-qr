/** Lógica pura de las vistas de la biblioteca de proyectos (cuadrícula, lista, detalles): sin React ni red. */

export type ViewMode = "grid" | "list" | "table";

const VIEWS: readonly ViewMode[] = ["grid", "list", "table"];

/** Lo que viene del almacenamiento no es de fiar: cualquier valor desconocido cae a la cuadrícula. */
export const parseView = (value: string | null | undefined): ViewMode => VIEWS.find((v) => v === value) ?? "grid";

/** «12 piezas» para placas; «QR rápido» para un QR guardado desde Crear QR rápido. */
export const sizeLabel = (p: { pieces: number; kind?: string }) => (p.kind === "quick" ? "QR rápido" : `${p.pieces.toLocaleString("es-MX")} ${p.pieces === 1 ? "pieza" : "piezas"}`);

/** Tipo en palabras, para la columna «Tipo» de la vista de detalles. */
export const typeLabel = (p: { kind?: string }) => (p.kind === "quick" ? "QR rápido" : "Proyecto de placas");

/** Contenido de la entrada: «12 piezas» o «1 QR». */
export const contentLabel = (p: { pieces: number; kind?: string }) => (p.kind === "quick" ? "1 QR" : `${p.pieces.toLocaleString("es-MX")} ${p.pieces === 1 ? "pieza" : "piezas"}`);

/** Fecha y hora del último cambio, como en un gestor de archivos; "" si la fecha no es válida. */
export function lastChangeLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

export const projectLabel = (project: { name: string }) => project.name || "Proyecto sin nombre";

export type RecencyKey = "today" | "week" | "month" | "older";
export const RECENCY_LABELS: Record<RecencyKey, string> = { today: "Hoy", week: "Esta semana", month: "Este mes", older: "Anteriores" };

export interface ProjectGroup<T> {
  /** «all» = sin agrupar (cuando el orden no es por fecha). */
  key: RecencyKey | "all";
  label: string;
  items: T[];
}

/** Agrupa por antigüedad conservando el orden de entrada. Los límites son días naturales locales, no «hace 24 h». */
export function groupByRecency<T extends { updatedAt: string }>(projects: readonly T[], now: number): ProjectGroup<T>[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60_000;
  const edges = { today: today.getTime(), week: today.getTime() - 6 * day, month: today.getTime() - 29 * day };
  const groups = new Map<RecencyKey, T[]>();
  for (const project of projects) {
    const at = new Date(project.updatedAt).getTime();
    const key: RecencyKey = at >= edges.today ? "today" : at >= edges.week ? "week" : at >= edges.month ? "month" : "older";
    groups.set(key, [...(groups.get(key) ?? []), project]);
  }
  return (Object.keys(RECENCY_LABELS) as RecencyKey[]).flatMap((key) => (groups.has(key) ? [{ key, label: RECENCY_LABELS[key], items: groups.get(key)! }] : []));
}

// ---------- ubicaciones del riel y selección ----------

/** Ubicaciones del riel: todos, tocados en los últimos 30 días, o el que esta pestaña tiene abierto. */
export type Scope = "all" | "recent" | "open";

const SCOPES: readonly Scope[] = ["all", "recent", "open"];
export const parseScope = (value: string | null | undefined): Scope => SCOPES.find((s) => s === value) ?? "all";

export const RECENT_DAYS = 30;

export function filterScope<T extends { id: string; updatedAt: string }>(projects: readonly T[], scope: Scope, now: number, openId: string | null): T[] {
  if (scope === "all") return [...projects];
  if (scope === "open") return projects.filter((p) => p.id === openId);
  const since = now - RECENT_DAYS * 24 * 60 * 60_000;
  return projects.filter((p) => new Date(p.updatedAt).getTime() >= since);
}

export function countByScope<T extends { id: string; updatedAt: string }>(projects: readonly T[], now: number, openId: string | null): Record<Scope, number> {
  return { all: projects.length, recent: filterScope(projects, "recent", now, openId).length, open: filterScope(projects, "open", now, openId).length };
}

/** Alterna un id en un conjunto sin mutar el anterior (el estado de React nunca se muta). */
export function toggleId(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Los ids entre dos elementos (ambos incluidos, en cualquier sentido) según el orden visible; [] si falta alguno. Para Shift + clic. */
export function rangeIds(order: readonly string[], from: string, to: string): string[] {
  const a = order.indexOf(from);
  const b = order.indexOf(to);
  if (a === -1 || b === -1) return [];
  return order.slice(Math.min(a, b), Math.max(a, b) + 1);
}

