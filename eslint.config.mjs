import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import nodePlugin from "eslint-plugin-n";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: {
      n: nodePlugin,
      react: reactPlugin,
      "react-hooks": reactHooksPlugin,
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
      // CI gate = zero errors; warnings remain visible in logs until refactors land.
      // Radius scale lock (E41): no arbitrary rounded-[...] values — use the
      // Tailwind scale (rounded-2xl/3xl/full) so card/sheet radii stay uniform.
      "no-restricted-syntax": [
        "warn",
        {
          "selector": "JSXAttribute[name.name='className'] > Literal[value=/rounded-\\[/]",
          "message": "Use the radius scale (rounded-2xl/rounded-3xl/rounded-full) instead of arbitrary rounded-[...].",
        },
        {
          "selector": "JSXAttribute[name.name='className'] TemplateElement[value.raw=/rounded-\\[/]",
          "message": "Use the radius scale (rounded-2xl/rounded-3xl/rounded-full) instead of arbitrary rounded-[...].",
        },
      ],
      "n/no-process-env": "warn",
      "complexity": ["warn", 10],
      "max-lines-per-function": ["warn", 100],
      "max-depth": ["warn", 4],
      "@typescript-eslint/no-explicit-any": "warn",
      "prefer-const": "warn",
      "react/no-unescaped-entities": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "@next/next/no-html-link-for-pages": "warn",
    },
  },
  {
    files: [
      "src/env.ts",
      // Edge middleware path: must not import @/env (server secret validation).
      "src/middleware.ts",
      "src/lib/auth-bypass.ts",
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
  // Test files: allow longer test functions and relaxed complexity
  {
    files: ["**/*.test.ts", "**/*.test.tsx", "**/*.spec.ts", "**/*.spec.tsx"],
    rules: {
      "max-lines-per-function": ["warn", 300],
      "complexity": "off",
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
    // Local audit-capture artifacts (gitignored, untracked; not part of the repo).
    "output/**",
  ]),
]);

export default eslintConfig;
