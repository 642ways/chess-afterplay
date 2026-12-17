import { defineConfig } from "vitest/config";

// Unit tests for the chess logic (grading, share links, retry, openings).
// They run in Node: nothing here needs a browser or the engine worker.
export default defineConfig({
  resolve: { tsconfigPaths: true }, // the app's "@/..." imports
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
