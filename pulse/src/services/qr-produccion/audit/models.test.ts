import { describe, expect, it } from "vitest";

import { rowsForPage, summarize } from "./models.ts";
import { auditCsv } from "./report.ts";

describe("auditoría", () => {
  it("genera filas por página: con QR, ilegible y sin QR", () => {
    const checks = new Map([["https://a.com/", { status: "ok" as const, httpStatus: 200 }]]);
    expect(rowsForPage({ page: 1, piece: "P1", payloads: ["https://a.com/"], undecoded: 1 }, checks).map((r) => r.status)).toEqual(["ok", "illegible"]);
    expect(rowsForPage({ page: 2, piece: "P2", payloads: [], undecoded: 0 }, checks)[0]?.status).toBe("no_qr");
  });

  it("una imagen sin QR lo dice con «imagen» y conserva la marca", () => {
    const [row] = rowsForPage({ page: 1, piece: "foto.png", payloads: [], undecoded: 0, image: true }, new Map());
    expect(row).toMatchObject({ status: "no_qr", image: true, detail: "No se detectó ningún QR en la imagen" });
  });

  it("resume sin contar las páginas sin QR", () => {
    const rows = [
      ...rowsForPage({ page: 1, piece: "a", payloads: ["x"], undecoded: 0 }, new Map([["x", { status: "broken" as const }]])),
      ...rowsForPage({ page: 2, piece: "b", payloads: [], undecoded: 0 }, new Map()),
    ];
    expect(summarize(rows, 2)).toEqual({ totalPages: 2, totalQr: 1, ok: 0, errors: 1, brokenLinks: 1 });
  });

  it("el CSV lleva BOM, escapa comas y neutraliza fórmulas", () => {
    const csv = auditCsv([{ piece: '=cmd,"x"', page: 1, url: "", status: "no_qr" }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=cmd,""x"""`);
  });

  it("neutraliza también +, -, @ y tabulador al inicio de una celda", () => {
    const csv = auditCsv([{ piece: "+1", page: 1, url: "-2", status: "no_qr", detail: "@SUM(A1)", finalUrl: "\tx" }]);
    const line = csv.split("\r\n")[1] ?? "";
    expect(line.startsWith("'+1,1,'-2,")).toBe(true);
    expect(line).toContain(",'\tx,");
    expect(line.endsWith(",'@SUM(A1)")).toBe(true);
  });
});
