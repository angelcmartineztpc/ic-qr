import { FIELD_LABELS } from "@/services/qr-produccion/validation/messages.es.ts";
import type { FieldKey } from "@/types/index.ts";

export const TEMPLATE_FILE_NAME = "plantilla-importacion-piezas.xlsx";
export const TEMPLATE_SHEET = "Piezas";
export const INSTRUCTIONS_SHEET = "Instrucciones";

/** Qué lleva cada columna: lo que explica la hoja «Instrucciones» y la nota de cada cabecera. */
const COLUMNS: ReadonlyArray<{ field: FieldKey; required: boolean; what: string; example: string }> = [
  { field: "area", required: true, what: "Restaurante, bar o zona donde va la placa.", example: "Ejemplo - Restaurante Tropical" },
  { field: "estacion", required: false, what: "Estación o punto de servicio. Puede quedar vacía.", example: "Terraza" },
  { field: "mesa", required: true, what: "Número o nombre de la mesa. Cada Área + Mesa es una pieza.", example: "1" },
  { field: "subgrupo", required: false, what: "Agrupación interna de mesas. Puede quedar vacía.", example: "Vista al mar" },
  { field: "concepto", required: false, what: "Concepto del menú. Puede quedar vacío.", example: "Alimentos" },
  { field: "menuUrl", required: true, what: "Dirección completa del menú, con https://.", example: "https://ejemplo.com/menu" },
  { field: "qrUrl", required: false, what: "Solo si ya tienes un QR para esa pieza: se usa tal cual y no se genera otro. Si lo dejas vacío, se genera uno nuevo.", example: "" },
];

/** Dos filas de ejemplo, reconocibles por «Ejemplo» en el Área, para que se borren antes de importar. */
const EXAMPLES: string[][] = [
  ["Ejemplo - Restaurante Tropical", "Terraza", "1", "Vista al mar", "Alimentos", "https://ejemplo.com/menu", ""],
  ["Ejemplo - Restaurante Tropical", "Terraza", "2", "Vista al mar", "Alimentos", "https://ejemplo.com/menu", ""],
];

const NOTES: string[][] = [
  ["Cómo llenar la hoja", ""],
  ["Una fila = una pieza (una placa con su QR). La primera fila son los títulos: no los cambies de lugar.", ""],
  ["Borra las dos filas de ejemplo antes de importar; si no, se rechazan como filas de ejemplo.", ""],
  ["Las columnas pueden ir en otro orden y con otros nombres parecidos («No. Mesa», «Link del menú (URL)»): la importación las reconoce.", ""],
  ["Límites: 10 MB y 5,000 filas por archivo. También se admite .csv (separado por coma, punto y coma o tabulador).", ""],
];

export interface TemplateContent {
  piecesName: string;
  headers: string[];
  /** Nota de cada cabecera, en el mismo orden. */
  headerNotes: string[];
  examples: string[][];
  piecesWidths: number[];
  guideName: string;
  guideRows: string[][];
  guideWidths: number[];
}

/** Contenido de la plantilla (sin SheetJS: el libro se escribe en la función, ver `writeTemplate`). */
export function templateContent(): TemplateContent {
  return {
    piecesName: TEMPLATE_SHEET,
    headers: COLUMNS.map((c) => FIELD_LABELS[c.field]),
    headerNotes: COLUMNS.map((c) => `${c.required ? "Obligatoria" : "Opcional"}. ${c.what}`),
    examples: EXAMPLES,
    piecesWidths: [30, 18, 10, 18, 18, 38, 38],
    guideName: INSTRUCTIONS_SHEET,
    guideRows: [
      ["Columna", "¿Obligatoria?", "Qué poner", "Ejemplo"],
      ...COLUMNS.map((c) => [FIELD_LABELS[c.field], c.required ? "Sí" : "No", c.what, c.example]),
      [],
      ...NOTES,
    ],
    guideWidths: [18, 14, 70, 32],
  };
}
