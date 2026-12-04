import { test, expect } from "./member";
import { defaultLocation } from "../game/catalog";
import { startRound, stepRound, multiplayerClaim } from "../game/freeForAll";
import { matchCoins } from "../game/rewards";

test("main-menu coins open the earning guide for members and guests", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/");
  const wallet = page.getByRole("button", { name: "1000 coins", exact: true });
  await wallet.press("Enter");
  const guide = page.getByRole("dialog", { name: "How to earn more coins" });
  await expect(guide.getByText(/Win a Bot Duel/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(wallet).toBeFocused();

  const guest = await browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  try {
    const phone = await guest.newPage();
    await phone.goto("/");
    await phone.getByRole("button", { name: "0 coins", exact: true }).tap();
    const guestGuide = phone.getByRole("dialog", {
      name: "How to earn more coins",
    });
    await expect(guestGuide.getByText(/Win a Bot Duel/)).toBeVisible();
    await guestGuide.getByRole("button", { name: "Close dialog" }).tap();
    await expect(guestGuide).toHaveCount(0);
    await expect(phone.getByRole("button", { name: "Play now" })).toBeVisible();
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
  const profile = page.getByRole("dialog", { name: "Pilot profile" });
  await expect(profile).toContainText("1,000 coins");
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
  await expect(profile).toContainText("1,125 coins");
  await expect(profile.getByRole("button", { name: "Claimed" })).toHaveCount(2);
  await expect(
    profile.getByRole("heading", { name: "How to earn coins" }),
  ).toBeVisible();
  const guest = await browser.newContext({ baseURL });
  try {
    const publicPage = await guest.newPage();
    await publicPage.goto("/leaderboard");
    await expect(
      publicPage.getByRole("heading", { name: "Leaderboard" }),
    ).toBeVisible();
    await expect(publicPage.locator("main")).not.toContainText("9876543210");
    await publicPage.goto("/");
    await publicPage.getByRole("button", { name: "Leaderboard" }).click();
    await expect(
      publicPage.getByRole("dialog", { name: "Leaderboard" }),
    ).toBeVisible();
  } finally {
    await guest.close();
  }
});

test("torn baniyan can be selected and a duel offers all three difficulty levels", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Player settings" }).click();
  await page.getByRole("button", { name: "Torn baniyan & kaccha" }).click();
  await expect(
    page.getByRole("img", { name: "Torn baniyan & kaccha" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  for (const name of ["Play now", "Ahmedabad, Gujarat", "Maninagar"])
    await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: /Bot Duel/ }).click();
  const levels = page.getByRole("group", { name: "Bot difficulty" });
  await expect(levels.getByRole("button")).toHaveCount(3);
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
    page.getByRole("dialog", { name: "Pilot profile" }),
  ).toContainText("1,070 coins");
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
