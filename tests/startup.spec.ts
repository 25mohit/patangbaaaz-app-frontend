import { mock } from "node:test";
import { expect, test } from "@playwright/test";
import { imageAsset } from "../components/Canvas";

class TestImage {
  static requests: TestImage[] = [];
  onload!: () => void;
  onerror!: () => void;
  decode = () => Promise.resolve();
  constructor() {
    TestImage.requests.push(this);
  }
}

const originalImage = Object.getOwnPropertyDescriptor(globalThis, "Image");

test.beforeEach(() => {
  TestImage.requests = [];
  Object.defineProperty(globalThis, "Image", {
    configurable: true,
    value: TestImage,
  });
});

test.afterEach(() => {
  mock.timers.reset();
  if (originalImage) Object.defineProperty(globalThis, "Image", originalImage);
  else Reflect.deleteProperty(globalThis, "Image");
});

test("a stalled image expires and a late error cannot evict its retry", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const first = imageAsset("stalled");
  let failure: unknown;
  void first.catch((error) => {
    failure = error;
  });
  mock.timers.tick(14_999);
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(imageAsset("stalled")).toBe(first);
  mock.timers.tick(1);
  mock.timers.reset();
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(failure).toBeInstanceOf(Error);
  const retry = imageAsset("stalled");
  expect(retry).not.toBe(first);
  const [old, current] = TestImage.requests;
  old.onerror();
  current.onload();
  expect(await retry).toBe(current);
  expect(imageAsset("stalled")).toBe(retry);
});

test("decoded images stay cached and errors allow a fresh request", async () => {
  const good = imageAsset("good");
  const bad = imageAsset("bad");
  const [image, broken] = TestImage.requests;
  image.onload();
  broken.onerror();
  await expect(bad).rejects.toThrow();
  expect(await good).toBe(image);
  expect(imageAsset("good")).toBe(good);
  const retry = imageAsset("bad");
  TestImage.requests[2].onload();
  expect(await retry).toBe(TestImage.requests[2]);
});
