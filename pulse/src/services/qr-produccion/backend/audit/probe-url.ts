import { isHttpUrl, type AuditStatus, type UrlCheck } from "@/services/qr-produccion/audit/models.ts";

import { assertAllowedUrl, resolvePublic, SafeFetchError, type ResolvedAddress, type SafeFetchDeps } from "../net/safe-fetch.ts";

const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 8;
/** Servidores que no entienden HEAD: se repite con GET. */
const HEAD_UNSUPPORTED = new Set([400, 403, 405, 406, 501]);
const USER_AGENT = "Mozilla/5.0 (compatible; QRAuditor/1.0)";

export interface ProbeRequest {
  url: URL;
  /** IP ya validada por `resolvePublic` (ver la ventana de DNS rebinding de `fetch` en supabase/README.md). */
  address: ResolvedAddress;
  method: "HEAD" | "GET";
  signal: AbortSignal;
}

export interface ProbeDeps {
  resolve: SafeFetchDeps["resolve"];
  request(req: ProbeRequest): Promise<{ status: number; location?: string }>;
  /** Solo para pruebas. */
  timeoutMs?: number;
}

class Rejected extends Error {
  constructor(
    readonly status: AuditStatus,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Petición de la sonda sobre `fetch`: sin seguir redirecciones (las sigue `probeUrl`, revalidando cada salto con la
 * política SSRF de `safe-fetch`) y sin leer el cuerpo. Solo se llama con URL ya validadas: nunca exportar suelta.
 */
export function makeProbeRequest(fetchImpl: typeof fetch = fetch): ProbeDeps["request"] {
  return async ({ url, method, signal }) => {
    const res = await fetchImpl(url.href, { method, redirect: "manual", signal, headers: { "user-agent": USER_AGENT, "accept-encoding": "identity", accept: "*/*" } });
    void res.body?.cancel(); // solo interesan el estado y las cabeceras
    const location = res.headers.get("location");
    return { status: res.status, ...(location ? { location } : {}) };
  };
}

/** Mismas reglas que `safeFetch` (nombres internos, todas las IP públicas), admitiendo además http:80: un QR puede llevarlo. */
async function checkPublic(url: URL, deps: ProbeDeps): Promise<ResolvedAddress> {
  const asHttps = new URL(url.href);
  asHttps.protocol = "https:"; // `assertAllowedUrl` solo acepta https; el esquema y el puerto ya se validaron arriba
  try {
    assertAllowedUrl(asHttps, { mode: "public" });
    return await resolvePublic(asHttps, deps);
  } catch (error) {
    if (error instanceof SafeFetchError && error.code === "unreachable") throw new Rejected("connection_error", `No existe la dirección ${url.hostname}`);
    throw new Rejected("connection_error", "La dirección no es pública y no se comprueba");
  }
}

const hostOf = (url: string): string => (URL.parse(url)?.hostname ?? "").toLowerCase().replace(/^www\./, "");

/** Abre la URL como lo haría un teléfono: sigue redirecciones (cada salto revalidado) y clasifica el resultado. Nunca lanza. */
export async function probeUrl(raw: string, deps: ProbeDeps): Promise<UrlCheck> {
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  const start = performance.now();
  const ms = () => Math.round(performance.now() - start);
  const origin = raw.trim();
  if (!isHttpUrl(origin)) return { status: "invalid_url", detail: "El QR no contiene una URL http(s)" };

  const signal = AbortSignal.timeout(timeoutMs);
  const seen = new Set([origin]);
  let current = origin;
  let method: ProbeRequest["method"] = "HEAD";
  let hops = 0;
  try {
    for (;;) {
      const url = new URL(current);
      if (url.username || url.password) throw new Rejected("invalid_url", "La URL lleva usuario y contraseña");
      if (url.port !== "" && url.port !== "80" && url.port !== "443") throw new Rejected("invalid_url", "Solo se comprueban los puertos web estándar");
      const address = await checkPublic(url, deps);
      const res = await deps.request({ url, address, method, signal });
      if (method === "HEAD" && HEAD_UNSUPPORTED.has(res.status)) {
        method = "GET";
        continue;
      }
      if (res.status >= 300 && res.status < 400 && res.location) {
        hops++;
        const next = URL.parse(res.location, current)?.href;
        if (!next || !isHttpUrl(next) || seen.has(next) || hops > MAX_REDIRECTS) {
          return { status: "redirect_error", httpStatus: res.status, responseMs: ms(), finalUrl: next ?? current, redirects: hops, detail: next && seen.has(next) ? "Bucle de redirección" : "Demasiadas redirecciones" };
        }
        seen.add(next);
        current = next;
        continue;
      }
      if (res.status >= 400) return { status: "broken", httpStatus: res.status, responseMs: ms(), finalUrl: current, redirects: hops, detail: `HTTP ${res.status}` };
      const moved = hostOf(origin) !== hostOf(current);
      return { status: moved ? "redirect" : "ok", httpStatus: res.status, responseMs: ms(), finalUrl: current, redirects: hops, ...(moved ? { detail: `Termina en ${hostOf(current)}` } : {}) };
    }
  } catch (error) {
    if (error instanceof Rejected) return { status: error.status, responseMs: ms(), detail: error.message };
    if (signal.aborted) return { status: "timeout", responseMs: ms(), detail: `Sin respuesta en ${timeoutMs / 1000} s` };
    // Sin el mensaje del runtime: puede repetir la URL completa.
    return { status: "connection_error", responseMs: ms(), detail: "Error de conexión" };
  }
}
