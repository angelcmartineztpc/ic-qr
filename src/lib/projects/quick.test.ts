import { describe, expect, it } from "vitest";

import { DEFAULT_UNIVERSAL_DATA } from "@/components/universal-qr/payload-builders";
import { DEFAULT_QR_STYLE } from "@/schemas/qr-style";

import { buildQuickFile, parseQuickFile } from "./quick";
import { sizeLabel } from "./view";

const id = "6f1c2d3e-0000-4000-8000-000000000001";

describe("QR rápido guardado", () => {
  it("ida y vuelta: lo que se guarda es lo que se abre", () => {
    const text = buildQuickFile({ id, name: "  Menú terraza ", data: DEFAULT_UNIVERSAL_DATA, style: DEFAULT_QR_STYLE, now: "2026-12-01T10:00:00.000Z" });
    const file = parseQuickFile(text);
    expect(file?.project).toEqual({ projectId: id, name: "Menú terraza" });
    expect(file?.quick.data).toEqual(DEFAULT_UNIVERSAL_DATA);
    expect(file?.quick.style).toEqual(DEFAULT_QR_STYLE);
  });

  it("rechaza un nombre vacío al guardar y un archivo ajeno o dañado al abrir", () => {
    expect(() => buildQuickFile({ id, name: "   ", data: DEFAULT_UNIVERSAL_DATA, style: DEFAULT_QR_STYLE })).toThrow();
    expect(parseQuickFile("no es json")).toBeNull();
    expect(parseQuickFile(JSON.stringify({ format: "qr-production-project" }))).toBeNull();
  });

  it("en la lista, un QR rápido dice «QR rápido» y un proyecto dice sus piezas", () => {
    expect(sizeLabel({ pieces: 1, kind: "quick" })).toBe("QR rápido");
    expect(sizeLabel({ pieces: 1 })).toBe("1 pieza");
    expect(sizeLabel({ pieces: 1200 })).toContain("piezas");
  });
});
