import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

export { expect };
export type { Page } from "@playwright/test";
// Wallets persist on the account, so each browser test gets its own pilot.
export const test = base.extend({
  storageState: async ({ playwright, baseURL }, provide) => {
    const api = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { origin: baseURL! },
    });
    try {
      const data = {
        name: "Test Pilot",
        email: "pilot-" + randomUUID() + "@example.test",
        password: randomUUID(),
      };
      let result = await api.post("/api/auth/sign-up/email", { data });
      for (let retry = 0; result.status() === 429 && retry < 3; retry++) {
        const delay = Number(result.headers()["retry-after"]) || 10;
        await new Promise((resolve) => setTimeout(resolve, (delay + 1) * 1000));
        result = await api.post("/api/auth/sign-up/email", { data });
      }
      expect(
        result.ok(),
        "Register test pilot (HTTP " + result.status() + ")",
      ).toBe(true);
      await provide(await api.storageState());
    } finally {
      await api.dispose();
    }
  },
});
