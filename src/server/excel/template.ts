import * as XLSX from "xlsx";

import { FIELD_LABELS } from "@/lib/validation/messages.es";

export const TEMPLATE_FILE_NAME = "plantilla-importacion-piezas.xlsx";
export const TEMPLATE_SHEET = "Piezas";
export const INSTRUCTIONS_SHEET = "Instrucciones";

/** Qué lleva cada columna: lo que explica la hoja «Instrucciones» y la nota de cada cabecera. */
const COLUMNS = [
  { field: "area", required: true, what: "Restaurante, bar o zona donde va la placa.", example: "Ejemplo - Restaurante Tropical" },
  { field: "estacion", required: false, what: "Estación o punto de servicio. Puede quedar vacía.", example: "Terraza" },
  { field: "mesa", required: true, what: "Número o nombre de la mesa. Cada Área + Mesa es una pieza.", example: "1" },
  { field: "subgrupo", required: false, what: "Agrupación interna de mesas. Puede quedar vacía.", example: "Vista al mar" },
  { field: "concepto", required: false, what: "Concepto del menú. Puede quedar vacío.", example: "Alimentos" },
  { field: "menuUrl", required: true, what: "Dirección completa del menú, con https://.", example: "https://ejemplo.com/menu" },
  { field: "qrUrl", required: false, what: "Solo si ya tienes un QR para esa pieza: se usa tal cual y no se genera otro. Si lo dejas vacío, se genera uno nuevo.", example: "" },
] as const;

/** Dos filas de ejemplo, reconocibles por «Ejemplo» en el Área, para que se borren antes de importar. */
const EXAMPLES: string[][] = [
  ["Ejemplo - Restaurante Tropical", "Terraza", "1", "Vista al mar", "Alimentos", "https://ejemplo.com/menu", ""],
  ["Ejemplo - Restaurante Tropical", "Terraza", "2", "Vista al mar", "Alimentos", "https://ejemplo.com/menu", ""],
];

const NOTES: string[][] = [
  ["Cómo llenar la hoja", ""],
  ["Una fila = una pieza (una placa con su QR). La primera fila son los títulos: no los cambies de lugar.", ""],
  ["Borra las dos filas de ejemplo antes de importar; si no, se importan como piezas.", ""],
  ["Las columnas pueden ir en otro orden y con otros nombres parecidos («No. Mesa», «Link del menú (URL)»): la importación las reconoce.", ""],
  ["Límites: 10 MB y 5,000 filas por archivo. También se admite .csv (separado por coma, punto y coma o tabulador).", ""],
];

/** El libro que se descarga como plantilla: cabeceras que la importación reconoce al instante, ejemplos e instrucciones. */
export function buildImportTemplate(): Uint8Array {
  const headers = COLUMNS.map((c) => FIELD_LABELS[c.field]);
  const pieces = XLSX.utils.aoa_to_sheet([headers, ...EXAMPLES]);
  pieces["!cols"] = [{ wch: 30 }, { wch: 18 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 38 }, { wch: 38 }];
  // Una nota en cada cabecera (se ve al pasar el cursor en Excel) con lo que va ahí y si es obligatoria.
  COLUMNS.forEach((column, index) => {
    const cell = pieces[XLSX.utils.encode_cell({ r: 0, c: index })] as XLSX.CellObject | undefined;
    if (cell) cell.c = [{ a: "Plantilla", t: `${column.required ? "Obligatoria" : "Opcional"}. ${column.what}` }];
  });

  const guide = XLSX.utils.aoa_to_sheet([
    ["Columna", "¿Obligatoria?", "Qué poner", "Ejemplo"],
    ...COLUMNS.map((c) => [FIELD_LABELS[c.field], c.required ? "Sí" : "No", c.what, c.example]),
    [],
    ...NOTES,
  ]);
  guide["!cols"] = [{ wch: 18 }, { wch: 14 }, { wch: 70 }, { wch: 32 }];

  const book = XLSX.utils.book_new();
  // «Piezas» va primero: es la hoja que la importación lee.
  XLSX.utils.book_append_sheet(book, pieces, TEMPLATE_SHEET);
  XLSX.utils.book_append_sheet(book, guide, INSTRUCTIONS_SHEET);
  return new Uint8Array(XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer);
}
