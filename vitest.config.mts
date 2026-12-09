import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@/models": path.resolve(__dirname, "./frontend/models"),
      "@/controllers": path.resolve(__dirname, "./frontend/controllers"),
      "@/views": path.resolve(__dirname, "./frontend/views"),
      "@backend": path.resolve(__dirname, "./backend"),
    },
  },
  test: {
    include: ["frontend/__tests__/**/*.test.ts"],
  },
});
