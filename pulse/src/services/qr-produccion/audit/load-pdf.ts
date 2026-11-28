import type * as PdfJs from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";

/** Tope antes de leer el archivo en memoria: un PDF de producción pesa decenas de MB, no cientos. */
export const MAX_PDF_BYTES = 150 * 1024 * 1024;

let ready: Promise<typeof PdfJs> | undefined;

/** Solo navegador y solo en la auditoría. El worker sale del propio origen (la CSP de PULSE no permite CDN). */
function setup(): Promise<typeof PdfJs> {
  ready ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return pdfjs;
  });
  return ready;
}

export class PdfOpenError extends Error {}

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  if (file.size > MAX_PDF_BYTES) throw new PdfOpenError(`El PDF pesa más de ${MAX_PDF_BYTES / 1024 / 1024} MB. Divídelo en partes más pequeñas.`);
  if (file.size === 0) throw new PdfOpenError("El archivo está vacío.");
  const pdfjs = await setup();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    return await task.promise;
  } catch (error) {
    void task.destroy();
    const name = (error as { name?: string }).name;
    throw new PdfOpenError(name === "PasswordException" ? "El PDF está protegido con contraseña." : "No se pudo abrir el archivo. Puede estar dañado o no ser un PDF.");
  }
}
