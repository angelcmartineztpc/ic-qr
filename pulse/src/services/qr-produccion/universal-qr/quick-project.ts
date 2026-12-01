/**
 * QR rápido guardado en Proyectos: una fila de `qr_proyectos` cuyo `datos` es
 * `{ format: "qr-quick-project", schemaVersion: 1, name, quick: { data, style } }` (la app original lo guarda como
 * archivo `{ project: { projectId, name }, quick }`; aquí el id y el nombre ya son columnas y `name` va dentro de `datos`
 * porque `qr_proyecto_renombrar` lo reescribe ahí). El proyecto de placas no tiene `format`: así se distinguen.
 */
import { DEFAULT_QR_STYLE, QrStyleSchema, type QrStyle } from "@/services/qr-produccion/schemas/qr-style.ts";
import type { ProjectTable } from "@/services/qr-produccion/state/remote-persistence.ts";

import { DEFAULT_UNIVERSAL_DATA, type QrPayloadType, type UniversalQrData } from "./payload-builders.ts";

export const QUICK_FORMAT = "qr-quick-project";
export const QUICK_SCHEMA_VERSION = 1;
const TYPES: readonly QrPayloadType[] = ["url", "wifi", "vcard", "whatsapp", "email", "text"];

export interface QuickProject {
  name: string;
  data: UniversalQrData;
  style: QrStyle;
}

export const buildQuickDatos = (name: string, data: UniversalQrData, style: QrStyle) => ({ format: QUICK_FORMAT, schemaVersion: QUICK_SCHEMA_VERSION, name, quick: { data, style } });

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Lee el `datos` de una fila; null si no es un QR rápido que esta versión entienda (formato o versión desconocidos, estilo inválido). */
export function readQuickDatos(datos: unknown): QuickProject | null {
  if (!isObject(datos) || datos.format !== QUICK_FORMAT || datos.schemaVersion !== QUICK_SCHEMA_VERSION || !isObject(datos.quick)) return null;
  const { data, style } = datos.quick;
  if (!isObject(data) || !TYPES.includes(data.type as QrPayloadType)) return null;
  const parsed = QrStyleSchema.safeParse(style ?? DEFAULT_QR_STYLE);
  if (!parsed.success) return null;
  const base = DEFAULT_UNIVERSAL_DATA;
  const part = <K extends "wifi" | "vcard" | "whatsapp" | "email">(key: K) => ({ ...base[key], ...(isObject(data[key]) ? data[key] : {}) });
  const merged: UniversalQrData = { ...base, ...data, type: data.type as QrPayloadType, wifi: part("wifi"), vcard: part("vcard"), whatsapp: part("whatsapp"), email: part("email") };
  return { name: typeof datos.name === "string" ? datos.name : "", data: merged, style: parsed.data };
}

export class QuickConflictError extends Error {
  constructor() {
    super("Otra persona guardó este QR después de que lo abriste");
    this.name = "QuickConflictError";
  }
}

export interface QuickRef {
  id: string;
  revision: number;
}

/** Crea (sin `ref`) o actualiza (con la revisión abierta) el QR rápido. Conflicto de revisión → `QuickConflictError`; nada se pisa. */
export async function saveQuick(table: ProjectTable, ref: QuickRef | null, name: string, data: UniversalQrData, style: QrStyle): Promise<QuickRef> {
  const patch = { nombre: name, datos: buildQuickDatos(name, data, style), schema_version: QUICK_SCHEMA_VERSION };
  if (ref) {
    const row = await table.updateIfRevision(ref.id, ref.revision, patch);
    if (!row) throw new QuickConflictError();
    return { id: row.id, revision: row.revision };
  }
  const row = await table.insert({ id: crypto.randomUUID(), ...patch });
  if (row === "exists") throw new QuickConflictError();
  return { id: row.id, revision: row.revision };
}

export type QuickLoad = ({ kind: "loaded" } & QuickProject & QuickRef) | { kind: "missing" } | { kind: "invalid" };

export async function loadQuick(table: ProjectTable, id: string): Promise<QuickLoad> {
  const row = await table.get(id);
  if (!row) return { kind: "missing" };
  const quick = readQuickDatos(row.datos);
  return quick ? { kind: "loaded", ...quick, name: row.nombre || quick.name, id: row.id, revision: row.revision } : { kind: "invalid" };
}
