import { TemplateSchema } from "@/services/qr-produccion/schemas/template.ts";
import type { Template } from "@/types/index.ts";

import { customTemplate } from "./custom-template/template.ts";
import { restaurantDefault } from "./restaurant-default/template.ts";
import { tropicalTable } from "./tropical-table/template.ts";

/** Registro de plantillas: se validan al cargar el módulo (una plantilla inválida rompe el build y los tests). */
const DEFINITIONS = [tropicalTable, restaurantDefault, customTemplate];

export const TEMPLATES: ReadonlyMap<string, Template> = new Map(
  DEFINITIONS.map((definition) => {
    const template = TemplateSchema.parse(definition);
    return [template.id, template] as const;
  }),
);

export const DEFAULT_TEMPLATE_ID = "tropical-table";

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.get(id);
}

export function listTemplates(): Template[] {
  return [...TEMPLATES.values()];
}
