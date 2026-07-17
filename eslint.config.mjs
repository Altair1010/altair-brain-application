import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// DB confinement: chỉ src/lib/repo/**, src/lib/backup.ts, prisma/seed.ts,
// supabase/functions/** được import @/lib/db (Prisma singleton). Còn lại chặn cứng.
const dbImportRestriction = {
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "@/lib/db",
            message:
              "Import @/lib/db chỉ được phép trong src/lib/repo/**, src/lib/backup.ts, prisma/seed.ts, supabase/functions/**.",
          },
          {
            name: "./db",
            message:
              "Import ./lib/db chỉ được phép trong src/lib/repo/**, src/lib/backup.ts, prisma/seed.ts, supabase/functions/**.",
          },
        ],
        patterns: [
          {
            group: ["**/lib/db", "**/lib/db.ts"],
            message:
              "Import lib/db (Prisma) chỉ được phép trong src/lib/repo/**, src/lib/backup.ts, prisma/seed.ts, supabase/functions/**.",
          },
        ],
      },
    ],
  },
};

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
  ]),
  // Chặn import @/lib/db mọi nơi...
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    ...dbImportRestriction,
  },
  // ...trừ các thư mục được phép truy cập Prisma trực tiếp.
  {
    files: [
      "src/lib/repo/**",
      "src/lib/backup.ts",
      "prisma/seed.ts",
      "supabase/functions/**",
    ],
    rules: {
      "no-restricted-imports": "off",
    },
  },
]);

export default eslintConfig;
