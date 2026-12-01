import { QuickProjectFileSchema, QUICK_FILE_FORMAT, QUICK_SCHEMA_VERSION, type QuickProjectFile } from "@/schemas/quick-project";

/** Archivo de un QR rápido, listo para guardar en la biblioteca (`PUT /api/projects/{id}`). */
export function buildQuickFile(input: { id: string; name: string; data: QuickProjectFile["quick"]["data"]; style: QuickProjectFile["quick"]["style"]; now?: string }): string {
  const file: QuickProjectFile = {
    format: QUICK_FILE_FORMAT,
    schemaVersion: QUICK_SCHEMA_VERSION,
    exportedAt: input.now ?? new Date().toISOString(),
    project: { projectId: input.id, name: input.name.trim() },
    quick: { data: input.data, style: input.style },
  };
  return JSON.stringify(QuickProjectFileSchema.parse(file));
}

/** Lee lo que devolvió la biblioteca; null si no es un QR rápido válido (nunca lanza). */
export function parseQuickFile(text: string): QuickProjectFile | null {
  try {
    const parsed = QuickProjectFileSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
