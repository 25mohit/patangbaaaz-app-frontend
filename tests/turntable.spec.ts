import { expect, test } from "./member";

test.use({
  viewport: { width: 900, height: 600 },
  launchOptions: {
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
});
test.describe("3D showroom", () => {
  test("rotate each model with a mouse or keyboard and reset its view", async ({
    page,
  }, info) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Player settings" }).click();
    const preview = page.locator(".turntable-canvas");
    for (const [category, label] of [
      ["Avatar", "Kurta"],
      ["Patang", "Suraj Patang"],
      ["Manjha", "Cotton Manjha"],
    ]) {
      await page.getByRole("button", { name: category, exact: true }).click();
      await expect(preview).toHaveAttribute("aria-hidden", "false");
      await expect(preview).toHaveAccessibleName(label);
      await preview.focus();
      await page.keyboard.press("Home");
      const box = (await preview.boundingBox())!;
      const snap = () =>
        page.screenshot({
          clip: {
            x: box.x + box.width * 0.28,
            y: box.y + box.height * 0.22,
            width: box.width * 0.44,
            height: box.height * 0.56,
          },
        });
      const front = await snap();
      await page.keyboard.press("ArrowRight");
      await expect.poll(async () => (await snap()).equals(front)).toBe(false);
      await page.mouse.move(
        box.x + box.width * 0.25,
        box.y + box.height * 0.45,
      );
      await page.mouse.down();
      const beforeDrag = await snap();
      await page.mouse.move(
        box.x + box.width * 0.65,
        box.y + box.height * 0.52,
        { steps: 5 },
      );
      await page.mouse.up();
      expect((await snap()).equals(beforeDrag)).toBe(false);
      await page.keyboard.press("Home");
      expect((await snap()).equals(front)).toBe(true);
      await page.screenshot({ path: info.outputPath(category + ".png") });
    }
  });
  test("a finger drag rotates the equipped outfit", async ({
    browser,
    baseURL,
    storageState,
  }) => {
    const context = await browser.newContext({
      storageState,
      baseURL,
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    try {
      const page = await context.newPage();
      await page.goto("/");
      await page.getByRole("button", { name: "Player settings" }).tap();
      await page.getByRole("button", { name: "Gujarati Kediyu" }).tap();
      const preview = page.locator(".turntable-canvas");
      await expect(preview).toHaveAttribute("aria-hidden", "false");
      await expect(preview).toHaveAccessibleName("Gujarati Kediyu");
      const before = await preview.screenshot();
      const box = (await preview.boundingBox())!;
      const cdp = await context.newCDPSession(page);
      for (const [type, fraction] of [
        ["touchStart", 0.25],
        ["touchMove", 0.5],
        ["touchMove", 0.75],
      ] as const) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: [
            { x: box.x + box.width * fraction, y: box.y + box.height * 0.5 },
          ],
        });
      }
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      expect((await preview.screenshot()).equals(before)).toBe(false);
    } finally {
      await context.close();
    }
  });
});

test("equipment previews and selections work without WebGL", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      if (args[0].startsWith("webgl")) return null;
      return Reflect.apply(original, this, args);
    } as typeof original;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Player settings" }).click();
  await page.getByRole("button", { name: "Gujarati Kediyu" }).click();
  await expect(page.locator(".turntable-fallback")).toHaveAccessibleName(
    "Gujarati Kediyu",
  );
  await expect(page.getByText("Drag to rotate")).toHaveCount(0);
  await page.getByRole("button", { name: "Manjha", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Cotton Manjha", exact: true }),
  ).toBeVisible();
});
