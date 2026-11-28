import { getLimits, withApiGuards } from "@/server/http";
import { getProjectLibrary } from "@/server/projects";

/** GET /api/projects — proyectos guardados de todo el equipo (sin sus piezas), el más reciente primero. */
export const GET = withApiGuards(
  async () => Response.json({ projects: await getProjectLibrary().list() }, { headers: { "Cache-Control": "no-store" } }),
  () => ({ rateLimit: getLimits().links }),
);
