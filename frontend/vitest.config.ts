import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["frontend/vitest.setup.ts"],
    include: ["frontend/src/**/*.test.tsx"],
  },
});
