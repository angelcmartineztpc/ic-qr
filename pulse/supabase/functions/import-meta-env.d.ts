// Solo para `deno check`: el código compartido con la app (`publicEnv()`) lee `import.meta.env`, que en Deno no
// existe y vale undefined. tsc no carga este archivo (ya tiene el tipo de vite/client).
interface ImportMeta {
  readonly env?: Record<string, unknown>;
}
