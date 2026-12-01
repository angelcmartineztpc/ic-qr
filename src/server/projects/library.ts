import type { StorageProvider } from "@/types";

import { PROJECT_ID_PATTERN, projectStorageKey } from "../storage/keys";

type Storage = Pick<StorageProvider, "get" | "upload" | "delete">;

/** Lo que muestra la lista: sin las piezas, que pesan. */
export interface ProjectSummary {
  id: string;
  name: string;
  pieces: number;
  updatedAt: string;
  /** Quién guardó por última vez. Opcional: esta app no tiene sesión (spec 014 D5), así que hoy nadie lo informa; queda el hueco para cuando haya identidad (SSO en PULSE). */
  updatedBy?: string;
  /** Sube con cada guardado: quien guarda dice qué revisión tenía abierta y, si ya cambió, no se pisa. */
  revision: number;
  /** «quick» = un QR rápido guardado; ausente = proyecto de placas. */
  kind?: "quick";
}

export class ProjectConflictError extends Error {
  constructor(readonly current: ProjectSummary) {
    super("Otra persona guardó este proyecto después de que lo abriste");
    this.name = "ProjectConflictError";
  }
}

export const isProjectId = (id: string): boolean => PROJECT_ID_PATTERN.test(id);

const json = { contentType: "application/json", cacheControl: "no-store" } as const;
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

/**
 * Proyectos guardados que ve todo el equipo, sobre el mismo storage que los links cortos (local, S3 o R2).
 * El storage no sabe listar, así que un `_index.json` lleva el resumen de cada proyecto; las escrituras del índice se
 * serializan dentro del proceso. ponytail: con VARIAS réplicas dos guardados simultáneos podrían pisar el índice (se
 * recupera en el siguiente guardado de ese proyecto); si hace falta, pasar a una tabla en Postgres.
 */
export class ProjectLibrary {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly storage: Storage,
    private readonly prefix = "",
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async readIndex(): Promise<ProjectSummary[]> {
    const object = await this.storage.get(projectStorageKey("_index", this.prefix));
    if (!object) return [];
    try {
      const parsed: unknown = JSON.parse(decode(object.body));
      return Array.isArray(parsed) ? (parsed as ProjectSummary[]) : [];
    } catch {
      return [];
    }
  }

  private writeIndex(index: readonly ProjectSummary[]) {
    return this.storage.upload(projectStorageKey("_index", this.prefix), JSON.stringify(index), json);
  }

  async list(): Promise<ProjectSummary[]> {
    return (await this.readIndex()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** El archivo .qrproj tal como se guardó, con su resumen; null si no existe. */
  async get(id: string): Promise<{ summary: ProjectSummary; text: string } | null> {
    const [index, object] = await Promise.all([this.readIndex(), this.storage.get(projectStorageKey(id, this.prefix))]);
    const summary = index.find((p) => p.id === id);
    return summary && object ? { summary, text: decode(object.body) } : null;
  }

  /**
   * Crea o actualiza. `expectedRevision` es la revisión que la persona tenía abierta: si el proyecto ya cambió → conflicto.
   * Sin ella, un proyecto que ya existe también es conflicto (no se pisa a ciegas); `overwrite` lo permite a propósito.
   */
  save(id: string, text: string, meta: { name: string; pieces: number; updatedBy?: string; kind?: "quick" }, options: { expectedRevision?: number; overwrite?: boolean } = {}): Promise<ProjectSummary> {
    return this.serial(async () => {
      const index = await this.readIndex();
      const current = index.find((p) => p.id === id);
      if (current && !options.overwrite && current.revision !== options.expectedRevision) throw new ProjectConflictError(current);
      const summary: ProjectSummary = { id, name: meta.name, pieces: meta.pieces, updatedAt: this.now(), ...(meta.updatedBy ? { updatedBy: meta.updatedBy } : {}), ...(meta.kind ? { kind: meta.kind } : {}), revision: (current?.revision ?? 0) + 1 };
      await this.storage.upload(projectStorageKey(id, this.prefix), text, json);
      await this.writeIndex([...index.filter((p) => p.id !== id), summary]);
      return summary;
    });
  }

  /** Cambia el nombre en el índice y dentro del archivo (de ahí lo lee la app al abrirlo). null si no existe. */
  rename(id: string, name: string, rewrite: (text: string, name: string) => string, updatedBy?: string): Promise<ProjectSummary | null> {
    return this.serial(async () => {
      const index = await this.readIndex();
      const current = index.find((p) => p.id === id);
      const object = current ? await this.storage.get(projectStorageKey(id, this.prefix)) : null;
      if (!current || !object) return null;
      const summary: ProjectSummary = { ...current, name, updatedAt: this.now(), ...(updatedBy ? { updatedBy } : {}), revision: current.revision + 1 };
      await this.storage.upload(projectStorageKey(id, this.prefix), rewrite(decode(object.body), name), json);
      await this.writeIndex(index.map((p) => (p.id === id ? summary : p)));
      return summary;
    });
  }

  remove(id: string): Promise<boolean> {
    return this.serial(async () => {
      const index = await this.readIndex();
      if (!index.some((p) => p.id === id)) return false;
      await this.writeIndex(index.filter((p) => p.id !== id)); // primero el índice: sin él el proyecto ya no se ve
      await this.storage.delete(projectStorageKey(id, this.prefix));
      return true;
    });
  }
}
