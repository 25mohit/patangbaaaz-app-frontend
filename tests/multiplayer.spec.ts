import { test, expect, newPilotPage, type Page } from "./member";
import { startRound, stepRound } from "../game/freeForAll";
import { defaultLocation } from "../game/catalog";
// Observe the actual Web Audio notes sent to each pilot's browser.
async function recordRoomSounds(page: Page) {
  const notes: number[] = [];
  await page.exposeFunction("recordRoomNote", (hz: number) => notes.push(hz));
  await page.addInitScript(() => {
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if ([466, 660, 740, 587, 520, 1040].includes(value))
        void (
          window as unknown as { recordRoomNote: (hz: number) => void }
        ).recordRoomNote(value);
      return set.call(this, value, time);
    };
  });
  return notes;
}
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

test("two independent accounts share a room, the clock, scores and the next lobby", async ({
  page,
  browser,
  baseURL,
}) => {
  const guest = await newPilotPage(browser, baseURL!, "Dev");
  const traffic = [page, guest].map((tab) => {
    const counts = { sync: 0, streams: 0, limited: 0 };
    tab.on("response", (response) => {
      if (!response.url().endsWith("/api/auth/pilot/room")) return;
      if (response.status() === 429) counts.limited++;
      if (response.request().postDataJSON()?.action === "sync") counts.sync++;
      if (response.headers()["content-type"]?.includes("application/x-ndjson"))
        counts.streams++;
    });
    return counts;
  });
  const [hostNotes, guestNotes] = await Promise.all([
    recordRoomSounds(page),
    recordRoomSounds(guest),
  ]);
  for (const tab of [page, guest]) {
    await tab.goto("/?open=atlas&city=jaipur&area=raja-park&mode=preview");
    await tab.getByRole("button", { name: "Open multiplayer" }).click();
  }
  await page.getByRole("button", { name: "Create room" }).click();
  await guest
    .getByLabel("Join by code")
    .fill(await page.locator(".room-token").innerText());
  await guest.getByRole("button", { name: "Join room" }).click();
  const lobby = page.getByRole("list", { name: "Room pilots" });
  await expect(lobby.getByRole("listitem")).toHaveCount(2);
  await expect.poll(() => hostNotes.filter((n) => n === 660).length).toBe(1);
  expect(guestNotes).not.toContain(660);
  await page.getByRole("button", { name: "Mark ready" }).click();
  await expect(
    page.getByRole("button", { name: "Start match" }),
  ).toBeDisabled();
  await guest.getByRole("button", { name: "Mark ready" }).click();
  await page.getByRole("button", { name: "Start match" }).click();
  for (let digit = 10; digit > 0; digit--) {
    await Promise.all(
      [page, guest].map((tab) =>
        expect(
          tab.getByRole("timer", { name: "Match countdown" }).locator("strong"),
        ).toHaveText(String(digit), { timeout: 2500 }),
      ),
    );
  }
  await expect(
    guest.getByRole("list", { name: "Live scores" }).getByRole("listitem"),
  ).toHaveCount(2);
  for (const notes of [hostNotes, guestNotes]) {
    await expect.poll(() => notes.filter((n) => n === 1040).length).toBe(1);
    expect(notes.filter((n) => n === 520)).toHaveLength(10);
  }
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
  for (const counts of traffic) {
    expect(counts.streams).toBeGreaterThan(0);
    expect(counts.limited).toBe(0);
    expect(counts.sync).toBeLessThan(40);
  }
  await page.getByRole("button", { name: "Back to lobby" }).click();
  await expect(
    guest.getByRole("heading", { name: "Room lobby" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Choose your flight" }).click();
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(
    guest.getByRole("button", { name: "Start match" }),
  ).toBeVisible();
  await expect(
    guest.getByRole("list", { name: "Room pilots" }).getByRole("listitem"),
  ).toHaveCount(1);
});

test("five accounts can occupy the room and a sixth can join once a seat opens", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  async function enter(tab: typeof page) {
    const venue =
      tab === page
        ? "city=jaipur&area=johari-bazaar"
        : "city=ahmedabad&area=maninagar";
    await tab.goto("/?open=atlas&" + venue + "&mode=preview");
    await tab.getByRole("button", { name: "Open multiplayer" }).click();
  }
  const hostNotes = await recordRoomSounds(page);
  await enter(page);
  await page.getByRole("button", { name: "Create room" }).click();
  const code = await page.locator(".room-token").innerText();
  const guests = [];
  let firstGuestNotes: number[] = [];
  let replacementNotes: number[] = [];
  for (const name of ["Asha", "Dev", "Pari", "Jay", "Leela"]) {
    const tab = await newPilotPage(browser, baseURL!, name);
    if (name === "Leela") replacementNotes = await recordRoomSounds(tab);
    if (!guests.length) {
      firstGuestNotes = await recordRoomSounds(tab);
      await tab.addInitScript(() => {
        const createGain = AudioContext.prototype.createGain;
        AudioContext.prototype.createGain = function () {
          Object.assign(window, { suspendLobbyAudio: () => this.suspend() });
          return createGain.call(this);
        };
      });
    }
    guests.push(tab);
    await enter(tab);
    await tab.getByLabel("Join by code").fill(code);
    await tab.getByRole("button", { name: "Join room" }).click();
    if (name !== "Leela")
      await expect(
        tab.getByRole("heading", { name: "Room lobby" }),
      ).toBeVisible();
    if (guests.length === 1)
      await tab.evaluate(() =>
        (
          window as unknown as { suspendLobbyAudio(): Promise<void> }
        ).suspendLobbyAudio(),
      );
  }
  await expect(guests[4].getByRole("main").getByRole("alert")).toContainText(
    "full",
  );
  await expect
    .poll(() => firstGuestNotes.filter((n) => n === 660).length)
    .toBe(3);
  await expect.poll(() => hostNotes.filter((n) => n === 660).length).toBe(4);
  for (const tab of [page, ...guests.slice(0, 4)]) {
    const rooftop = tab.getByRole("region", { name: "Host’s rooftop" });
    await expect(rooftop.getByText("Jaipur, Rajasthan")).toBeVisible();
    await expect(rooftop.getByText("Johari Bazaar")).toBeVisible();
  }
  const statusNotes = (notes: number[]) =>
    notes.filter((n) => n === 740 || n === 587);
  // Both changes can reach the other pilots in a single lobby poll.
  await guests[0].getByRole("button", { name: "Mark ready" }).click();
  await guests[0].getByRole("button", { name: "Undo ready" }).click();
  await expect(
    guests[0].getByRole("button", { name: "Mark ready" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark ready" }).click();
  for (const notes of [hostNotes, firstGuestNotes])
    await expect.poll(() => statusNotes(notes)).toEqual([740, 587, 740]);
  await guests[0].getByRole("button", { name: "Choose your flight" }).click();
  await guests[0].getByRole("button", { name: "Leave room" }).click();
  await guests[4].getByRole("button", { name: "Join room" }).click();
  await expect(
    guests[4].getByRole("list", { name: "Room pilots" }).getByRole("listitem"),
  ).toHaveCount(5);
  await expect(
    page.getByRole("button", { name: "Start match" }),
  ).toBeInViewport();
  await expect(page.getByText("Leela")).toBeVisible();
  await expect.poll(() => hostNotes.filter((n) => n === 660).length).toBe(5);
  await expect.poll(() => hostNotes.filter((n) => n === 466).length).toBe(1);
  expect(firstGuestNotes).not.toContain(466);
  expect(replacementNotes).not.toContain(466);
  await page.getByRole("button", { name: "Choose your flight" }).click();
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect
    .poll(() => replacementNotes.filter((n) => n === 466).length)
    .toBe(1);
  expect(hostNotes.filter((n) => n === 466)).toHaveLength(1);
  await expect(
    guests[1].getByRole("region", { name: "Host’s rooftop" }),
  ).toContainText("Johari Bazaar");
});

test("both kite strings keep moving between delayed room snapshots", async ({
  page,
  browser,
  baseURL,
}) => {
  const other = await newPilotPage(browser, baseURL!, "Second pilot");
  try {
    for (const tab of [page, other]) {
      await tab.goto("/?open=atlas&city=jaipur&area=raja-park&mode=preview");
      await tab.getByRole("button", { name: "Open multiplayer" }).click();
    }
    await page.getByRole("button", { name: "Create room" }).click();
    await other
      .getByLabel("Join by code")
      .fill(await page.locator(".room-token").innerText());
    await other.getByRole("button", { name: "Join room" }).click();
    for (const tab of [other, page])
      await tab.getByRole("button", { name: "Mark ready" }).click();
    let responses = 0;
    await page.route("**/api/auth/pilot/room", async (route) => {
      if (route.request().postDataJSON().action === "sync") {
        await new Promise((resolve) =>
          setTimeout(resolve, responses % 2 ? 180 : 120),
        );
        responses++;
      }
      await route.continue();
    });
    await page.getByRole("button", { name: "Start match" }).click();
    await expect(other.getByRole("list", { name: "Live scores" })).toBeVisible({
      timeout: 15000,
    });
    await page.bringToFront();
    await page.keyboard.down("KeyD");
    const before = responses;
    const samples = await page
      .locator(".multi-canvas")
      .evaluate(async (canvas) => {
        const ctx = (canvas as HTMLCanvasElement).getContext("2d")!;
        const original = ctx.lineTo;
        const frames = new Map<number, Set<string>>();
        let stroke = 0;
        const clear = ctx.clearRect;
        ctx.clearRect = function (...args) {
          stroke = 0;
          return clear.apply(this, args);
        };
        // The two string strokes start at the fixed rooftop anchors.
        const move = ctx.moveTo;
        ctx.moveTo = function (x, y) {
          const bounds = canvas.getBoundingClientRect();
          stroke =
            Math.abs(y - bounds.height * 0.84) < 1 &&
            Math.abs(x - bounds.width * 0.12) < 1
              ? 1
              : Math.abs(y - bounds.height * 0.84) < 1 &&
                  Math.abs(x - bounds.width * 0.88) < 1
                ? 2
                : 0;
          return move.call(this, x, y);
        };
        ctx.lineTo = function (x, y) {
          if (stroke) {
            if (!frames.has(stroke)) frames.set(stroke, new Set());
            frames.get(stroke)!.add(x.toFixed(3) + "," + y.toFixed(3));
            stroke = 0;
          }
          return original.call(this, x, y);
        };
        try {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return [frames.get(1)?.size ?? 0, frames.get(2)?.size ?? 0];
        } finally {
          ctx.moveTo = move;
          ctx.lineTo = original;
          ctx.clearRect = clear;
        }
      });
    await page.keyboard.up("KeyD");
    console.log(
      "Distinct string positions in 1.5s:",
      samples,
      "room updates:",
      responses - before,
    );
    for (const positions of samples)
      expect(positions).toBeGreaterThan(Math.max(15, (responses - before) * 2));
  } finally {
    await other.context().close();
  }
});
