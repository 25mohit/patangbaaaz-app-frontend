import { test, expect, type Page } from "@playwright/test";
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
  await button(p, "Open menu").click();
  await button(p, "Exit flight").click();
  await button(p, "Leave flight").click();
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
    mode === "Multiplayer" ? "Open local preview" : "Launch flight",
  ).click();
}
test("desktop journey, reward, equipment and local rooms", async ({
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
  const cuts = Number(
    (await p.locator(".result-console").innerText()).match(
      /5 × (\d+) cuts?/,
    )?.[1],
  );
  const reward = 10 + 5 * cuts;
  expect(cuts).toBeGreaterThan(0);
  await expect(p.locator(".reward")).toContainText("+" + reward + " coins");
  await expect(button(p, "Rematch")).toBeVisible();
  await p
    .locator(".result-console")
    .getByRole("button", { name: "Kite Shop", exact: true })
    .click();
  await button(p, "Next item").click();
  const card = p.locator("article").filter({ hasText: "Peacock Blue" });
  await card.getByRole("button", { name: "Buy · 10 coins" }).click();
  await card.getByRole("button", { name: "Equip", exact: true }).click();
  await p.reload();
  await button(p, "Kite shop").click();
  await expect(card.getByRole("button", { name: "Equipped" })).toBeDisabled();
  await expect(p.locator(".top-tools .wallet")).toHaveAttribute(
    "aria-label",
    reward - 10 + " coins",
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
  for (const path of ["create", "join"]) {
    if (path === "create") await setup(p, "Multiplayer");
    else await button(p, "Open local preview").click();
    if (path === "create") await button(p, "Create room").click();
    else {
      await p.getByLabel("Join by code").fill("WRONG");
      await button(p, "Join room").click();
      await expect(p.getByRole("status")).toContainText("sample");
      await p.getByLabel("Join by code").fill("patang");
      await button(p, "Join room").click();
    }
    await expect(p.getByText("Simulated guest", { exact: true })).toBeVisible();
    await expect(button(p, "Start preview")).toBeDisabled();
    await button(p, "Mark ready").click();
    await expect(
      p.getByRole("heading", { name: "Ready to fly" }),
    ).toBeVisible();
    if (path === "create") {
      await button(p, "Close dialog").click();
    } else {
      await button(p, "Start preview").click();
      await expect(
        p.getByRole("region", { name: "Multiplayer preview" }),
      ).toBeVisible();
      await leave(p);
    }
  }
  await expect(button(p, "Unmute sound")).toBeVisible();
  expect(errors).toEqual([]);
});
test("phone deck, free flight and two-thumb input", async ({
  browser,
  baseURL,
}, info) => {
  const ctx = await browser.newContext({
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
    await expect(p.locator(".wallet")).toHaveAttribute("aria-label", "0 coins");
  } finally {
    await ctx.close();
  }
});
