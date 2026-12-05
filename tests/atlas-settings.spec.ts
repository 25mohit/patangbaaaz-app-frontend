import { expect, test } from "./member";

test("city map drag stays bounded, moves both pins and preserves city selection", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Play now" }).click();
  const pin = page.getByRole("button", { name: "Ahmedabad, Gujarat" });
  const map = page.locator(".world-canvas");
  const initial = (await pin.boundingBox())!;
  const canvas = (await map.boundingBox())!;
  await pin.hover();
  await page.mouse.down();
  await page.mouse.move(initial.x + 430, initial.y + 160, { steps: 6 });
  await page.mouse.up();
  const shifted = (await pin.boundingBox())!;
  const moved = (await map.boundingBox())!;
  expect(shifted.x - initial.x).toBeCloseTo(moved.x - canvas.x, 0);
  expect(shifted.y - initial.y).toBeCloseTo(moved.y - canvas.y, 0);
  expect(moved.x - canvas.x).toBeCloseTo(page.viewportSize()!.width * 0.06, 0);
  expect(moved.y - canvas.y).toBeCloseTo(page.viewportSize()!.height * 0.06, 0);
  await pin.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Maninagar" })).toBeVisible();
  await page.getByRole("button", { name: "Cities" }).click();
  await page.getByRole("button", { name: "Jaipur, Rajasthan" }).click();
  await expect(page.getByRole("button", { name: "Raja Park" })).toBeVisible();
});

test("phone settings equip owned gear and persist sky and clothing across sessions", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const id of ["mor", "indigo"]) {
    const result = await page.request.post("/api/auth/pilot/buy-gear", {
      data: { id },
      headers: { origin: new URL(page.url()).origin },
    });
    expect(result.ok()).toBe(true);
  }
  await page.reload();
  const open = page.getByRole("button", { name: "Player settings" });
  await open.click();
  const settings = page.getByRole("dialog", { name: "Player settings" });
  const choose = (name: string) =>
    settings.getByRole("button", { name, exact: true });
  await expect(settings).toHaveCSS("height", "844px");
  await expect(settings).toHaveCSS("width", "390px");
  await expect(choose("Kurta")).toHaveAttribute("aria-pressed", "true");
  await choose("Gujarati Kediyu").click();
  await expect(
    settings.getByRole("img", { name: "Gujarati Kediyu" }),
  ).toBeVisible();
  await choose("Patang").click();
  await expect(
    settings.getByRole("group", { name: "Patang choices" }).getByRole("button"),
  ).toHaveCount(2);
  await choose("Peacock Blue").click();
  await choose("Manjha").click();
  await choose("Indigo Manjha").click();
  await choose("Sky").click();
  await expect(choose("Golden sunset")).toHaveAttribute("aria-pressed", "true");
  await choose("Violet dusk").click();
  // Open the same account on a fresh device with only its session cookie.
  const second = await browser.newContext({
    baseURL,
    storageState: { cookies: await page.context().cookies(), origins: [] },
  });
  try {
    const device = await second.newPage();
    await expect
      .poll(async () => {
        const saved = await page.request.get("/api/auth/pilot/wallet");
        return (await saved.json()).preferences?.sky;
      })
      .toBe("dusk");
    await device.goto("/");
    await device.getByRole("button", { name: "Player settings" }).click();
    await device.getByRole("button", { name: "Sky", exact: true }).click();
    await expect(
      device.getByRole("button", { name: "Violet dusk", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await device.getByRole("button", { name: "Patang", exact: true }).click();
    await expect(
      device.getByRole("button", { name: "Peacock Blue", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  } finally {
    await second.close();
  }
  await page.reload();
  await open.click();
  for (const [category, selected] of [
    ["Avatar", "Gujarati Kediyu"],
    ["Patang", "Peacock Blue"],
    ["Manjha", "Indigo Manjha"],
    ["Sky", "Violet dusk"],
  ]) {
    await choose(category).click();
    await expect(choose(selected)).toHaveAttribute("aria-pressed", "true");
    await expect(
      settings.getByRole("img", { name: selected, exact: true }),
    ).toBeVisible();
  }
  await choose("Sound").click();
  await expect(settings.getByRole("slider")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".wallet")).toHaveAttribute(
    "aria-label",
    "980 coins",
  );
  await page.getByRole("button", { name: "Play now" }).click();
  await page.getByRole("button", { name: "Ahmedabad, Gujarat" }).click();
  await page.getByRole("button", { name: "Maninagar" }).click();
  await page.getByRole("button", { name: "Launch flight" }).click();
  await page.getByRole("button", { name: "Skip guide" }).click();
  await page.getByRole("button", { name: "Open menu" }).click();
  await open.click();
  await choose("Sky").click();
  await choose("Blue sky").click();
  await settings.getByRole("button", { name: "Close dialog" }).click();
  await expect(page.getByRole("region", { name: "Free Flight" })).toBeVisible();
});

test.describe("touch atlas", () => {
  test.use({
    viewport: { width: 320, height: 700 },
    isMobile: true,
    hasTouch: true,
  });
  test("dragging a city pin keeps the atlas open and both cities reachable", async ({
    page,
  }, info) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Play now" }).tap();
    const jaipur = page.getByRole("button", { name: "Jaipur, Rajasthan" });
    const before = (await jaipur.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const start = {
      x: before.x + before.width / 2,
      y: before.y + before.height / 2,
    };
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [start],
    });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: start.x + 48, y: start.y - 80 }],
    });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(
      page.getByRole("heading", { name: "Choose a city" }),
    ).toBeVisible();
    const after = (await jaipur.boundingBox())!;
    expect(after.x).toBeGreaterThan(before.x);
    expect(after.y).toBeLessThan(before.y);
    await jaipur.tap();
    await expect(page.getByRole("button", { name: "Raja Park" })).toBeVisible();
    await page.getByRole("button", { name: "Open menu" }).tap();
    await page.getByRole("button", { name: "Player settings" }).tap();
    await page.getByRole("button", { name: "Gujarati Kediyu" }).tap();
    await page.screenshot({ path: info.outputPath("phone-settings.png") });
    await expect(
      page.getByRole("img", { name: "Gujarati Kediyu" }),
    ).toBeInViewport();
  });
});

