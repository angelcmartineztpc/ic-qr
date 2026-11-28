import { describe, expect, it } from "vitest";

import { applyView, timeAgo, type LibraryProject } from "./client";

const p = (name: string, pieces: number, updatedAt: string): LibraryProject => ({ id: name, name, pieces, updatedAt, revision: 1 });
const list = [p("MPPC - QR Albercas", 1557, "2026-11-24T10:00:00Z"), p("BP - Actualizado", 187, "2026-11-24T09:00:00Z"), p("Álamo", 5, "2026-11-01T10:00:00Z")];

describe("applyView", () => {
  it("ordena por fecha, nombre y piezas", () => {
    expect(applyView(list, "", "recent").map((x) => x.name)).toEqual(["MPPC - QR Albercas", "BP - Actualizado", "Álamo"]);
    expect(applyView(list, "", "name")[0]?.name).toBe("Álamo");
    expect(applyView(list, "", "pieces")[0]?.pieces).toBe(1557);
  });
  it("busca sin acentos ni mayúsculas y no toca la lista original", () => {
    expect(applyView(list, " alamo ", "recent").map((x) => x.name)).toEqual(["Álamo"]);
    expect(applyView(list, "zzz", "recent")).toEqual([]);
    expect(list[0]?.name).toBe("MPPC - QR Albercas");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-11-28T10:00:00Z").getTime();
  it("expresa la antigüedad en español", () => {
    expect(timeAgo("2026-11-28T09:59:50Z", now)).toBe("justo ahora");
    expect(timeAgo("2026-11-28T09:55:00Z", now)).toBe("hace 5 min");
    expect(timeAgo("2026-11-27T09:00:00Z", now)).toBe("hace 1 día");
    expect(timeAgo("2026-11-24T10:00:00Z", now)).toBe("hace 4 días");
    expect(timeAgo("2026-08-28T10:00:00Z", now)).toBe("hace 3 meses");
  });
});
