import { expect, test } from "@playwright/test";
import {
  advance,
  payout,
  start,
  type FlightInput,
  type MatchState,
} from "../game/rules";
import { defaultLocation } from "../game/catalog";

const neutral: FlightInput = { steer: 0, line: 0 };
function duel() {
  return start({ id: "rules-check", mode: "duel", location: defaultLocation });
}
function frames(state: MatchState, count: number, input = neutral) {
  for (let frame = 0; frame < count; frame++) {
    state = advance(state, input, 1 / 60);
  }
  return state;
}

test("a sustained pull snaps once, awards the opponent, then relaunches", () => {
  const snapped = frames(duel(), 180, { steer: 0, line: 1 });
  expect(snapped.event).toBe("snap");
  expect(snapped.scores).toEqual([0, 1]);
  const relaunched = frames(snapped, 145);
  expect(relaunched.round).toBe(2);
  expect(relaunched.scores).toEqual([0, 1]);
  expect(relaunched.lost).toBeNull();
});

test("slack and separation reset an active exchange", () => {
  const state = duel();
  state.player.x = 0.8;
  state.rival.x = 0.3;
  state.player.tension = 0.6;
  const crossed = frames(state, 20);
  expect(crossed.cross).toBeTruthy();
  expect(crossed.player.progress).toBeGreaterThan(0);
  const slack = { ...crossed, player: { ...crossed.player, tension: 0.4 } };
  expect(frames(slack, 1).player.progress).toBe(0);
  const clear = { ...crossed, player: { ...crossed.player, x: 0.1 } };
  expect(frames(clear, 1).cross).toBeNull();
  expect(frames(clear, 1).player.progress).toBe(0);
});

test("a rival snap earns a point and only a win pays the selected difficulty prize", () => {
  const state = duel();
  state.rival.tension = 0.98;
  state.rival.strain = 0.84;
  const point = frames(state, 1);
  expect(point.scores).toEqual([1, 0]);
  expect(point.cuts).toBe(0);
  expect(payout(point)).toBe(0);
  const result = frames({ ...point, time: 89.99 }, 1);
  expect(result.finished).toBe(true);
  expect(result.time).toBe(90);
  expect(payout(result)).toBe(25);
  expect(payout({ ...result, cuts: 2 })).toBe(25);
  for (const [level, prize] of [
    ["easy", 25],
    ["medium", 50],
    ["hard", 100],
  ] as const) {
    expect(payout({ ...result, spec: { ...result.spec, level } })).toBe(prize);
  }
  expect(payout({ ...result, scores: [0, 1] })).toBe(0);
  expect(payout({ ...result, scores: [1, 1] })).toBe(0);
  for (const mode of ["preview", "free", "guide"] as const) {
    expect(payout({ ...result, spec: { ...result.spec, mode } })).toBe(0);
  }
  expect(frames(result, 10)).toBe(result);
});