test("settings place categories to the left and thumbnails below each preview", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Player settings" }).click();
  const settings = page.getByRole("dialog", { name: "Player settings" });
  for (const size of [
    { width: 1440, height: 900 },
    { width: 740, height: 360 },
  ]) {
    await page.setViewportSize(size);
    for (const category of ["Avatar", "Patang", "Manjha", "Sky"]) {
      await settings
        .getByRole("button", { name: category, exact: true })
        .click();
      const nav = (await settings.getByRole("navigation").boundingBox())!;
      const stage = (await settings
        .getByRole("region", { name: category + " preview" })
        .boundingBox())!;
      const tray = (await settings
        .getByRole("group", { name: category + " choices" })
        .boundingBox())!;
      expect(stage.x).toBeGreaterThanOrEqual(nav.x + nav.width - 1);
      expect(tray.y).toBeGreaterThanOrEqual(stage.y + stage.height - 1);
      expect(tray.y + tray.height).toBeCloseTo(size.height, 0);
      expect(await settings.boundingBox()).toEqual({ x: 0, y: 0, ...size });
      if (category === "Patang")
        await page.screenshot({
          path: info.outputPath("patang-" + size.width + ".png"),
        });
    }
  }
});

test("sky scenery follows the pointer, recenters, and respects reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Player settings" }).click();
  await page.getByRole("button", { name: "Sky", exact: true }).click();
  const stage = page.getByRole("region", { name: "Sky preview" });
  const sky = page.locator(".showroom-scenery");
  const tray = page.getByRole("group", { name: "Sky choices" });
  const menu = page.getByRole("navigation", { name: "Settings categories" });
  const trayBox = await tray.boundingBox();
  const menuBox = await menu.boundingBox();
  const bounds = (await stage.boundingBox())!;
  const horizontalShift = () =>
    sky.evaluate(
      (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41,
    );
  for (const x of [0.9, 0.1]) {
    await page.mouse.move(
      bounds.x + bounds.width * x,
      bounds.y + bounds.height * 0.35,
    );
    await expect
      .poll(async () => Math.sign(await horizontalShift()))
      .toBe(x > 0.5 ? -1 : 1);
  }
  expect(await tray.boundingBox()).toEqual(trayBox);
  expect(await menu.boundingBox()).toEqual(menuBox);
  await page.getByRole("button", { name: "Blue sky" }).click();
  await expect.poll(horizontalShift).toBe(0);
  await expect(sky).toHaveAccessibleName("Blue sky");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stage.hover();
  await expect(sky).toHaveCSS("transform", "none");
});

test("sky scenery settles when a touch drag ends", async ({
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
    await page.getByRole("button", { name: "Sky", exact: true }).tap();
    const stage = (await page
      .getByRole("region", { name: "Sky preview" })
      .boundingBox())!;
    const sky = page.locator(".showroom-scenery");
    const shift = () =>
      sky.evaluate(
        (el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41,
      );
    const touch = await context.newCDPSession(page);
    for (const [type, x] of [
      ["touchStart", 0.5],
      ["touchMove", 0.8],
    ] as const) {
      await touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: [
          { x: stage.x + stage.width * x, y: stage.y + stage.height * 0.5 },
        ],
      });
    }
    await expect.poll(shift).toBeLessThan(-0.5);
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(shift).toBe(0);
  } finally {
    await context.close();
  }
});
