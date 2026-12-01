import { ApiError } from "@/lib/app/api-client";

/** Resumen de un proyecto guardado (lo que devuelve la biblioteca compartida; sin las piezas). */
export interface LibraryProject {
  id: string;
  name: string;
  pieces: number;
  updatedAt: string;
  /** Quién guardó por última vez; ausente mientras la app no tenga identidad (ver `ProjectSummary`). */
  updatedBy?: string;
  revision: number;
  /** «quick» = QR rápido guardado; ausente = proyecto de placas. */
  kind?: "quick";
}

async function call(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (response.ok) return response;
  let payload: { code?: string; message?: string; requestId?: string } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    /* sin cuerpo JSON */
  }
  throw new ApiError(response.status, payload.code ?? "INTERNAL", payload.message ?? "No se pudo completar la acción", payload.requestId);
}

const json = { "Content-Type": "application/json" };
const base = (id: string) => `/api/projects/${encodeURIComponent(id)}`;

export async function listProjects(): Promise<LibraryProject[]> {
  return ((await (await call("/api/projects")).json()) as { projects: LibraryProject[] }).projects;
}

/** El archivo .qrproj y la revisión que se está abriendo (hay que recordarla para guardar sin pisar a nadie). */
export async function fetchProject(id: string): Promise<{ text: string; revision: number }> {
  const response = await call(base(id));
  return { text: await response.text(), revision: Number(response.headers.get("X-Project-Revision") ?? 0) };
}

/** `rev`: la revisión que se tenía abierta. Si otra persona guardó después → ApiError 409 «CONFLICT». */
export async function saveProject(id: string, file: string, options: { rev?: number | null; overwrite?: boolean } = {}): Promise<LibraryProject> {
  const query = new URLSearchParams();
  if (options.rev != null) query.set("rev", String(options.rev));
  if (options.overwrite) query.set("overwrite", "1");
  const suffix = query.size > 0 ? `?${query}` : "";
  return (await (await call(`${base(id)}${suffix}`, { method: "PUT", headers: json, body: file })).json()) as LibraryProject;
}

export async function renameProject(id: string, name: string): Promise<LibraryProject> {
  return (await (await call(base(id), { method: "PATCH", headers: json, body: JSON.stringify({ name }) })).json()) as LibraryProject;
}

export async function deleteProject(id: string): Promise<void> {
  await call(base(id), { method: "DELETE" });
}

// --- Revisión abierta, por pestaña (sessionStorage): sobrevive a recargar y no se mezcla entre personas ---

const revKey = (id: string) => `qr-lib-rev:${id}`;

export function knownRevision(id: string): number | null {
  try {
    const raw = sessionStorage.getItem(revKey(id));
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}

export function rememberRevision(id: string, revision: number): void {
  try {
    sessionStorage.setItem(revKey(id), String(revision));
  } catch {
    /* sin sessionStorage: el siguiente guardado preguntará antes de pisar */
  }
}

export function forgetRevision(id: string): void {
  try {
    sessionStorage.removeItem(revKey(id));
  } catch {
    /* idem */
  }
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** «hace 4 días», «hace 5 min», «justo ahora». */
export function timeAgo(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "";
  if (diff < MINUTE) return "justo ahora";
  const n = (value: number, one: string, many: string) => `hace ${value} ${value === 1 ? one : many}`;
  if (diff < HOUR) return `hace ${Math.floor(diff / MINUTE)} min`;
  if (diff < DAY) return n(Math.floor(diff / HOUR), "hora", "horas");
  if (diff < 30 * DAY) return n(Math.floor(diff / DAY), "día", "días");
  if (diff < 365 * DAY) return n(Math.floor(diff / (30 * DAY)), "mes", "meses");
  return n(Math.floor(diff / (365 * DAY)), "año", "años");
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type SortKey = "recent" | "name" | "pieces";

/** Busca sin acentos ni mayúsculas y ordena; no modifica la lista original. */
export function applyView(projects: readonly LibraryProject[], query: string, sort: SortKey): LibraryProject[] {
  const needle = fold(query.trim());
  const shown = projects.filter((p) => needle === "" || fold(p.name).includes(needle));
  if (sort === "name") return shown.sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base", numeric: true }));
  if (sort === "pieces") return shown.sort((a, b) => b.pieces - a.pieces);
  return shown.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
