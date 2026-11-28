import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";

import { openWorkbook, writeTemplate } from "../../../../../supabase/functions/_shared/xlsx-reader.ts";
import { importExcel, type ImportOptions } from "./import-excel.ts";
import { INSTRUCTIONS_SHEET, templateContent, TEMPLATE_SHEET } from "./template.ts";

const limits = { maxEntries: 2000, maxEntryInflated: 50e6, maxTotalInflated: 100e6, maxCells: 1e6, maxRatio: 200 };
const options: ImportOptions = { fileName: "plantilla-importacion-piezas.xlsx", maxRows: 5000, limits, openWorkbook };
const bytes = () => writeTemplate(templateContent());

describe("plantilla de importación", () => {
  it("pasa por la importación real: hoja «Piezas», 7 columnas exactas y las 2 filas de ejemplo rechazadas", async () => {
    const response = await importExcel(bytes(), options);
    expect(response.ok).toBe(true);
    if (!response.ok) return;
    const { result } = response;
    expect(result.sheetName).toBe(TEMPLATE_SHEET);
    expect(result.mapping.filter((m) => m.match === "exact" && m.field !== null)).toHaveLength(7);
    expect(result.missingColumns).toEqual([]);
    expect(result.stats.valid).toBe(0);
    expect(result.rejected).toHaveLength(2);
    expect(result.rejected.flatMap((r) => r.issues.map((i) => i.code))).toContain("EXAMPLE_ROW");
    expect(result.errors.map((e) => e.code)).toEqual(["EXAMPLE_ROW", "EXAMPLE_ROW"]);
  });

  it("cada cabecera lleva su nota: 3 obligatorias y 4 opcionales", () => {
    const book = XLSX.read(bytes(), { type: "array" });
    const sheet = book.Sheets[TEMPLATE_SHEET] as XLSX.WorkSheet;
    const notes = templateContent().headers.map((_, c) => (sheet[XLSX.utils.encode_cell({ r: 0, c })] as XLSX.CellObject).c?.[0]?.t ?? "");
    expect(notes.filter((n) => n.startsWith("Obligatoria. "))).toHaveLength(3);
    expect(notes.filter((n) => n.startsWith("Opcional. "))).toHaveLength(4);
  });

  it("la hoja «Instrucciones» explica las columnas, los límites y que hay que borrar los ejemplos", () => {
    const book = XLSX.read(bytes(), { type: "array" });
    expect(book.SheetNames).toEqual([TEMPLATE_SHEET, INSTRUCTIONS_SHEET]);
    const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[INSTRUCTIONS_SHEET] as XLSX.WorkSheet, { header: 1 });
    expect(rows[0]).toEqual(["Columna", "¿Obligatoria?", "Qué poner", "Ejemplo"]);
    expect(rows.slice(1, 8).map((r) => r[1])).toEqual(["Sí", "No", "Sí", "No", "No", "Sí", "No"]);
    const text = rows.flat().join("\n");
    expect(text).toMatch(/Borra las dos filas de ejemplo/);
    expect(text).toMatch(/10 MB y 5,000 filas/);
  });

  it("los ejemplos llevan «Ejemplo - » en el Área y el link https://ejemplo.com/menu", () => {
    for (const row of templateContent().examples) {
      expect(row[0]?.startsWith("Ejemplo - ")).toBe(true);
      expect(row[5]).toBe("https://ejemplo.com/menu");
    }
  });
});
