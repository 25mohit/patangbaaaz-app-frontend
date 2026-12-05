import { test, expect } from "./member";
import { defaultLocation } from "../game/catalog";
import { startRound, stepRound, multiplayerClaim } from "../game/freeForAll";
import { matchCoins } from "../game/rewards";

test("shared Coins control opens the earning guide for members and guests", async ({
  page,
  browser,
  baseURL,
}) => {
  const wallet = page.getByRole("button", { name: "1000 coins", exact: true });
  const guide = page.getByRole("dialog", { name: "How to earn more coins" });
  for (const path of ["/", "/profile", "/leaderboard"]) {
    await page.goto(path);
    await wallet.press("Enter");
    await expect(guide.getByText(/Win a Bot Duel/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(guide).toHaveCount(0);
    await expect(wallet).toBeFocused();
    await expect(page).toHaveURL(new URL(path, baseURL).href);
  }

  const guest = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    const phone = await guest.newPage();
    const guestGuide = phone.getByRole("dialog", {
      name: "How to earn more coins",
    });
    for (const path of ["/", "/profile", "/leaderboard"]) {
      await phone.goto(path);
      await phone.getByRole("button", { name: "0 coins", exact: true }).tap();
      await expect(guestGuide.getByText(/Win a Bot Duel/)).toBeVisible();
      await guestGuide.getByRole("button", { name: "Close dialog" }).tap();
      await expect(guestGuide).toHaveCount(0);
      await expect(phone).toHaveURL(new URL(path, baseURL).href);
    }
  } finally {
    await guest.close();
  }
});

test("five-pilot elimination stages credit only the cutter and finalists", () => {
  const seats = Array.from({ length: 5 }, (_, i) => ({
    id: "p" + i,
    name: "Pilot " + i,
    ready: true,
    bot: false,
  }));
  let state = startRound(seats);
  for (let target = 4; target >= 1; target--) {
    state.pilots[0].kite.x = 0.95;
    state.pilots[target].kite.x = 0.06;
    state.progress = { "0-0": 0, ["0-" + target]: 1.345 };
    state = stepRound(state, defaultLocation, {}, 0.02);
    expect(state.pilots[target].eliminated).toBe(5 - target);
  }
  expect(state.finished).toBe(true);
  expect(state.winner).toBe("p0");
  expect(
    state.pilots.map((p) => matchCoins(multiplayerClaim(state, p.id))),
  ).toEqual([375, 50, 0, 0, 0]);
});

test("account rewards persist once and contact details stay off the public leaderboard", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/?open=profile");
  const profile = page.getByRole("main", { name: "Pilot profile" });
  await expect(profile.locator(".wallet")).toHaveAccessibleName("1000 coins");
  await profile.getByLabel(/Mobile number/).fill("+919876543210");
  await profile.getByRole("button", { name: "Save mobile number" }).click();
  await expect(profile.getByRole("status")).toContainText("+50 coins earned");
  await profile
    .getByLabel("Social post link", { exact: false })
    .fill("https://example.test/post");
  await profile.getByRole("button", { name: "Submit post link" }).click();
  await expect(profile).toContainText("Enter a public post link");
  await profile
    .getByLabel("Social post link", { exact: false })
    .fill("https://x.com/pilot/status/123456789");
  await profile.getByRole("button", { name: "Submit post link" }).click();
  await expect(profile.getByRole("status")).toContainText("+75 coins earned");
  await page.goto("/?open=profile");
  await expect(profile.locator(".wallet")).toHaveAccessibleName("1125 coins");
  await expect(profile.getByRole("button", { name: "Claimed" })).toHaveCount(2);
  await expect(profile.locator(".earn-coins")).toHaveCount(0);
  const guest = await browser.newContext({ baseURL });
  try {
    const publicPage = await guest.newPage();
    await publicPage.goto("/leaderboard");
    await expect(
      publicPage.getByRole("heading", { name: "Leaderboard" }),
    ).toBeVisible();
    await expect(
      publicPage.locator(".standings-guide, .earn-coins"),
    ).toHaveCount(0);
    await expect(publicPage.locator("main")).not.toContainText("9876543210");
    await publicPage.goto("/");
    await publicPage.getByRole("button", { name: "Leaderboard" }).click();
    await expect(
      publicPage.getByRole("main", { name: "Leaderboard" }),
    ).toBeVisible();
  } finally {
    await guest.close();
  }
});

