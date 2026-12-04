import { test, expect } from "./member";
import { startRound, stepRound } from "../game/freeForAll";
import { defaultLocation } from "../game/catalog";
const seats = Array.from({ length: 5 }, (_, i) => ({
  id: "p" + i,
  name: "Pilot " + i,
  ready: true,
  bot: false,
}));

test("one cutter earns one point for a contested kite; a self-snap pays nobody", () => {
  const state = startRound(seats);
  state.pilots[0].kite.x = 0.94;
  state.pilots[1].kite.x = 0.9;
  state.pilots[4].kite.x = 0.08;
  state.progress = { "0-4": 1.34, "1-4": 1.33 };
  const cut = stepRound(state, defaultLocation, {}, 1 / 30);
  expect(cut.pilots.map((p) => p.score)).toEqual([1, 0, 0, 0, 0]);
  expect(cut.events).toMatchObject([{ target: "p4", cutter: "p0" }]);
  expect(stepRound(cut, defaultLocation, {}, 1 / 30).pilots[0].score).toBe(1);
  state.pilots[4].kite.tension = 0.97;
  state.pilots[4].kite.strain = 0.85;
  const snap = stepRound(state, defaultLocation, {}, 1 / 30);
  expect(snap.pilots.map((p) => p.score)).toEqual([0, 0, 0, 0, 0]);
  expect(snap.events).toMatchObject([{ target: "p4", cutter: null }]);
});

test("two tabs share five seats, the clock, scores and the next lobby", async ({
  page,
  context,
}) => {
  const guest = await context.newPage();
  for (const [tab, name] of [
    [page, "Asha"],
    [guest, "Dev"],
  ] as const) {
    await tab.goto("/?open=atlas&city=jaipur&area=raja-park&mode=preview");
    await tab.getByRole("button", { name: "Open local preview" }).click();
    await tab.getByLabel("Pilot name").fill(name);
  }
  await page.getByRole("button", { name: "Create room" }).click();
  await guest
    .getByLabel("Join by code")
    .fill(await page.locator(".room-token").innerText());
  await guest.getByRole("button", { name: "Join room" }).click();
  const lobby = page.getByRole("list", { name: "Room pilots" });
  await expect(lobby.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Fill empty seats with simulated pilots" })
    .click();
  await expect(
    guest.getByRole("list", { name: "Room pilots" }).getByRole("listitem"),
  ).toHaveCount(5);
  await page.getByRole("button", { name: "Mark ready" }).click();
  await expect(
    page.getByRole("button", { name: "Start preview" }),
  ).toBeDisabled();
  await guest.getByRole("button", { name: "Mark ready" }).click();
  await page.getByRole("button", { name: "Start preview" }).click();
  await expect(
    guest.getByRole("list", { name: "Live scores" }).getByRole("listitem"),
  ).toHaveCount(5);
  await guest.keyboard.down("KeyW");
  await expect(guest.getByText(/Tension (?:[6-9]\d|100)%/)).toBeVisible();
  await guest.keyboard.up("KeyW");
  await expect(guest.getByRole("status")).toBeVisible();
  for (const tab of [page, guest])
    await expect(
      tab.getByRole("heading", { name: "Match results" }),
    ).toBeVisible({ timeout: 98000 });
  expect(
    await guest
      .getByRole("list", { name: "Final standings" })
      .locator("b")
      .allTextContents(),
  ).toEqual(
    await page
      .getByRole("list", { name: "Final standings" })
      .locator("b")
      .allTextContents(),
  );
  await page.getByRole("button", { name: "Back to lobby" }).click();
  await expect(
    guest.getByRole("heading", { name: "Room lobby" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Choose your flight" }).click();
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(guest.getByRole("main").getByRole("alert")).toContainText(
    "host closed",
  );
});

test("five human tabs can occupy the room and a sixth can join once a seat opens", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  async function enter(tab: typeof page) {
    await tab.goto("/?open=atlas&city=ahmedabad&area=maninagar&mode=preview");
    await tab.getByRole("button", { name: "Open local preview" }).click();
  }
  await enter(page);
  await page.getByRole("button", { name: "Create room" }).click();
  const code = await page.locator(".room-token").innerText();
  const guests = [];
  for (const name of ["Asha", "Dev", "Pari", "Jay", "Leela"]) {
    const tab = await context.newPage();
    guests.push(tab);
    await enter(tab);
    await tab.getByLabel("Pilot name").fill(name);
    await tab.getByLabel("Join by code").fill(code);
    await tab.getByRole("button", { name: "Join room" }).click();
    if (name !== "Leela")
      await expect(
        tab.getByRole("heading", { name: "Room lobby" }),
      ).toBeVisible();
  }
  await expect(guests[4].getByRole("main").getByRole("alert")).toContainText(
    "full",
  );
  await guests[0].getByRole("button", { name: "Choose your flight" }).click();
  await guests[0].getByRole("button", { name: "Leave room" }).click();
  await guests[4].getByRole("button", { name: "Join room" }).click();
  await expect(
    guests[4].getByRole("list", { name: "Room pilots" }).getByRole("listitem"),
  ).toHaveCount(5);
  await expect(
    page.getByRole("button", { name: "Start preview" }),
  ).toBeInViewport();
  await expect(page.getByText("Leela")).toBeVisible();
});
