import { test, expect } from "@playwright/test";
import { FlightGuide } from "../game/guide";
import { defaultLocation } from "../game/catalog";
import { payout, type FlightInput } from "../game/rules";
const idle: FlightInput = { steer: 0, line: 0 };
const left: FlightInput = { steer: -1, line: 0 },
  right: FlightInput = { steer: 1, line: 0 };
const pull: FlightInput = { steer: 0, line: 1 },
  release: FlightInput = { steer: 0, line: -1 };
const trial = () =>
  new FlightGuide({ id: "trial", mode: "guide", location: defaultLocation });
function frames(g: FlightGuide, n: number, input = idle) {
  for (let i = 0; i < n; i++) g.step(input, 1 / 60);
}
function perform(g: FlightGuide, index: number, input: FlightInput) {
  expect(g.lesson()).toMatchObject({ index, phase: "trying" });
  for (let i = 0; i < 180 && g.lesson().phase === "trying"; i++)
    g.step(input, 1 / 60);
  expect(g.lesson()).toMatchObject({ index, phase: "checked" });
  frames(g, 50);
}
test("wind, unrelated inputs and keys held before a prompt cannot finish it", () => {
  const g = trial();
  frames(g, 3600);
  frames(g, 120, right);
  frames(g, 60, pull);
  expect(g.lesson()).toEqual({
    index: 0,
    phase: "trying",
    releaseFirst: false,
  });
  frames(g, 12, left);
  frames(g, 60, right);
  expect(g.lesson()).toEqual({ index: 1, phase: "trying", releaseFirst: true });
  frames(g, 120, right);
  expect(g.lesson().phase).toBe("trying");
  frames(g, 1);
  perform(g, 1, right);
});
test("all four controls are checked in sequence before a real, zero-reward cut", () => {
  const g = trial();
  perform(g, 0, left);
  perform(g, 1, right);
  perform(g, 2, pull);
  perform(g, 3, release);
  expect(g.snapshot().spec.mode).toBe("guide");
  expect(g.snapshot().player.tension).toBeGreaterThan(0.47);
  frames(g, 1800);
  expect(g.snapshot().cuts).toBe(0);
  frames(g, 72, right);
  frames(g, 180);
  expect(g.lesson()).toMatchObject({ index: 4, phase: "complete" });
  expect(g.snapshot().cuts).toBe(1);
  expect(payout(g.snapshot())).toBe(0);
  frames(g, 600);
  expect(g.snapshot().cuts).toBe(1);
});
