/**
 * Configuración pública (guía PULSE §8.6). En producción la escribe el contenedor en `/runtime-config.js` al
 * arrancar, con una allowlist de cinco variables; en desarrollo y pruebas cae a `import.meta.env`.
 * Código nuevo lee configuración con `publicEnv()`, nunca con `import.meta.env` directo.
 */
const KEYS = ["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_SUPABASE_PUBLISHABLE_KEY", "VITE_QR_DOMAIN", "VITE_QR_FUNCTIONS_URL"] as const;
export type PublicEnvKey = (typeof KEYS)[number];
export type PublicEnv = Partial<Record<PublicEnvKey, string>>;

declare global {
  // ponytail: nombre del global supuesto; al fusionar, PULSE conserva su propio runtime-config.ts (ver PULSE_INTEGRATION.md).
  interface Window { __PULSE_RUNTIME_CONFIG__?: Record<string, unknown> }
}

/** Solo las claves permitidas y con texto: un valor vacío del runtime no pisa al del build. */
function pick(source: Record<string, unknown> | undefined): PublicEnv {
  const out: PublicEnv = {};
  for (const key of KEYS) {
    const value = source?.[key];
    if (typeof value === "string" && value !== "") out[key] = value;
  }
  return out;
}

export function publicEnv(
  runtime: Record<string, unknown> | undefined = typeof window === "undefined" ? undefined : window.__PULSE_RUNTIME_CONFIG__,
  // `import.meta.env` literal: Vite y vitest solo lo sustituyen (y `vi.stubEnv` solo lo ve) escrito así. En Deno (código
  // compartido con las Edge Functions) vale undefined; su tipo lo declara supabase/functions/import-meta-env.d.ts.
  build: Record<string, unknown> | undefined = import.meta.env as Record<string, unknown> | undefined,
): PublicEnv {
  return { ...pick(build), ...pick(runtime) };
}
