import type { PageRead } from "./models.ts";
import { MAX_SIDE_PX, decode, type Raster } from "./read-pdf-qr.ts";

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif";
export const isImageFile = (f: File): boolean => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(f.name);

export class ImageOpenError extends Error {}

/** Solo navegador: imagen → raster RGBA, reducida si supera el lado máximo. */
export async function fileToRaster(file: File): Promise<Raster> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageOpenError(`No se pudo abrir «${file.name}». Puede estar dañada o no ser una imagen.`);
  }
  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const context = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true });
  if (!context) throw new ImageOpenError("Tu navegador no permite leer imágenes.");
  context.fillStyle = "#fff"; // los PNG transparentes se leerían sobre negro
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return context.getImageData(0, 0, width, height);
}

export async function readImage(file: File, index: number, makeThumb?: (raster: Raster) => string): Promise<PageRead> {
  const raster = await fileToRaster(file);
  const { found, undecoded } = await decode(raster);
  return { page: index + 1, piece: file.name, payloads: found, undecoded, image: true, ...(makeThumb ? { thumb: makeThumb(raster) } : {}) };
}
