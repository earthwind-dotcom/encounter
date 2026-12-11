import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The frozen Marginalia site and its tooling.
    "legacy/**",
  ]),
  // The LMS boundary (F186): src/components/lms runs any course, so it never reaches into the host
  // app. Server actions come in as props; page words come in as labels; Lang is lms/types.ts.
  {
    files: ["src/components/lms/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/app/*", "@/app"], message: "LMS components take server actions as props (see src/components/lms/README.md)." },
            { group: ["@/lib/i18n"], message: "LMS components take their words as labels and Lang from ./types." },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
