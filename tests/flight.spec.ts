import { test, expect, type Page } from "./member";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function completeControls(p: Page) {
  for (const [name, key] of [
    ["Steer left", "KeyA"],
    ["Steer right", "KeyD"],
    ["Pull in", "KeyW"],
    ["Let out", "KeyS"],
  ]) {
    await expect(p.getByRole("heading", { name, exact: true })).toBeVisible();
    await p.keyboard.down(key);
    try {
      await expect(
        p.getByRole("heading", { name: name + " complete", exact: true }),
      ).toBeVisible();
    } finally {
      await p.keyboard.up(key);
    }
  }
  await expect(
    p.getByRole("heading", { name: "Cut the practice kite" }),
  ).toBeVisible();
}
async function leave(p: Page) {
  await button(p, "Exit flight").click();
  await button(p, "Leave flight").click();
  await expect(
    p.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
}
async function setup(
  p: Page,
  mode: "Multiplayer" | "Bot Duel" | "Free Flight",
) {
  await button(p, "Play now").click();
  await p.getByRole("button", { name: /Ahmedabad, Gujarat/ }).click();
  await button(p, "Maninagar").click();
  await p.locator(".mode-option").filter({ hasText: mode }).click();
  await button(
    p,
    mode === "Multiplayer" ? "Open multiplayer" : "Launch flight",
  ).click();
}
test("desktop journey, reward, equipment and online rooms", async ({
  page: p,
}, info) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await expect(p.locator(".world-canvas")).toBeVisible();
  await p.evaluate(() => document.fonts.ready);
  await expect(p.locator("canvas")).toHaveCount(1);
  expect(
    await p
      .locator(".world-canvas")
      .evaluate(
        (el) =>
          el.clientWidth === innerWidth && el.clientHeight === innerHeight,
      ),
  ).toBe(true);
  await p.screenshot({ path: info.outputPath("deck.png"), fullPage: true });
  await button(p, "Mute sound").click();
  await button(p, "Play now").click();
  await p.getByRole("button", { name: /Ahmedabad, Gujarat/ }).click();
  await button(p, "Shahpur").click();
  await button(p, "Rooftops").click();
  await button(p, "Cities").click();
  await p.getByRole("button", { name: /Jaipur, Rajasthan/ }).click();
  await expect(button(p, "Launch flight")).toHaveCount(0);
  await expect(button(p, "Shahpur")).toHaveCount(0);
  await button(p, "Raja Park").click();
  await p.locator(".mode-option").filter({ hasText: "Bot Duel" }).click();
  await button(p, "Launch flight").click();
  await button(p, "Skip guide").click();
  await expect(p.getByRole("region", { name: "Bot Duel" })).toBeVisible();
  await p.keyboard.down("KeyD");
  await p.keyboard.down("KeyW");
  await p.waitForTimeout(650);
  await p.keyboard.up("KeyW");
  await p.waitForTimeout(650);
  await p.keyboard.up("KeyD");
  await expect(
    p.getByRole("heading", { name: /It’s a draw|You win!|Rival wins/ }),
  ).toBeVisible({ timeout: 110000 });
  const reward = (await p.getByRole("heading", { name: "You win!" }).count())
    ? 25
    : 0;
  await expect(p.locator(".reward")).toContainText("+" + reward + " coins");
  await expect(button(p, "Rematch")).toBeVisible();
  await p
    .locator(".result-console")
    .getByRole("button", { name: "Kite Shop", exact: true })
    .click();
  await button(p, "Next item").click();
  const card = p.locator("article").filter({ hasText: "Peacock Blue" });
  await card.getByRole("button", { name: "Buy · 10 coins" }).click();
  await expect(p.locator(".wallet .coin-shower.outgoing i")).toHaveCount(12);
  await card.getByRole("button", { name: "Equip", exact: true }).click();
  await p.reload();
  await button(p, "Kite shop").click();
  await expect(card.getByRole("button", { name: "Equipped" })).toBeDisabled();
  await expect(p.locator(".top-tools .wallet")).toHaveAttribute(
    "aria-label",
    1000 + reward - 10 + " coins",
  );
  await expect(button(p, "Unmute sound")).toBeVisible();
  await button(p, "Back").click();
  await button(p, "Open menu").click();
  await button(p, "Replay Guide").click();
  await completeControls(p);
  await p.keyboard.down("KeyD");
  await p.waitForTimeout(1100);
  await p.keyboard.up("KeyD");
  await expect(p.getByText("Guide complete")).toBeVisible();
  await button(p, "Continue").click();
  await setup(p, "Multiplayer");
  await button(p, "Create room").click();
  await expect(button(p, "Start match")).toBeDisabled();
  await button(p, "Choose your flight").click();
  await button(p, "Leave room").click();
  await expect(button(p, "Unmute sound")).toBeVisible();
  expect(errors).toEqual([]);
});
test("phone deck, free flight and two-thumb input", async ({
  browser,
  baseURL,
  storageState,
}, info) => {
  const ctx = await browser.newContext({
    storageState,
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  try {
    const p = await ctx.newPage();
    await p.goto("/");
    await p.evaluate(() => document.fonts.ready);
    await expect(p.locator("canvas")).toHaveCount(1);
    expect(
      await p
        .locator(".world-canvas")
        .evaluate(
          (el) =>
            el.clientWidth === innerWidth && el.clientHeight === innerHeight,
        ),
    ).toBe(true);
    await p.screenshot({ path: info.outputPath("phone.png"), fullPage: true });
    await button(p, "How to play").click();
    const client = await ctx.newCDPSession(p);
    for (const name of ["Steer left", "Steer right", "Pull in", "Let out"]) {
      await expect(p.getByRole("heading", { name, exact: true })).toBeVisible();
      const box = (await button(p, name).boundingBox())!;
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 },
        ],
      });
      try {
        await expect(
          p.getByRole("heading", { name: name + " complete", exact: true }),
        ).toBeVisible();
      } finally {
        await client.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      }
    }
    await expect(
      p.getByRole("heading", { name: "Cut the practice kite" }),
    ).toBeVisible();
    const target = (await button(p, "Steer right").boundingBox())!;
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        {
          x: target.x + target.width / 2,
          y: target.y + target.height / 2,
          id: 1,
        },
      ],
    });
    try {
      await expect(
        p.getByRole("heading", { name: "Guide complete" }),
      ).toBeVisible();
    } finally {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    await button(p, "Continue").click();
    await setup(p, "Free Flight");
    await expect(p.getByRole("region", { name: "Free Flight" })).toBeVisible();
    await expect(p.getByText("Free Flight", { exact: true })).toHaveCount(0);
    await expect(p.getByText("In flight", { exact: true })).toHaveCount(0);
    const steer = await button(p, "Steer right").boundingBox(),
      pull = await button(p, "Pull in").boundingBox();
    expect(steer!.width).toBeGreaterThanOrEqual(44);
    expect(pull!.height).toBeGreaterThanOrEqual(44);
    const point = (box: NonNullable<typeof steer>, id: number) => ({
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      id,
    });

    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [point(steer!, 1), point(pull!, 2)],
    });
    await p.waitForTimeout(700);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    expect(
      Number(await p.getByRole("meter").getAttribute("aria-valuenow")),
    ).toBeGreaterThan(48);
    await p.screenshot({
      path: info.outputPath("phone-flight.png"),
      fullPage: true,
    });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    await leave(p);
    await expect(p.locator(".wallet")).toHaveAttribute(
      "aria-label",
      "1000 coins",
    );
  } finally {
    await ctx.close();
  }
});

