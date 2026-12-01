import { z } from "zod";

import { PROJECT_FILE_MAX_BYTES, ProjectFileSchema } from "@/schemas/project";
import { QUICK_FILE_FORMAT, QuickProjectFileSchema } from "@/schemas/quick-project";
import { HttpError, getLimits, withApiGuards } from "@/server/http";
import { getProjectLibrary } from "@/server/projects";
import { isProjectId, ProjectConflictError } from "@/server/projects/library";

type Ctx = RouteContext<"/api/projects/[id]">;
const NO_STORE = { "Cache-Control": "no-store" };
const RenameSchema = z.object({ name: z.string().trim().min(1).max(200) });

async function idOf(ctx: { route: Ctx }): Promise<string> {
  const { id } = await ctx.route.params;
  if (!isProjectId(id)) throw new HttpError(404, "NOT_FOUND", "Este proyecto no existe");
  return id;
}

/** GET /api/projects/{id} — el archivo .qrproj; la revisión va en la cabecera `X-Project-Revision`. */
export const GET = withApiGuards<Ctx>(
  async (ctx) => {
    const found = await getProjectLibrary().get(await idOf(ctx));
    if (!found) throw new HttpError(404, "NOT_FOUND", "Este proyecto ya no existe");
    return new Response(found.text, { headers: { ...NO_STORE, "Content-Type": "application/json", "X-Project-Revision": String(found.summary.revision) } });
  },
  () => ({ rateLimit: getLimits().links }),
);

/**
 * PUT /api/projects/{id}?rev=N — guarda el .qrproj. `rev` es la revisión que la persona tenía abierta: si otra
 * persona guardó después → 409 con el estado actual. `?overwrite=1` pisa a propósito.
 */
export const PUT = withApiGuards<Ctx>(
  async (ctx) => {
    const id = await idOf(ctx);
    const body = await ctx.readJson();
    // Un QR rápido guardado comparte la biblioteca con los proyectos de placas; el formato dice cuál es.
    const isQuick = typeof body === "object" && body !== null && (body as { format?: unknown }).format === QUICK_FILE_FORMAT;
    const parsed = isQuick ? QuickProjectFileSchema.safeParse(body) : ProjectFileSchema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, "VALIDATION_FAILED", "El archivo de proyecto no es válido", parsed.error.issues.slice(0, 5).map((i) => ({ path: i.path.join("."), message: i.message })));
    const file = parsed.data;
    const { project } = file;
    const pieces = "quick" in file ? 1 : file.project.order.length;
    if (project.projectId !== id) throw new HttpError(400, "VALIDATION_FAILED", "El proyecto no corresponde a esa dirección");
    const url = new URL(ctx.request.url);
    const rev = url.searchParams.get("rev");
    try {
      const summary = await getProjectLibrary().save(id, JSON.stringify(file), { name: project.name, pieces, ...(isQuick ? { kind: "quick" as const } : {}) }, {
        ...(rev !== null && Number.isInteger(Number(rev)) ? { expectedRevision: Number(rev) } : {}),
        overwrite: url.searchParams.get("overwrite") === "1",
      });
      return Response.json(summary, { headers: NO_STORE });
    } catch (error) {
      if (error instanceof ProjectConflictError) throw new HttpError(409, "CONFLICT", error.message, error.current);
      throw error;
    }
  },
  () => ({ contentTypes: ["application/json"], rateLimit: getLimits().links, maxBody: PROJECT_FILE_MAX_BYTES }),
);

/** PATCH /api/projects/{id} — { name }: renombra para todo el equipo. */
export const PATCH = withApiGuards<Ctx>(
  async (ctx) => {
    const id = await idOf(ctx);
    const parsed = RenameSchema.safeParse(await ctx.readJson());
    if (!parsed.success) throw new HttpError(400, "VALIDATION_FAILED", "El nombre debe tener entre 1 y 200 caracteres");
    const summary = await getProjectLibrary().rename(id, parsed.data.name, (text, name) => {
      const file = JSON.parse(text) as { project: { name: string } };
      file.project.name = name;
      return JSON.stringify(file);
    });
    if (!summary) throw new HttpError(404, "NOT_FOUND", "Este proyecto ya no existe");
    return Response.json(summary, { headers: NO_STORE });
  },
  () => ({ contentTypes: ["application/json"], rateLimit: getLimits().links }),
);

/** DELETE /api/projects/{id} — lo borra para todo el equipo. */
export const DELETE = withApiGuards<Ctx>(
  async (ctx) => {
    if (!(await getProjectLibrary().remove(await idOf(ctx)))) throw new HttpError(404, "NOT_FOUND", "Este proyecto ya no existe");
    return new Response(null, { status: 204, headers: NO_STORE });
  },
  () => ({ rateLimit: getLimits().links }),
);
