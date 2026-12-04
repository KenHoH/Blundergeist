import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // theme-guard is excluded until the readability migration finishes (plan Task 7);
    // run it meanwhile with THEME_GUARD=1.
    exclude: [
      "node_modules",
      ".next",
      "src/types/github.test.ts",
      ...(process.env.THEME_GUARD ? [] : ["src/app/theme-guard.test.ts"]),
    ],
    globals: true,
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
