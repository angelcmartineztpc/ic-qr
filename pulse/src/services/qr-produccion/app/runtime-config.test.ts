import { describe, expect, it } from "vitest";

import { publicEnv } from "./runtime-config.ts";

describe("publicEnv", () => {
  it("el runtime pisa al build, sin claves fuera de la allowlist ni valores vacíos", () => {
    const env = publicEnv(
      { VITE_QR_DOMAIN: "https://qr.palace.com", VITE_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "secreto" },
      { VITE_QR_DOMAIN: "http://local", VITE_SUPABASE_URL: "http://127.0.0.1:54321", OTRA: "x" },
    );
    expect(env).toEqual({ VITE_QR_DOMAIN: "https://qr.palace.com", VITE_SUPABASE_URL: "http://127.0.0.1:54321" });
  });

  it("sin runtime ni build devuelve un objeto vacío", () => {
    expect(publicEnv(undefined, undefined)).toEqual({});
  });
});
