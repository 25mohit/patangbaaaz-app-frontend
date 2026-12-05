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

test("the city transition preserves the dragged map on entry and return", async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/ahmedabad-atlas.webp", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Play now" }).click();
  const city = page.getByRole("button", { name: "Ahmedabad, Gujarat" });
  await city.hover();
  await page.mouse.down();
  const pin = (await city.boundingBox())!;
  await page.mouse.move(pin.x + 150, pin.y + 120, { steps: 5 });
  await page.mouse.up();

  const canvas = page.locator(".world-canvas");
  const sampleViewport = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const rect = el.getBoundingClientRect();
      const sample = document.createElement("canvas");
      sample.width = 16;
      sample.height = 12;
      const ctx = sample.getContext("2d")!;
      ctx.drawImage(
        el,
        (-rect.left * el.width) / rect.width,
        (-rect.top * el.height) / rect.height,
        (innerWidth * el.width) / rect.width,
        (innerHeight * el.height) / rect.height,
        0,
        0,
        16,
        12,
      );
      return Array.from(ctx.getImageData(0, 0, 16, 12).data);
    });
  const before = await sampleViewport();
  const pinBefore = await city.boundingBox();
  try {
    await city.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Choose a rooftop" }),
    ).toBeVisible();
    const waiting = await sampleViewport();
    const difference =
      waiting.reduce((sum, v, i) => sum + Math.abs(v - before[i]), 0) /
      before.length;
    expect(difference).toBeLessThan(2);
  } finally {
    release();
  }
  await expect(canvas).not.toHaveAttribute("data-atlas-entering", "");
  expect(await sampleViewport()).not.toEqual(before);
  for (const back of ["Cities", "Escape"]) {
    if (back === "Cities")
      await page.getByRole("button", { name: back, exact: true }).click();
    else await page.keyboard.press("Escape");
    await expect(canvas).toHaveAttribute("data-atlas-entering", "");
    await expect.poll(sampleViewport).toEqual(before);
    expect(await city.boundingBox()).toEqual(pinBefore);
    await city.press("Enter");
    await expect(canvas).not.toHaveAttribute("data-atlas-entering", "");
  }
  await page.getByRole("button", { name: "Maninagar" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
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
  await expect(page.locator(".wallet .coin-shower.incoming i")).toHaveCount(12);
  await expect(page.locator(".wallet")).toHaveAttribute(
    "aria-label",
    "1000 coins",
  );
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
  await expect(page.locator(".wallet")).toHaveAttribute(
    "aria-label",
    "1000 coins",
  );
  await expect(page.locator(".welcome-grant")).toHaveCount(0);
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

test("browser-controlled fullscreen follows window changes without starting another fullscreen session", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Play now" })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperties(window.screen, {
      width: { configurable: true, value: window.innerWidth },
      height: { configurable: true, value: window.innerHeight },
      availHeight: { configurable: true, value: window.innerHeight - 40 },
    });
    Object.defineProperty(window, "outerHeight", {
      configurable: true,
      value: window.innerHeight,
    });
    window.dispatchEvent(new Event("resize"));
  });
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(
    page.getByRole("dialog", { name: "Exit browser fullscreen" }),
  ).toBeVisible();
  expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: window.innerHeight - 80,
    });
    window.dispatchEvent(new Event("resize"));
  });
  await expect(
    page.getByRole("button", { name: "Enter fullscreen" }),
  ).toBeVisible();
});

test("profile and leaderboard content have balanced side margins", async ({
  page,
}) => {
  for (const [path, content] of [
    ["/profile", ".locker-grid"],
    ["/leaderboard", ".competition"],
  ]) {
    await page.goto(path);
    const body = page.locator(content);
    await expect(body).toBeVisible();
    const sample = body.getByRole("button", { name: "Sample standings" });
    if (await sample.count()) {
      await sample.click();
      await expect(
        body.getByText("Local preview · Sample standings"),
      ).toBeVisible();
    }
    if (await body.getByText("Local preview · Sample standings").count()) {
      const card = body.getByRole("region", { name: "Your standing" });
      const personalRow = body.locator(".standings-field .my-standing");
      await expect(card).toContainText("Sample pilot");
      await expect(card).toContainText(
        await personalRow.locator(".standing-number").innerText(),
      );
      await expect(card).toContainText(
        await personalRow.locator("strong").innerText(),
      );
    }
    for (const width of [390, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const margins = await body.evaluate((el) => {
        const section = el.closest(".pilot-section")!;
        const bounds = el.getBoundingClientRect();
        return { left: bounds.left, right: section.clientWidth - bounds.right };
      });
      expect(margins.left).toBeGreaterThan(0);
      expect(Math.abs(margins.left - margins.right)).toBeLessThan(1);
      const field = body.locator(".standings-field");
      if (await field.count()) {
        const gaps = await body.locator(".podium-step").evaluateAll((steps) =>
          steps.map((step) => {
            const range = document.createRange();
            range.selectNodeContents(step.lastChild!);
            return (
              step.getBoundingClientRect().bottom -
              range.getBoundingClientRect().bottom
            );
          }),
        );
        expect(Math.min(...gaps)).toBeGreaterThan(0);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
        const pager = field.getByRole("navigation", {
          name: "Standings pages",
        });
        if (await pager.count()) {
          const rightInset = await pager.evaluate(
            (el) =>
              el.getBoundingClientRect().right -
              el.lastElementChild!.getBoundingClientRect().right -
              parseFloat(getComputedStyle(el).paddingRight),
          );
          expect(Math.abs(rightInset)).toBeLessThan(1);
        }
        const podium = (await body
          .getByRole("list", { name: "Podium" })
          .boundingBox())!;
        const list = (await field.boundingBox())!;
        if (width >= 800) {
          expect(podium.x + podium.width).toBeLessThan(list.x);
          expect(Math.abs(podium.y - list.y)).toBeLessThan(1);
        } else {
          expect(podium.y + podium.height).toBeLessThanOrEqual(list.y + 1);
        }
      }
    }
  }
});
