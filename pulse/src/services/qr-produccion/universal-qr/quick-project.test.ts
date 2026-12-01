import { describe, expect, it } from "vitest";

import { DEFAULT_QR_STYLE } from "@/services/qr-produccion/schemas/qr-style.ts";
import { MemoryProjectTable } from "@/services/qr-produccion/test-helpers/memory-project-table.ts";

import { DEFAULT_UNIVERSAL_DATA } from "./payload-builders.ts";
import { buildQuickDatos, loadQuick, QuickConflictError, readQuickDatos, saveQuick } from "./quick-project.ts";

const data = { ...DEFAULT_UNIVERSAL_DATA, type: "wifi" as const };

describe("QR rápido guardado en Proyectos", () => {
  it("ida y vuelta: lo que se guarda es lo que se lee", () => {
    expect(readQuickDatos(buildQuickDatos("Wi-Fi lobby", data, DEFAULT_QR_STYLE))).toEqual({ name: "Wi-Fi lobby", data, style: DEFAULT_QR_STYLE });
  });

  it("rechaza lo que no es un QR rápido que esta versión entienda", () => {
    const ok = buildQuickDatos("x", data, DEFAULT_QR_STYLE);
    expect(readQuickDatos({ ...ok, format: "otro" })).toBeNull();
    expect(readQuickDatos({ ...ok, schemaVersion: 2 })).toBeNull();
    expect(readQuickDatos({ name: "placas", order: [] })).toBeNull();
    expect(readQuickDatos({ ...ok, quick: { data: { type: "pdf" }, style: DEFAULT_QR_STYLE } })).toBeNull();
    expect(readQuickDatos({ ...ok, quick: { data, style: { modules: "triángulos" } } })).toBeNull();
  });

  it("completa con valores por defecto los campos que falten", () => {
    const loaded = readQuickDatos({ ...buildQuickDatos("x", data, DEFAULT_QR_STYLE), quick: { data: { type: "url", url: "https://a.com" } } });
    expect(loaded?.data.url).toBe("https://a.com");
    expect(loaded?.data.wifi).toEqual(DEFAULT_UNIVERSAL_DATA.wifi);
  });

  it("crea, actualiza con la revisión y no pisa si otra persona guardó antes", async () => {
    const table = new MemoryProjectTable("2026-12-01T00:00:00.000Z");
    const first = await saveQuick(table, null, "Menú", data, DEFAULT_QR_STYLE);
    expect(first.revision).toBe(1);
    const second = await saveQuick(table, first, "Menú v2", data, DEFAULT_QR_STYLE);
    expect(second).toEqual({ id: first.id, revision: 2 });
    await expect(saveQuick(table, first, "Viejo", data, DEFAULT_QR_STYLE)).rejects.toBeInstanceOf(QuickConflictError);
    expect(await loadQuick(table, first.id)).toMatchObject({ kind: "loaded", name: "Menú v2", revision: 2 });
  });

  it("abrir distingue inexistente de ilegible", async () => {
    const table = new MemoryProjectTable("2026-12-01T00:00:00.000Z");
    expect(await loadQuick(table, "nada")).toEqual({ kind: "missing" });
    table.rows.set("p", { id: "p", nombre: "Placas", datos: { name: "Placas", order: [] }, schema_version: 2, revision: 1, owner_id: "u1", updated_at: "2026-12-01T00:00:00.000Z" });
    expect(await loadQuick(table, "p")).toEqual({ kind: "invalid" });
  });
});
