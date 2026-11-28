// Reglas de la guía de PULSE (§3.4 y §8.8) más las propias de QR Producción (§14.1).
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "supabase/dist", "node_modules"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "no-console": ["error", { allow: ["warn", "error"] }],
      "no-alert": "error",
      "@typescript-eslint/no-explicit-any": "error",
      // Prefijo `_` para lo descartado a propósito (regla limitada a este módulo en PULSE).
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
  {
    // En pruebas, capturar el runtime en una variable del módulo (`runtime = useRuntime()`) es el patrón deliberado.
    files: ["src/**/*.test.{ts,tsx}"],
    rules: { "react-hooks/globals": "off" },
  },
  {
    // La UI no importa el código de las Edge Functions (corre en Deno): solo los clientes de `services/qr-produccion/app`.
    files: ["src/components/**/*.{ts,tsx}", "src/pages/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/services/qr-produccion/backend/*", "@/services/qr-produccion/backend"], message: "La UI no importa backend/ (corre en Deno): usa services/qr-produccion/app." }] }],
    },
  },
);
