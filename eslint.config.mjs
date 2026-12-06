import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Turn off ESLint rules that conflict with Prettier (must come last).
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Chrome extension build output (npm run build:extension).
    "extension/dist/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright output (npm run test:e2e).
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
