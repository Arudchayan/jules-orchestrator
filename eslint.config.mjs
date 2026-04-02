import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import nodePlugin from "eslint-plugin-n";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: {
      n: nodePlugin,
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "n/no-process-env": "error",
      "complexity": ["error", 10],
      "max-lines-per-function": ["warn", 100],
      "max-depth": ["error", 4],
    },
  },
  {
    files: [
      "src/env.ts",
      "src/lib/feature-flags.ts",
      "src/lib/logger.ts",
      "scripts/**",
      "next.config.ts",
      "playwright.config.ts",
    ],
    rules: {
      "n/no-process-env": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".tmp-nextjs-source/**",
  ]),
]);

export default eslintConfig;
