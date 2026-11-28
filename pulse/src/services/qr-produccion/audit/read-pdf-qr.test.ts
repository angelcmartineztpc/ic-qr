import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";

import type { PageRead } from "./models.ts";
import { readPdfQrs } from "./read-pdf-qr.ts";

/**
 * PDF reales del original (`tests/fixtures/audit`, raíz del repositorio; 2,6 MB). No se copian al módulo: en PULSE,
 * sin esa carpeta, la suite se omite de forma VISIBLE (skipped), no pasa en falso.
 */
const FIXTURES = new URL("../../../../../tests/fixtures/audit/", import.meta.url);
const fixture = (name: string) => readFile(fileURLToPath(new URL(name, FIXTURES)));

async function readAll(name: string): Promise<PageRead[]> {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await fixture(name)), verbosity: 0 }).promise;
  try {
    const reads: PageRead[] = [];
    await readPdfQrs(pdf as never, { onPage: (r) => void reads.push(r) });
    return reads;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

describe.skipIf(!existsSync(fileURLToPath(FIXTURES)))("readPdfQrs (jsqr)", () => {
  // Mismos resultados que el auditor Python original y que zxing: un único QR por página, siempre la misma URL.
  it.each([
    ["central.pdf", 107, "HTTPS://PULSE.THEPALACECOMPANY.COM/S/WVU7AFD3"],
    ["lobby-bar.pdf", 84, "HTTPS://PULSE.THEPALACECOMPANY.COM/S/U37XRYAP"],
  ])("lee todos los QR de %s", async (name, pages, url) => {
    const reads = await readAll(name);
    expect(reads).toHaveLength(pages);
    for (const r of reads) expect(r).toMatchObject({ payloads: [url], undecoded: 0 });
  }, 300_000);
});
