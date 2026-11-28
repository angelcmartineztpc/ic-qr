import { z } from "zod";

import { qrStorageKey } from "@/services/qr-produccion/qr/hash-input.ts";
import type { StorageProvider } from "@/types/index.ts";

import { HttpError } from "../http/errors.ts";
import { parseBody } from "../http/validate.ts";
import { StorageError } from "../storage/keys.ts";
import { sha256Hex } from "../util/sha256.ts";
import { sanitizeExternalSvg, SvgRejectedError } from "./sanitize-svg.ts";

export const UniversalQrRequestSchema = z.strictObject({
  svg: z.string().min(1).max(400 * 1024),
  /** Tipo de contenido (url, wifi…): solo informativo, viaja como metadato. */
  kind: z.string().regex(/^[a-z0-9-]{1,24}$/).default("custom"),
});

export interface UniversalQrDeps {
  storage: StorageProvider;
  keyPrefix: string;
}

export interface UniversalQrResult {
  key: string;
  url: string;
  created: boolean;
}

/**
 * POST qr-resolver/universal: guarda en el storage de los QR de producción el SVG que descarga el generador
 * universal. Se sanea antes (solo geometría: sin scripts ni referencias) y la clave es por contenido
 * (qr/v1/{sha256 del SVG}.svg) con «solo si no existe»: repetir no duplica.
 */
export async function storeUniversalQr(raw: unknown, deps: UniversalQrDeps): Promise<UniversalQrResult> {
  const { svg, kind } = parseBody(UniversalQrRequestSchema, raw, "Petición de QR no válida");
  const bytes = new TextEncoder().encode(svg);
  try {
    sanitizeExternalSvg(bytes);
  } catch (error) {
    if (error instanceof SvgRejectedError) throw new HttpError(400, "VALIDATION_FAILED", `El SVG no es válido: ${error.message}`);
    throw error;
  }

  const svgSha256 = sha256Hex(bytes);
  const key = qrStorageKey(svgSha256, deps.keyPrefix);
  try {
    const put = await deps.storage.upload(key, bytes, {
      contentType: "image/svg+xml",
      cacheControl: "public, max-age=31536000, immutable",
      contentDisposition: `inline; filename="qr-${svgSha256.slice(0, 8)}.svg"`,
      ifNoneMatch: true,
      metadata: { "svg-sha256": svgSha256, origin: "quick", kind },
    });
    return { key, url: deps.storage.getPublicUrl(key), created: put.status === "created" };
  } catch (error) {
    if (error instanceof StorageError) throw new HttpError(503, "INTERNAL", "No se pudo guardar el QR. Inténtalo de nuevo en unos segundos");
    throw error;
  }
}
