import { describe, expect, it } from "vitest";

import { countByScope, filterScope, groupByRecency, parseScope, parseView, projectLabel, toggleId, rangeIds } from "./view";

describe("vistas de proyectos", () => {
  it("un valor desconocido cae a la cuadrícula", () => {
    expect(parseView("table")).toBe("table");
    expect(parseView("<script>")).toBe("grid");
    expect(parseView(null)).toBe("grid");
    expect(parseView(undefined)).toBe("grid");
  });

  it("un proyecto sin nombre se llama «Proyecto sin nombre»", () => {
    expect(projectLabel({ name: "" })).toBe("Proyecto sin nombre");
    expect(projectLabel({ name: "MPS" })).toBe("MPS");
  });
});

describe("groupByRecency", () => {
  const now = new Date("2026-11-28T15:00:00").getTime();
  const at = (iso: string) => ({ updatedAt: new Date(iso).toISOString(), name: iso });

  it("agrupa por día natural y omite grupos vacíos", () => {
    const groups = groupByRecency([at("2026-11-28T08:00:00"), at("2026-11-27T23:59:00"), at("2026-11-22T10:00:00"), at("2026-11-02T10:00:00"), at("2026-01-02T10:00:00")], now);
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([["Hoy", 1], ["Esta semana", 2], ["Este mes", 1], ["Anteriores", 1]]);
    expect(groupByRecency([at("2026-01-02T10:00:00")], now).map((g) => g.key)).toEqual(["older"]);
    expect(groupByRecency([], now)).toEqual([]);
  });

  it("conserva el orden de entrada dentro de cada grupo", () => {
    const [week] = groupByRecency([at("2026-11-27T10:00:00"), at("2026-11-25T10:00:00")], now);
    expect(week?.items.map((x) => x.name)).toEqual(["2026-11-27T10:00:00", "2026-11-25T10:00:00"]);
  });
});

describe("ubicaciones y selección", () => {
  const now = new Date("2026-11-28T12:00:00Z").getTime();
  const list = [
    { id: "a", updatedAt: "2026-11-27T12:00:00Z" },
    { id: "b", updatedAt: "2026-10-30T12:00:00Z" },
    { id: "c", updatedAt: "2026-06-01T12:00:00Z" },
  ];

  it("un valor desconocido de ubicación cae a «todos»", () => {
    expect(parseScope("recent")).toBe("recent");
    expect(parseScope("x")).toBe("all");
    expect(parseScope(null)).toBe("all");
  });

  it("filtra por recientes (30 días) y por el abierto", () => {
    expect(filterScope(list, "all", now, null).map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(filterScope(list, "recent", now, null).map((p) => p.id)).toEqual(["a", "b"]);
    expect(filterScope(list, "open", now, "c").map((p) => p.id)).toEqual(["c"]);
    expect(filterScope(list, "open", now, null)).toEqual([]);
  });

  it("cuenta cada ubicación", () => {
    expect(countByScope(list, now, "a")).toEqual({ all: 3, recent: 2, open: 1 });
    expect(countByScope([], now, null)).toEqual({ all: 0, recent: 0, open: 0 });
  });

  it("alterna un id sin mutar el conjunto original", () => {
    const empty = new Set<string>();
    const one = toggleId(empty, "a");
    expect([...one]).toEqual(["a"]);
    expect(empty.size).toBe(0);
    expect(toggleId(one, "a").size).toBe(0);
  });
});

describe("rangeIds (Shift + clic)", () => {
  const order = ["a", "b", "c", "d", "e"];
  it("incluye ambos extremos y sirve en cualquier sentido", () => {
    expect(rangeIds(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(rangeIds(order, "d", "b")).toEqual(["b", "c", "d"]);
    expect(rangeIds(order, "c", "c")).toEqual(["c"]);
  });
  it("devuelve vacío si algún extremo no está a la vista", () => {
    expect(rangeIds(order, "a", "z")).toEqual([]);
    expect(rangeIds(order, "z", "a")).toEqual([]);
    expect(rangeIds([], "a", "b")).toEqual([]);
  });
});

