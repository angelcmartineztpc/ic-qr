import { functionUrl, postJson } from "./api-client.ts";

export interface UniversalQrSaved {
  key: string;
  url: string;
  created: boolean;
}

/** Archiva saneado en el servidor (`POST qr-resolver/universal`) el SVG que se descargó; repetir no duplica. */
export const saveUniversalQr = (svg: string, kind: string, signal?: AbortSignal): Promise<UniversalQrSaved> =>
  postJson<UniversalQrSaved>(functionUrl("qr-resolver", "/universal"), { svg, kind }, signal);