test("Escape pauses a duel and the visible Exit button confirms leaving", async ({
  page,
}) => {
  await page.goto("/");
  await setup(page, "Bot Duel");
  await button(page, "Skip guide").click();
  await expect(button(page, "Exit flight")).toBeVisible();
  const prompt = page.getByRole("dialog", { name: "Leave this flight?" });
  await page.keyboard.down("Escape");
  await expect(prompt).toBeVisible();
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  const timer = page.locator(".sky-chip").filter({ hasText: /^\d+s$/ });
  const paused = await timer.innerText();
  await page.waitForTimeout(1100);
  await expect(timer).toHaveText(paused);
  await button(page, "Keep flying").click();
  await expect(prompt).toHaveCount(0);
  await expect(timer).not.toHaveText(paused);

  await button(page, "Exit flight").click();
  await expect(prompt).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(prompt).toHaveCount(0);
  await page.keyboard.press("Escape");
  await button(page, "Leave flight").click();
  await expect(
    page.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Bot Duel/, pressed: true }),
  ).toBeVisible();
  await expect(page.locator(".wallet")).toHaveAttribute(
    "aria-label",
    "1000 coins",
  );
});

test("fullscreen controls and the exit confirmation work independently", async ({
  page,
}) => {
  await page.goto("/");
  // A different element can be put in fullscreen by the browser or other UI.
  await button(page, "Mute sound").click();
  await page.evaluate(() => document.documentElement.requestFullscreen());
  await expect(button(page, "Exit fullscreen")).toBeVisible();
  await page.evaluate(() => document.exitFullscreen());
  await expect(button(page, "Enter fullscreen")).toBeVisible();
  await button(page, "How to play").click();
  await button(page, "Enter fullscreen").click();
  await button(page, "Exit fullscreen").click();
  await expect(button(page, "Enter fullscreen")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Enter fullscreen").click();
  await expect(button(page, "Exit fullscreen")).toBeVisible();
  // A browser may consume Escape and only notify the game of the fullscreen change.
  await page.evaluate(() => document.exitFullscreen());
  await expect(
    page.getByRole("dialog", { name: "Leave this flight?" }),
  ).toBeVisible();
  await button(page, "Leave flight").click();
  await expect(
    page.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
});

test("browser leave warning preserves a room when a tab close is cancelled", async ({
  page,
}) => {
  await page.goto("/leaderboard");
  await page.goto("/?open=atlas&city=jaipur&area=raja-park&mode=preview");
  await button(page, "Open multiplayer").click();
  await button(page, "Create room").click();
  const code = await page.locator(".room-token").innerText();
  const prompt = page.waitForEvent("dialog", { timeout: 5000 });
  await page.close({ runBeforeUnload: true });
  const dialog = await prompt;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await expect(page.locator(".room-token")).toHaveText(code);
  const backPrompt = page.waitForEvent("dialog", { timeout: 5000 });
  await page.evaluate(() => history.back());
  const backDialog = await backPrompt;
  expect(backDialog.type()).toBe("beforeunload");
  await backDialog.dismiss();
  await expect(page.locator(".room-token")).toHaveText(code);
  await button(page, "Choose your flight").click();
  await button(page, "Leave room").click();
  await expect(
    page.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
  await page.reload();
  await expect(button(page, "Play now")).toBeVisible();
});

for (const legacy of [false, true])
  test(
    "browser leave warning preserves both history directions during flight " +
      (legacy ? "without the Navigation API" : "with the Navigation API"),
    async ({ page }) => {
      if (legacy)
        await page.addInitScript(() =>
          Reflect.deleteProperty(window, "navigation"),
        );
      await page.goto("/");
      if (legacy)
        expect(await page.evaluate(() => "navigation" in window)).toBe(false);
      await expect(button(page, "Play now")).toBeVisible();
      await page.evaluate(() => {
        history.pushState({}, "", "/?flight-test");
        history.pushState({}, "", "/profile");
        history.back();
      });
      await expect(page).toHaveURL(/\?flight-test$/);
      await setup(page, "Free Flight");
      await button(page, "Skip guide").click();
      const flight = page.getByRole("region", { name: "Free Flight" });
      await expect(flight).toBeVisible();
      for (const delta of [-1, 1, 1]) {
        const prompt = page.waitForEvent("dialog", { timeout: 5000 });
        await page.evaluate((step) => history.go(step), delta);
        const dialog = await prompt;
        expect(dialog.type()).toBe("confirm");
        await dialog.dismiss();
        await expect(page).toHaveURL(/\?flight-test$/);
        await expect(flight).toBeVisible();
      }
      const prompt = page.waitForEvent("dialog", { timeout: 5000 });
      await page.evaluate(() => history.forward());
      await (await prompt).accept();
      await expect(page).toHaveURL(/\/profile$/);
      await expect(
        page.getByRole("heading", { name: "Pilot profile" }),
      ).toBeVisible();
    },
  );

test("menu exit restores the selected rooftop and allows another flight", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "Play now").click();
  await button(page, "Jaipur, Rajasthan").click();
  await button(page, "Raja Park").click();
  await button(page, "Launch flight").click();
  await button(page, "Skip guide").click();
  await button(page, "Open menu").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Exit flight" })
    .click();
  await button(page, "Leave flight").click();
  const picker = page.getByRole("region", { name: "Choose your flight" });
  await expect(picker.getByText("Jaipur / Raja Park")).toBeVisible();
  await picker.getByRole("button", { name: /Bot Duel/ }).click();
  await button(page, "Launch flight").click();
  await expect(page.getByRole("region", { name: "Bot Duel" })).toBeVisible();
});
