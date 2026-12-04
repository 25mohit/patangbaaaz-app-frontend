import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("the opening waits for decoded atlas artwork", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/flight-atlas-portrait.webp", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  try {
    await expect(
      page.getByRole("progressbar", { name: "Game loading" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Play now" })).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.getByRole("button", { name: "Play now" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.getByText("patangbaaaz.in", { exact: true })).toHaveCount(
    0,
  );
});

test("a failed image can be retried before entering the game", async ({
  page,
}) => {
  await page.route("**/ahmedabad-sunset.webp", (route) => route.abort(), {
    times: 1,
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Retry loading" }).click();
  await expect(page.getByRole("button", { name: "Play now" })).toBeVisible();
});

test("guests can launch both modes and only one rooftop per city", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const gate = page.getByRole("dialog", { name: "Log in to unlock" });
  await button("Play now").click();
  for (const [city, roof, locked, mode] of [
    ["Ahmedabad, Gujarat", "Maninagar", "Navrangpura", "Free Flight"],
    ["Jaipur, Rajasthan", "Johari Bazaar", "Raja Park", "Bot Duel"],
  ]) {
    await button(city).click();
    await expect(page.locator(".roof-pin[title]")).toHaveCount(4);
    await button(locked).click();
    await expect(gate.getByRole("link", { name: "Sign up" })).toBeVisible();
    await gate.getByRole("button", { name: "Close dialog" }).click();
    await button(roof).click();
    await button(/Multiplayer/).click();
    await expect(gate).toBeVisible();
    await page.keyboard.press("Escape");
    await button(new RegExp(mode)).click();
    await button("Launch flight").click();
    await expect(page.getByRole("region", { name: mode })).toBeVisible();
    await page.keyboard.press("Escape");
    await button("Leave flight").click();
    await expect(
      page.getByRole("heading", { name: "Choose your flight" }),
    ).toBeVisible();
    await button("Rooftops").click();
    await button("Cities").click();
  }
});

test("sign-up and login restore the requested feature and logout restores guest access", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  async function selectLockedRoof() {
    await button("Play now").click();
    await button("Jaipur, Rajasthan").click();
    await button("Raja Park").click();
  }
  await selectLockedRoof();
  const gate = page.getByRole("dialog", { name: "Log in to unlock" });
  await gate.getByRole("link", { name: "Sign up" }).click();
  const email = "flight-" + randomUUID() + "@example.test",
    password = randomUUID();
  await expect(
    page.getByRole("button", { name: /Continue with Google/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Continue with GitHub/ }),
  ).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button("Sign up").click();
  const destination = page.getByRole("region", { name: "Choose your flight" });
  await expect(destination.getByText(/Jaipur.*Raja Park/)).toBeVisible();
  await button("Open menu").click();
  await Promise.all([
    page.waitForEvent("framenavigated", (frame) => frame === page.mainFrame()),
    button("Log out").click(),
  ]);
  await expect(page.getByRole("button", { name: "Play now" })).toBeVisible();
  await selectLockedRoof();
  await gate.getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await button("Log in").click();
  await expect(destination.getByText(/Jaipur.*Raja Park/)).toBeVisible();
});

test("a guest can explore every Flight menu service during a flight", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  async function openService(name: string) {
    await button("Open menu").click();
    await page
      .getByRole("dialog", { name: "Flight menu" })
      .getByRole("button", { name, exact: true })
      .click();
  }
  await page.goto("/");
  for (const name of [
    "Play now",
    "Ahmedabad, Gujarat",
    "Maninagar",
    "Launch flight",
  ])
    await button(name).click();
  await openService("How to play");
  await expect(
    page.getByRole("heading", { name: "Steer left", exact: true }),
  ).toBeVisible();
  await button("Skip guide").click();
  await openService("Flight rules");
  await button("Got it").click();
  await openService("Player settings");
  await button("Patang").click();
  await button("Peacock Blue").click();
  await expect(
    page.getByRole("heading", { name: "Peacock Blue" }),
  ).toBeVisible();
  await button("Sky").click();
  await button("Violet dusk").click();
  await button("Close dialog").click();
  await expect(page.getByRole("region", { name: "Free Flight" })).toBeVisible();
  await openService("Player settings");
  await button("Sky").click();
  await expect(button("Golden sunset")).toHaveAttribute("aria-pressed", "true");
  await button("Close dialog").click();
  await openService("Kite shop");
  await button("Leave flight").click();
  await button("Next item").click();
  await button("Log in to buy").click();
  await expect(
    page.getByRole("dialog", { name: "Log in to unlock" }),
  ).toBeVisible();
});
