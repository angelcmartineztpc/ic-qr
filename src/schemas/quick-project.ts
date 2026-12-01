import { z } from "zod";

import { QrStyleSchema } from "./qr-style";

/** QR rápido guardado en Proyectos: una entrada de la biblioteca con el mismo envoltorio (`project`) que un proyecto de placas. */
export const QUICK_FILE_FORMAT = "qr-quick-project";
export const QUICK_SCHEMA_VERSION = 1;

const text = (max: number) => z.string().max(max);

export const QuickDataSchema = z.strictObject({
  type: z.enum(["url", "wifi", "vcard", "whatsapp", "email", "text"]),
  url: text(2000),
  wifi: z.strictObject({ ssid: text(200), password: text(200), encryption: z.enum(["WPA", "WEP", "nopass"]), hidden: z.boolean() }),
  vcard: z.strictObject({ firstName: text(200), lastName: text(200), organization: text(200), title: text(200), phone: text(60), email: text(200), website: text(500) }),
  whatsapp: z.strictObject({ phone: text(60), message: text(2000) }),
  email: z.strictObject({ to: text(200), subject: text(300), body: text(2000) }),
  text: text(4000),
});

export const QuickProjectFileSchema = z.strictObject({
  format: z.literal(QUICK_FILE_FORMAT),
  schemaVersion: z.literal(QUICK_SCHEMA_VERSION),
  exportedAt: z.iso.datetime({ offset: true }),
  project: z.strictObject({ projectId: z.string().regex(/^[A-Za-z0-9-]{1,64}$/), name: z.string().trim().min(1).max(200) }),
  quick: z.strictObject({ data: QuickDataSchema, style: QrStyleSchema }),
});

export type QuickProjectFile = z.output<typeof QuickProjectFileSchema>;
