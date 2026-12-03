import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  define: {
    __BUILD_TIME__: JSON.stringify("2026-10-19 16:00"),
  },
  test: {
    environment: "jsdom",
    // The first test loads the pages cold, which can take longer than 5 s on a busy machine.
    testTimeout: 20000,
    setupFiles: ["./src/setupTests.ts"],
    exclude: ["e2e/**", "guide-capture/**", "node_modules/**", "dist/**"],
  },
});
