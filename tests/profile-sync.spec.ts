import { mock } from "node:test";
import { expect, test } from "@playwright/test";
import { profiles, saveKey, starter } from "../game/profile";

type RequestBody = {
  owner: string;
  initial: Record<string, unknown>;
  changes: Record<string, unknown>;
};
type Pending = {
  body: RequestBody;
  signal: AbortSignal | null | undefined;
  resolve: (response: Response) => void;
  reject: (error: Error) => void;
};
const requests: Pending[] = [];
const globals = ["localStorage", "sessionStorage"] as const;
const original = globals.map((name) =>
  Object.getOwnPropertyDescriptor(globalThis, name),
);
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
async function tick(ms: number) {
  mock.timers.tick(ms);
  await settle();
}
function response(request: Pending, preferences = request.body.initial) {
  return Response.json({
    owner: request.body.owner,
    preferences: { ...preferences, ...request.body.changes },
    owned: starter.owned,
  });
}
function updateMusic(music: number) {
  profiles.update((p) => ({ ...p, settings: { ...p.settings, music } }));
}
function pending(owner: string) {
  return JSON.parse(sessionStorage.getItem(saveKey + ".pending." + owner) || "{}");
}

test.beforeEach(() => {
  requests.length = 0;
  for (const name of globals)
    Object.defineProperty(globalThis, name, { configurable: true, value: storage() });
  profiles.select();
  mock.timers.enable({ apis: ["setTimeout"] });
  mock.method(globalThis, "fetch", (_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((resolve, reject) => {
      const signal = init?.signal;
      requests.push({ body: JSON.parse(String(init?.body)), signal, resolve, reject });
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  });
});

test.afterEach(() => {
  profiles.select();
  mock.timers.reset();
  mock.restoreAll();
  globals.forEach((name, index) => {
    const descriptor = original[index];
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  });
});

test("a stalled POST expires and retries the latest queued preference", async () => {
  profiles.select("pilot-timeout");
  await tick(0);
  expect(requests).toHaveLength(1);
  updateMusic(0.2);
  await tick(0);
  expect(requests).toHaveLength(1);
  await tick(7_999);
  expect(requests[0].signal?.aborted).not.toBe(true);
  await tick(1);
  expect(pending("pilot-timeout")).toEqual({ music: 0.2 });
  await tick(4_999);
  expect(requests).toHaveLength(1);
  await tick(1);
  expect(requests).toHaveLength(2);
  expect(requests[0].signal?.aborted).toBe(true);
  expect(requests[1].body.changes).toEqual({ music: 0.2 });
  updateMusic(0.3);
  requests[1].resolve(response(requests[1]));
  await settle();
  expect(profiles.read().settings.music).toBe(0.3);
  await tick(0);
  expect(requests).toHaveLength(3);
  expect(requests[2].body.changes).toEqual({ music: 0.3 });
  requests[2].resolve(response(requests[2]));
  await settle();
  expect(pending("pilot-timeout")).toEqual({});
  await tick(13_000);
  expect(requests).toHaveLength(3);
});

test("normal rejection retries, and a late previous-pilot response is ignored", async () => {
  profiles.select("pilot-old");
  await tick(0);
  requests[0].reject(new Error("offline"));
  await settle();
  await tick(4_999);
  expect(requests).toHaveLength(1);
  await tick(1);
  expect(requests).toHaveLength(2);
  profiles.select("pilot-new");
  await tick(0);
  expect(requests).toHaveLength(3);
  requests[2].resolve(response(requests[2], { ...requests[2].body.initial, music: 0.7 }));
  await settle();
  requests[1].resolve(response(requests[1], { ...requests[1].body.initial, music: 0.1 }));
  await settle();
  expect(profiles.scope()).toBe("pilot-new");
  expect(profiles.read().settings.music).toBe(0.7);
  await tick(13_000);
  expect(requests).toHaveLength(3);
});

test("a response with stalled JSON keeps its deadline through body parsing", async () => {
  profiles.select("pilot-body");
  await tick(0);
  const first = requests[0];
  const stalledBody = new Promise<never>((_resolve, reject) => {
    first.signal?.addEventListener("abort", () => reject(first.signal?.reason), {
      once: true,
    });
  });
  first.resolve(Object.assign(response(first), { json: () => stalledBody }));
  await settle();
  updateMusic(0.4);
  await tick(0);
  await tick(8_000);
  expect(first.signal?.aborted).toBe(true);
  await tick(5_000);
  expect(requests).toHaveLength(2);
  expect(requests[1].body.changes).toEqual({ music: 0.4 });
  requests[1].resolve(response(requests[1]));
  await settle();
  expect(profiles.read().settings.music).toBe(0.4);
  expect(pending("pilot-body")).toEqual({});
});
