import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  // Include only whole specs that run in Node without the member or browser fixtures.
  testMatch: [
    "**/tests/guide.spec.ts",
    "**/tests/startup.spec.ts",
    "**/tests/rules.spec.ts",
    "**/tests/pilot-controls.spec.ts",
    "**/tests/profile-sync.spec.ts",
  ],
  reporter: "list",
});
