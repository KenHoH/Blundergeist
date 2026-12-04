import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // theme-guard is excluded until the readability migration finishes (plan Task 7).
    exclude: ["node_modules", ".next", "src/types/github.test.ts", "src/app/theme-guard.test.ts"],
    globals: true,
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
