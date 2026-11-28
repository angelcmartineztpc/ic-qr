import { getLimits, withApiGuards } from "@/server/http";
import { buildImportTemplate, TEMPLATE_FILE_NAME } from "@/server/excel/template";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** GET /api/import/template — la plantilla de Excel para importar piezas (cabeceras, ejemplos e instrucciones). Sin datos de nadie. */
export const GET = withApiGuards(
  async () =>
    new Response(Buffer.from(buildImportTemplate()), {
      status: 200,
      headers: { "Content-Type": XLSX_MIME, "Content-Disposition": `attachment; filename="${TEMPLATE_FILE_NAME}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    }),
  () => ({ rateLimit: getLimits().links }),
);
