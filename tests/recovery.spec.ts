import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("password recovery preserves the flight destination and handles invalid links", async ({
  page,
}) => {
  await page.goto("/login?open=shop");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.getByLabel("Account email").fill(randomUUID() + "@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If an account exists", {
    timeout: 20000,
  });
  await expect(
    page.getByRole("link", { name: "Back to log in" }),
  ).toHaveAttribute("href", "/login?open=shop");

  await page.goto("/reset-password?open=shop");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "invalid or has expired",
  );
  await page.getByRole("link", { name: "Request a new link" }).click();
  await expect(page.getByLabel("Account email")).toBeVisible();
  await expect(page).toHaveURL(/\/forgot-password\?open=shop$/);
});
