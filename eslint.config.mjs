import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          "object": "process",
          "property": "env",
          "message": "Use `import { env } from '@/env'` instead to ensure validated types."
        }
      ],
    },
  },
  {
    files: ["src/env.ts"],
    rules: {
      "no-restricted-properties": "off",
    },
  },
  {
    files: ["scripts/**/*"],
    rules: {
      "no-restricted-properties": "off",
    },
  },
  {
    files: ["next.config.ts"],
    rules: {
      "no-restricted-properties": "off",
    },
  },
  {
    files: ["playwright.config.ts"],
    rules: {
      "no-restricted-properties": "off",
    },
  },
  {
    files: ["vitest.config.ts"],
    rules: {
      "no-restricted-properties": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
