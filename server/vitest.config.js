import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "tests/globalSetup.js",
    setupFiles: "tests/setup.js",
    include: ["tests/**/*.test.js"],
    testTimeout: 15000,
    hookTimeout: 30000,
    // Every file shares one database.
    fileParallelism: false,
  },
});
