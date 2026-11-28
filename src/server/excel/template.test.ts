import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";

import { FIELD_LABELS } from "@/lib/validation/messages.es";

import { importExcel } from "./import-excel";
import { buildImportTemplate, INSTRUCTIONS_SHEET, TEMPLATE_SHEET } from "./template";
import { DEFAULT_GUARD_LIMITS } from "./upload-guard";

describe("plantilla de importación", () => {
  const bytes = buildImportTemplate();
  const book = XLSX.read(bytes, { type: "buffer" });

  it("trae primero la hoja «Piezas» y luego «Instrucciones»", () => {
    expect(book.SheetNames).toEqual([TEMPLATE_SHEET, INSTRUCTIONS_SHEET]);
  });

  it("la primera fila son las cabeceras exactas que reconoce la importación", () => {
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[TEMPLATE_SHEET]!, { header: 1 });
    expect(rows[0]).toEqual(Object.values(FIELD_LABELS));
    expect(rows).toHaveLength(3); // cabeceras + 2 ejemplos
    expect(String(rows[1]?.[0])).toMatch(/^Ejemplo/);
  });

  it("cada cabecera tiene una nota que dice si es obligatoria", () => {
    const notes = Object.values(FIELD_LABELS).map((_, c) => (book.Sheets[TEMPLATE_SHEET]![XLSX.utils.encode_cell({ r: 0, c })] as XLSX.CellObject).c?.[0]?.t ?? "");
    expect(notes.filter((n) => n.startsWith("Obligatoria"))).toHaveLength(3);
    expect(notes.filter((n) => n.startsWith("Opcional"))).toHaveLength(4);
  });

  it("la hoja de instrucciones marca como obligatorias Área, Mesa y Link del menú", () => {
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[INSTRUCTIONS_SHEET]!, { header: 1 });
    const required = rows.filter((r) => r[1] === "Sí").map((r) => r[0]);
    expect(required).toEqual([FIELD_LABELS.area, FIELD_LABELS.mesa, FIELD_LABELS.menuUrl]);
  });

  it("pasa por la importación real: lee «Piezas», reconoce las 7 columnas y NO crea piezas con las filas de ejemplo", async () => {
    const response = await importExcel(bytes, { fileName: "plantilla.xlsx", maxRows: 5000, limits: DEFAULT_GUARD_LIMITS });
    expect(response.ok).toBe(true);
    if (!response.ok) return;
    const { result } = response;
    expect(result.sheetName).toBe(TEMPLATE_SHEET);
    expect(result.headerRow).toBe(1);
    expect(result.mapping.map((m) => m.field)).toEqual(["area", "estacion", "mesa", "subgrupo", "concepto", "menuUrl", "qrUrl"]);
    expect(result.mapping.every((m) => m.match === "exact")).toBe(true);
    expect(result.missingColumns).toEqual([]);
    // La plantilla sin tocar no debe producir piezas: sus dos filas se detectan como ejemplo.
    expect(result.stats).toMatchObject({ valid: 0, withErrors: 2, duplicates: 0 });
    expect(result.successful).toEqual([]);
    expect(result.rejected.map((r) => r.row)).toEqual([2, 3]);
    expect(result.rejected.flatMap((r) => r.issues.map((i) => i.code))).toEqual(["EXAMPLE_ROW", "EXAMPLE_ROW"]);
    expect(result.warnings).toEqual([]);
  });
});
