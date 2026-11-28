import type { FieldKey } from "@/types/index.ts";

/**
 * Filas de ejemplo de la plantilla de importación («Ejemplo - Restaurante Tropical», https://ejemplo.com/menu).
 * Se detectan para que no entren como piezas reales: llevan el texto de relleno en el Área o un link de `ejemplo.com`.
 * Es deliberadamente estricto: «Ejemplo Gourmet» o `restaurante-ejemplo.com` son datos reales y no se tocan.
 */
const PLACEHOLDER_AREA = /^ejemplo\s*[-–—:]/iu;
const PLACEHOLDER_HOST = /(^|\.)ejemplo\.(com|org|net)$/;

export type ExampleReason = "area" | "menuUrl";

/** Por qué una fila es de ejemplo (o null si parece real). Recibe el texto ya leído de las celdas. */
export function exampleRowReason(raw: Partial<Record<FieldKey, string>>): ExampleReason | null {
  if (PLACEHOLDER_AREA.test((raw.area ?? "").trim())) return "area";
  const host = URL.parse((raw.menuUrl ?? "").trim())?.hostname.toLowerCase();
  return host !== undefined && PLACEHOLDER_HOST.test(host) ? "menuUrl" : null;
}

export const EXAMPLE_ROW_LABEL = "Fila de ejemplo";
export const EXAMPLE_ROW_MESSAGE = "Es una fila de ejemplo de la plantilla («Ejemplo - …» o un link de ejemplo.com). Reemplázala por tu información real o bórrala del archivo";
