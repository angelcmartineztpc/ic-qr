import { describe, expect, it } from "vitest";

import { exampleRowReason } from "./example-rows.ts";

describe("exampleRowReason", () => {
  it("detecta el Área de relleno de la plantilla", () => {
    expect(exampleRowReason({ area: "Ejemplo - Restaurante Tropical", menuUrl: "https://menu.real.com/1" })).toBe("area");
    expect(exampleRowReason({ area: "  ejemplo: Bar", menuUrl: "" })).toBe("area");
    expect(exampleRowReason({ area: "EJEMPLO – Terraza" })).toBe("area");
  });

  it("detecta el link de ejemplo.com aunque el resto parezca real", () => {
    expect(exampleRowReason({ area: "Tropical", menuUrl: "https://ejemplo.com/menu" })).toBe("menuUrl");
    expect(exampleRowReason({ area: "Tropical", menuUrl: "https://menu.ejemplo.com/tropical" })).toBe("menuUrl");
    expect(exampleRowReason({ area: "Tropical", menuUrl: "https://EJEMPLO.ORG/x" })).toBe("menuUrl");
  });

  it("no toca datos reales con palabras parecidas", () => {
    expect(exampleRowReason({ area: "Ejemplo Gourmet", menuUrl: "https://menu.example.com/1" })).toBeNull();
    expect(exampleRowReason({ area: "Tropical", menuUrl: "https://menu.restaurante-ejemplo.com/tropical" })).toBeNull();
    expect(exampleRowReason({ area: "Tropical", menuUrl: "https://miejemplo.com/menu" })).toBeNull();
    expect(exampleRowReason({ area: "Tropical", menuUrl: "no es una url" })).toBeNull();
    expect(exampleRowReason({})).toBeNull();
  });
});
