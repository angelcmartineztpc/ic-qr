import { describe, expect, it } from "vitest";

import { DEFAULT_QR_STYLE } from "@/services/qr-produccion/schemas/qr-style.ts";
import { safeMatrixOf, universalQrSvg } from "@/services/qr-produccion/universal-qr/payload-builders.ts";

import { StorageError } from "../storage/keys.ts";
import { MemoryStorage, PUBLIC_BASE } from "../test-helpers/memory-storage.ts";
import { sha256Hex } from "../util/sha256.ts";
import { sanitizeExternalSvg } from "./sanitize-svg.ts";
import { storeUniversalQr } from "./universal.ts";

const svg = universalQrSvg(safeMatrixOf("https://example.com"), { ...DEFAULT_QR_STYLE, outline: "circle", modules: "dots" });
const deps = (storage = new MemoryStorage()) => ({ storage, keyPrefix: "" });

describe("SVG del generador universal", () => {
  it("es solo geometría y pasa el saneado del servidor", () => {
    expect(svg).not.toMatch(/<image|<text/);
    expect(() => sanitizeExternalSvg(new TextEncoder().encode(svg))).not.toThrow();
  });
});

describe("POST qr-resolver/universal", () => {
  it("guarda el SVG por contenido con la clave de los QR de producción", async () => {
    const storage = new MemoryStorage();
    const result = await storeUniversalQr({ svg, kind: "wifi" }, deps(storage));
    const sha = sha256Hex(svg);
    expect(result).toEqual({ key: `qr/v1/${sha}.svg`, url: `${PUBLIC_BASE}/qr/v1/${sha}.svg`, created: true });
    const stored = storage.objects.get(result.key);
    expect(new TextDecoder().decode(stored?.body)).toBe(svg);
    expect(stored?.metadata).toEqual({ "svg-sha256": sha, origin: "quick", kind: "wifi" });
  });

  it("respeta el prefijo de claves y usa «custom» sin tipo", async () => {
    const storage = new MemoryStorage();
    const result = await storeUniversalQr({ svg }, { storage, keyPrefix: "dev" });
    expect(result.key).toBe(`dev/qr/v1/${sha256Hex(svg)}.svg`);
    expect(storage.objects.get(result.key)?.metadata.kind).toBe("custom");
  });

  it("repetir no duplica: la segunda vez created=false y un solo objeto", async () => {
    const storage = new MemoryStorage();
    const first = await storeUniversalQr({ svg, kind: "url" }, deps(storage));
    const second = await storeUniversalQr({ svg, kind: "url" }, deps(storage));
    expect(second).toEqual({ ...first, created: false });
    expect(storage.objects.size).toBe(1);
  });

  it("rechaza un SVG con script con 400 VALIDATION_FAILED y no sube nada", async () => {
    const storage = new MemoryStorage();
    const evil = svg.replace("</svg>", "<script>alert(1)</script></svg>");
    await expect(storeUniversalQr({ svg: evil }, deps(storage))).rejects.toMatchObject({ status: 400, code: "VALIDATION_FAILED", message: expect.stringMatching(/^El SVG no es válido: /) });
    expect(storage.calls.upload).toBe(0);
  });

  it.each([
    ["svg vacío", { svg: "" }],
    ["svg de más de 400 KB", { svg: "a".repeat(400 * 1024 + 1) }],
    ["tipo con mayúsculas", { svg, kind: "WiFi" }],
    ["tipo demasiado largo", { svg, kind: "a".repeat(25) }],
    ["campos de más", { svg, extra: 1 }],
    ["sin cuerpo", null],
  ])("rechaza %s", async (_name, body) => {
    const storage = new MemoryStorage();
    await expect(storeUniversalQr(body, deps(storage))).rejects.toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
    expect(storage.calls.upload).toBe(0);
  });

  it("un fallo del storage es 503 con mensaje en español", async () => {
    const storage = new MemoryStorage();
    storage.failNext = new StorageError("unavailable", "caído");
    await expect(storeUniversalQr({ svg }, deps(storage))).rejects.toMatchObject({ status: 503, message: expect.stringMatching(/No se pudo guardar el QR/) });
  });
});
