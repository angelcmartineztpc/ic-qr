import { describe, expect, it } from "vitest";

import type { ProjectSummary } from "@/services/qr-produccion/state/remote-persistence";

import { applyView, countByScope, groupByRecency, parseScope, parseSort, parseView, piecesLabel, sizeLabel, filterScope, toggleId, timeAgo, rangeIds } from "./project-library";

const p = (nombre: string, piezas: number, esMio: boolean, updatedAt: string): ProjectSummary => ({ id: nombre, nombre, piezas, esMio, updatedAt });
const list = [p("MPPC - QR Albercas", 1557, true, "2026-11-24T10:00:00Z"), p("BP - Actualizado", 187, true, "2026-11-24T09:00:00Z"), p("MPS", 123, false, "2026-11-18T10:00:00Z"), p("Álamo", 5, false, "2026-11-01T10:00:00Z")];
const view = { query: "", scope: "all", sort: "recent" } as const;

describe("applyView", () => {
  it("ordena por fecha, nombre y piezas", () => {
    expect(applyView(list, view).map((x) => x.nombre)).toEqual(["MPPC - QR Albercas", "BP - Actualizado", "MPS", "Álamo"]);
    expect(applyView(list, { ...view, sort: "name" })[0]?.nombre).toBe("Álamo");
    expect(applyView(list, { ...view, sort: "pieces" })[0]?.piezas).toBe(1557);
  });
  it("filtra por propietario", () => {
    expect(applyView(list, { ...view, scope: "mine" })).toHaveLength(2);
    expect(applyView(list, { ...view, scope: "team" }).map((x) => x.nombre)).toEqual(["MPS", "Álamo"]);
  });
  it("busca sin acentos ni mayúsculas, y devuelve vacío si nada coincide", () => {
    expect(applyView(list, { ...view, query: "alamo" }).map((x) => x.nombre)).toEqual(["Álamo"]);
    expect(applyView(list, { ...view, query: "  albercas " })).toHaveLength(1);
    expect(applyView(list, { ...view, query: "zzz" })).toEqual([]);
  });
  it("no modifica la lista original", () => {
    const copy = [...list];
    applyView(list, { ...view, sort: "name" });
    expect(list).toEqual(copy);
  });
});

describe("filterScope / toggleId", () => {
  const now = new Date("2026-11-28T10:00:00Z").getTime();
  it("«recent» deja lo actualizado en los últimos 30 días (el borde entra)", () => {
    const edge = p("borde", 1, true, new Date(now - 30 * 24 * 60 * 60_000).toISOString());
    const old = p("viejo", 1, true, new Date(now - 30 * 24 * 60 * 60_000 - 1).toISOString());
    expect(filterScope([edge, old, ...list], "recent", now).map((x) => x.nombre)).toEqual(["borde", "MPPC - QR Albercas", "BP - Actualizado", "MPS", "Álamo"]);
    expect(filterScope([old], "recent", now)).toEqual([]);
  });
  it("filtra por propietario y devuelve copia", () => {
    expect(filterScope(list, "mine", now)).toHaveLength(2);
    expect(filterScope(list, "team", now).map((x) => x.nombre)).toEqual(["MPS", "Álamo"]);
    expect(filterScope(list, "all", now)).not.toBe(list);
  });
  it("applyView aplica «recent» con el reloj dado", () => {
    expect(applyView(list, { ...view, scope: "recent", now: new Date("2027-01-15T00:00:00Z").getTime() })).toEqual([]);
  });
  it("toggleId alterna sin mutar el conjunto anterior", () => {
    const empty = new Set<string>();
    const one = toggleId(empty, "a");
    expect([...one]).toEqual(["a"]);
    expect(empty.size).toBe(0);
    expect(toggleId(one, "a").size).toBe(0);
  });
});

describe("timeAgo / piecesLabel", () => {
  const now = new Date("2026-11-28T10:00:00Z").getTime();
  it("expresa la antigüedad en español", () => {
    expect(timeAgo("2026-11-28T09:59:50Z", now)).toBe("justo ahora");
    expect(timeAgo("2026-11-28T09:55:00Z", now)).toBe("hace 5 min");
    expect(timeAgo("2026-11-28T08:00:00Z", now)).toBe("hace 2 horas");
    expect(timeAgo("2026-11-27T09:00:00Z", now)).toBe("hace 1 día");
    expect(timeAgo("2026-11-24T10:00:00Z", now)).toBe("hace 4 días");
    expect(timeAgo("2026-08-28T10:00:00Z", now)).toBe("hace 3 meses");
  });
  it("un QR rápido guardado se cuenta como «QR rápido», no como piezas", () => {
    expect(sizeLabel({ piezas: 1, tipo: "rapido" })).toBe("QR rápido");
    expect(sizeLabel({ piezas: 1 })).toBe("1 pieza");
  });

  it("singular y plural de piezas", () => {
    expect(piecesLabel(1)).toBe("1 pieza");
    expect(piecesLabel(1557)).toMatch(/^1.557 piezas$|^1,557 piezas$|^1557 piezas$/);
  });
});

describe("vistas y URL", () => {
  it("valores desconocidos caen al valor por defecto", () => {
    expect(parseScope("team")).toBe("team");
    expect(parseScope("recent")).toBe("recent");
    expect(parseScope("<script>")).toBe("all");
    expect(parseSort(null)).toBe("recent");
    expect(parseView("table")).toBe("table");
    expect(parseView("x")).toBe("grid");
    expect(parseView(undefined)).toBe("grid");
  });

  it("cuenta por propietario", () => {
    const now = new Date("2026-11-28T10:00:00Z").getTime();
    expect(countByScope(list, now)).toEqual({ all: 4, recent: 4, mine: 2, team: 2 });
    expect(countByScope([], now)).toEqual({ all: 0, recent: 0, mine: 0, team: 0 });
  });
});

describe("groupByRecency", () => {
  const now = new Date("2026-11-28T15:00:00").getTime();
  const at = (iso: string) => p(iso, 1, true, new Date(iso).toISOString());

  it("agrupa por día natural y omite grupos vacíos", () => {
    const groups = groupByRecency([at("2026-11-28T08:00:00"), at("2026-11-27T23:59:00"), at("2026-11-22T10:00:00"), at("2026-11-02T10:00:00"), at("2026-01-02T10:00:00")], now);
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([["Hoy", 1], ["Esta semana", 2], ["Este mes", 1], ["Anteriores", 1]]);
    expect(groupByRecency([at("2026-01-02T10:00:00")], now).map((g) => g.key)).toEqual(["older"]);
    expect(groupByRecency([], now)).toEqual([]);
  });

  it("conserva el orden de entrada dentro de cada grupo", () => {
    const [week] = groupByRecency([at("2026-11-27T10:00:00"), at("2026-11-25T10:00:00")], now);
    expect(week?.items.map((x) => x.nombre)).toEqual(["2026-11-27T10:00:00", "2026-11-25T10:00:00"]);
  });
});

describe("rangeIds", () => {
  const order = ["a", "b", "c", "d", "e"];
  it("incluye ambos extremos y sirve en cualquier sentido", () => {
    expect(rangeIds(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(rangeIds(order, "d", "b")).toEqual(["b", "c", "d"]);
    expect(rangeIds(order, "c", "c")).toEqual(["c"]);
  });
  it("devuelve [] si falta alguno", () => {
    expect(rangeIds(order, "x", "b")).toEqual([]);
    expect(rangeIds(order, "b", "x")).toEqual([]);
  });
});
