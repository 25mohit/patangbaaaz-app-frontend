import { defineConfig } from "@playwright/test";
if (!process.env.PATANG_REVIEW_ORIGIN)
  throw new Error("Run npm run test:review to use an isolated game database.");
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 160000,
  use: {
    baseURL: process.env.PATANG_REVIEW_ORIGIN,
    viewport: { width: 1440, height: 900 },
  },
  reporter: "list",
});
