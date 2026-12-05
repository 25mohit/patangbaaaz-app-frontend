import {
  test as base,
  expect,
  type Browser,
  type APIRequestContext,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

export { expect };
export type { Page } from "@playwright/test";
async function register(api: APIRequestContext, baseURL: string, name: string) {
  const result = await api.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: {
      name,
      email: "pilot-" + randomUUID() + "@example.test",
      password: randomUUID(),
    },
  });
  expect(
    result.ok(),
    "Register isolated test pilot (HTTP " + result.status() + ")",
  ).toBe(true);
}
export async function newPilotPage(
  browser: Browser,
  baseURL: string,
  name: string,
) {
  const context = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  await register(context.request, baseURL, name);
  return context.newPage();
}
export const test = base.extend({
  storageState: async ({ playwright, baseURL }, provide) => {
    const api = await playwright.request.newContext({ baseURL });
    try {
      await register(api, baseURL!, "Test Pilot");
      await provide(await api.storageState());
    } finally {
      await api.dispose();
    }
  },
});
