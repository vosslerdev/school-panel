import { FlatCompat } from "@eslint/eslintrc";
import path from "node:path";
import { fileURLToPath } from "node:url";

// eslint-config-next@15 ещё не отдаёт flat-конфиг, поэтому правила Next
// подключаются через FlatCompat. Общая формат — eslint.config.mjs (ESLint 9).
const compat = new FlatCompat({ baseDirectory: path.dirname(fileURLToPath(import.meta.url)) });

const config = [
  {
    ignores: [".next/**", ".next-*/**", "node_modules/**", "next-env.d.ts", "*.tsbuildinfo"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Ошибки GraphQL BFF возвращает клиенту в теле ответа (200 + { errors }),
      // поэтому пустые блоки catch не всегда означают потерю ошибки.
      "no-empty": ["error", { allowEmptyCatch: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default config;