test("CHADDI BANIYAN can be selected and a duel offers all three difficulty levels", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Player settings" }).click();
  await page.getByRole("button", { name: "CHADDI BANIYAN" }).click();
  await expect(page.getByRole("img", { name: "CHADDI BANIYAN" })).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  for (const name of ["Play now", "Ahmedabad, Gujarat", "Maninagar"])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: /Bot Duel/ }).click();
  const levels = page.getByRole("group", { name: "Bot difficulty" });
  await expect(levels.getByRole("button")).toHaveCount(3);
  await expect(levels.getByRole("img", { name: "coins" })).toHaveCount(3);
  await levels.getByRole("button", { name: /hard/i }).click();
  await expect(levels.getByRole("button", { name: /hard/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("two finalists settle once at match end and the public ranking includes both seat rewards", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const guest = await context.newPage();
  for (const tab of [page, guest]) {
    await tab.goto("/?open=atlas&city=jaipur&area=raja-park&mode=preview");
    await tab.getByRole("button", { name: "Open local preview" }).click();
  }
  await page.getByRole("button", { name: "Create room" }).click();
  await guest
    .getByLabel("Join by code")
    .fill(await page.locator(".room-token").innerText());
  await guest.getByRole("button", { name: "Join room" }).click();
  for (const tab of [page, guest])
    await tab.getByRole("button", { name: "Mark ready" }).click();
  await page.getByRole("button", { name: "Start preview" }).click();
  await expect(guest.getByRole("list", { name: "Live scores" })).toBeVisible();
  await guest.keyboard.down("KeyW");
  try {
    await expect(
      guest.getByRole("heading", { name: "Match results" }),
    ).toBeVisible({ timeout: 15000 });
  } finally {
    await guest.keyboard.up("KeyW");
  }
  await expect(page.locator(".coin-award")).toContainText("+50 coins earned");
  await expect(guest.locator(".coin-award")).toContainText("+20 coins earned");
  await page.goto("/?open=profile");
  await expect(
    page.getByRole("main", { name: "Pilot profile" }).locator(".wallet"),
  ).toHaveAccessibleName("1070 coins");
  await page.goto("/leaderboard");
  await expect(page.locator(".my-standing")).toHaveCount(1);
  await expect(page.locator(".my-standing")).toContainText("You");
  await expect(page.locator(".my-standing")).toContainText("70 coins");
  const outsider = await browser.newContext({ baseURL });
  try {
    const board = await outsider.newPage();
    await board.goto("/leaderboard");
    await expect(
      board
        .getByRole("listitem")
        .filter({ hasText: "Test Pilot" })
        .getByText("70 coins", { exact: true })
        .first(),
    ).toBeVisible();
  } finally {
    await outsider.close();
  }
});

test("locker and standings share the canvas, controls and game navigation", async ({
  page,
}, info) => {
  await page.goto("/");
  const play = page.getByRole("button", { name: "Play now" });
  await play.click();
  await page.getByRole("button", { name: "Ahmedabad, Gujarat" }).click();
  const canvas = page.locator(".world-canvas");
  await canvas.evaluate((el) => el.setAttribute("data-session-test", "same"));
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Pilot profile" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "Test Pilot" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: /preview controls/ }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-session-test", "same");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Mute sound" }).click();
  const sectionPositions = () =>
    page
      .locator(".game-bar > .back-key, .top-tools .sound, #pilot-heading")
      .evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y } = el.getBoundingClientRect();
          return [x, y];
        }),
      );
  const desktopPositions = await sectionPositions();
  await page.screenshot({ path: info.outputPath("locker.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Maninagar" })).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Pilot profile" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const phonePositions = await sectionPositions();
  await page.screenshot({ path: info.outputPath("locker-phone.png") });
  await page.getByRole("button", { name: "Back to game" }).click();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Leaderboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Leaderboard" }),
  ).toBeVisible();
  await expect(
    page.getByText("Ranked by coins earned in completed matches."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unmute sound" }),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute("data-session-test", "same");
  expect(await sectionPositions()).toEqual(phonePositions);
  await page.screenshot({ path: info.outputPath("standings-phone.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await sectionPositions()).toEqual(desktopPositions);
  await page.screenshot({ path: info.outputPath("standings.png") });
  await page.goto("/leadership");
  await expect(page).toHaveURL(/\/leaderboard$/);
  await expect(canvas).toBeVisible();
  await page.getByRole("button", { name: "Back to game" }).click();
  await expect(play).toBeVisible();

  for (const name of [
    "Play now",
    "Ahmedabad, Gujarat",
    "Maninagar",
    "Launch flight",
    "Skip guide",
    "Open menu",
    "Pilot profile",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
  }
  await expect(
    page.getByRole("dialog", { name: "Leave this flight?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Leave flight" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByRole("button", { name: "Back to game" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose your flight" }),
  ).toBeVisible();
});
