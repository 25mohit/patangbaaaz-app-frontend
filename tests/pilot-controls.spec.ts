import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FlightControls } from "../game/input";
import type { FlightInput } from "../game/rules";

test("FlightControls clears held pointer and keyboard input when blocked and restores on unblock", () => {
  const recorded: FlightInput[] = [];
  const listeners = new Map<string, Set<EventListener>>();
  const prevWindow = globalThis.window;

  globalThis.window = {
    addEventListener(type: string, fn: EventListener) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn);
    },
  } as unknown as Window & typeof globalThis;

  const keyEvent = (code: string) =>
    ({
      code,
      metaKey: false,
      ctrlKey: false,
      preventDefault() {},
    }) as unknown as Event;

  try {
    const controls = new FlightControls((value) => recorded.push(value));
    const stop = controls.listen();

    // Pointer hold while active emits non-neutral input
    controls.press(1, "right");
    expect(recorded.at(-1)).toEqual({ steer: 1, line: 0 });

    // Transitioning to blocked cleans up listeners and clears held input to neutral
    stop();
    expect(recorded.at(-1)).toEqual({ steer: 0, line: 0 });

    // Clearing explicitly while already blocked keeps neutral state
    controls.clear();
    expect(recorded.at(-1)).toEqual({ steer: 0, line: 0 });

    // Keyboard input while blocked must not emit anything
    const beforeBlockedKey = recorded.length;
    for (const fn of listeners.get("keydown") ?? []) {
      fn(keyEvent("ArrowRight"));
    }
    expect(recorded).toHaveLength(beforeBlockedKey);

    // Unblocking restores keyboard and pointer control
    const stopAgain = controls.listen();
    for (const fn of listeners.get("keydown") ?? []) {
      fn(keyEvent("ArrowRight"));
    }
    expect(recorded.at(-1)).toEqual({ steer: 1, line: 0 });
    stopAgain();
    expect(recorded.at(-1)).toEqual({ steer: 0, line: 0 });
  } finally {
    globalThis.window = prevWindow;
  }
});

test("PilotControls disables flight buttons, guards pointer press, and clears input when blocked", () => {
  const source = readFileSync(
    path.resolve(process.cwd(), "components/Multiplayer.tsx"),
    "utf8",
  ).replace(/\r\n/g, "\n");
  const start = source.indexOf("export function PilotControls(");
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf("function MatchCountdown(", start);
  const body = source.slice(start, end);

  expect(body).toContain("if (blocked) {\n      controls.clear();\n      return;\n    }");
  expect(body).toContain("if (blocked) return;");
  expect(body).toContain("disabled={blocked}");
});
