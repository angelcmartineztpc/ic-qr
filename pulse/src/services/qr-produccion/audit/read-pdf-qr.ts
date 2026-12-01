import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import type { PageRead } from "./models.ts";

const ZOOM = 3; // 216 dpi: suficiente para QR impresos
const RETRY_ZOOM = 5; // segundo intento para QR difíciles
export const MAX_SIDE_PX = 6000; // piezas de gran formato
const QUIET_ZONE_PX = 120;
/** jsqr devuelve un QR por pasada: se tapa el encontrado y se busca otro, hasta este tope. */
const MAX_SYMBOLS = 32;

/** Raster RGBA (ImageData no existe en Node). */
export interface Raster {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

type JsQr = typeof import("jsqr").default;
let jsqr: Promise<JsQr> | undefined;
/** Decodificador en JS puro (D2: zxing-wasm exigiría `'wasm-unsafe-eval'` en la CSP). Se carga solo al auditar. */
const loadJsQr = (): Promise<JsQr> => (jsqr ??= import("jsqr").then((m) => m.default));

async function renderPage(pdf: PDFDocumentProxy, page: PDFPageProxy, zoom: number): Promise<Raster> {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(zoom, MAX_SIDE_PX / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });
  const width = Math.ceil(viewport.width);
  const height = Math.ceil(viewport.height);
  const factory = pdf.canvasFactory as { create(w: number, h: number): { canvas: unknown; context: CanvasRenderingContext2D }; destroy(c: unknown): void };
  const target = factory.create(width, height);
  try {
    target.context.fillStyle = "#fff"; // los PDF con fondo transparente se leerían sobre negro
    target.context.fillRect(0, 0, width, height);
    await page.render({ canvas: target.canvas as HTMLCanvasElement, canvasContext: target.context, viewport }).promise;
    const image = target.context.getImageData(0, 0, width, height);
    return { data: image.data, width, height };
  } finally {
    factory.destroy(target);
  }
}

/** Añade zona silenciosa blanca: ayuda cuando el diseño deja el QR pegado al borde. */
function withQuietZone(src: Raster): Raster {
  const width = src.width + 2 * QUIET_ZONE_PX;
  const height = src.height + 2 * QUIET_ZONE_PX;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < src.height; y++) {
    data.set(src.data.subarray(y * src.width * 4, (y + 1) * src.width * 4), ((y + QUIET_ZONE_PX) * width + QUIET_ZONE_PX) * 4);
  }
  return { data, width, height };
}

/** Pinta de blanco el rectángulo que contiene los puntos (con margen), para que jsqr busque el siguiente QR. */
function blank(image: Raster, points: readonly { x: number; y: number }[]): void {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const pad = (Math.max(...xs) - Math.min(...xs)) * 0.15;
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad));
  const x1 = Math.min(image.width, Math.ceil(Math.max(...xs) + pad));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - pad));
  const y1 = Math.min(image.height, Math.ceil(Math.max(...ys) + pad));
  for (let y = y0; y < y1; y++) image.data.fill(255, (y * image.width + x0) * 4, (y * image.width + x1) * 4);
}

/**
 * Contenidos decodificados con la imagen tal cual y, si no hay nada, con zona silenciosa. jsqr no informa de QR
 * «detectados pero ilegibles» (zxing sí): `undecoded` queda en 0 y una página con un QR dañado sale como «sin QR».
 */
export async function decode(raster: Raster): Promise<{ found: string[]; undecoded: number }> {
  const read = await loadJsQr();
  const found = new Set<string>();
  for (const source of [raster, withQuietZone(raster)]) {
    const image = { ...source, data: new Uint8ClampedArray(source.data) }; // copia: `blank` la modifica
    for (let i = 0; i < MAX_SYMBOLS; i++) {
      const code = read(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
      if (!code) break;
      if (code.data) found.add(code.data);
      const { topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner } = code.location;
      blank(image, [topLeftCorner, topRightCorner, bottomLeftCorner, bottomRightCorner]);
    }
    if (found.size > 0) break;
  }
  return { found: [...found], undecoded: 0 };
}

async function pieceName(page: PDFPageProxy, label: string | undefined, index: number): Promise<string> {
  if (label) return label;
  const { items } = await page.getTextContent();
  for (const item of items) {
    const line = "str" in item ? item.str.trim() : "";
    if (line.length >= 3) return line.slice(0, 60);
  }
  return `Página ${index + 1}`;
}

/** Lee los QR de la página `index` (0-based); reintenta a mayor resolución si no hay nada. */
export async function readPage(pdf: PDFDocumentProxy, index: number, labels: readonly string[] | null, makeThumb?: (raster: Raster) => string): Promise<PageRead> {
  const page = await pdf.getPage(index + 1);
  try {
    const raster = await renderPage(pdf, page, ZOOM);
    let result = await decode(raster);
    if (result.found.length === 0) result = await decode(await renderPage(pdf, page, RETRY_ZOOM));
    return { page: index + 1, piece: await pieceName(page, labels?.[index], index), payloads: result.found, undecoded: result.undecoded, ...(makeThumb ? { thumb: makeThumb(raster) } : {}) };
  } finally {
    page.cleanup();
  }
}

export interface ReadPdfOptions {
  signal?: AbortSignal;
  /** Se llama tras cada página, en orden. */
  onPage: (read: PageRead, done: number, total: number) => void | Promise<void>;
}

export async function readPdfQrs(pdf: PDFDocumentProxy, { signal, onPage }: ReadPdfOptions): Promise<void> {
  const total = pdf.numPages;
  const labels = await pdf.getPageLabels();
  for (let i = 0; i < total; i++) {
    signal?.throwIfAborted();
    await onPage(await readPage(pdf, i, labels), i + 1, total);
  }
}
