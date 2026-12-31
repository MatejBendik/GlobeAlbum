import {
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  OPENFREEMAP_CORS_HEADERS,
  OPENFREEMAP_ORIGIN,
  stubOpenFreeMap,
} from "./openfreemap-stub";

type OpenFreeMapTracker = {
  requests: string[];
};

const test = base.extend<{ openFreeMap: OpenFreeMapTracker }>({
  openFreeMap: [
    async ({ context }, use) => {
      const requests = await stubOpenFreeMap(context);
      await use({ requests });
    },
    { auto: true },
  ],
});

type Box = { x: number; y: number; width: number; height: number };

function overlaps(a: Box, b: Box) {
  return (
    a.x + 1 < b.x + b.width &&
    a.x + a.width - 1 > b.x &&
    a.y + 1 < b.y + b.height &&
    a.y + a.height - 1 > b.y
  );
}

function inside(inner: Box, outer: Box) {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.width <= outer.x + outer.width + 1 &&
    inner.y + inner.height <= outer.y + outer.height + 1
  );
}

function heroLocators(page: Page) {
  const preview = page.locator(".hero-globe-composition");
  const stage = preview.locator(".hero-stage");
  const detailMap = stage.locator(".detail-map");
  const styles = preview.getByRole("group", { name: "Preview globe style" });
  return {
    preview,
    stage,
    globe: stage.locator("[data-globe-style]"),
    detailMap,
    styles,
    dotted: styles.getByRole("button", { name: "Dotted", exact: true }),
    grayscale: styles.getByRole("button", { name: "Grayscale", exact: true }),
    classic: styles.getByRole("button", { name: "Classic", exact: true }),
    resetGlobe: stage.getByRole("button", { name: "Reset globe view" }),
    zoomIn: stage.getByRole("button", { name: "Zoom in" }),
    zoomOut: stage.getByRole("button", { name: "Zoom out" }),
    parisPin: detailMap.getByRole("button", { name: "Open Paris gallery" }),
  };
}

async function openHero(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = heroLocators(page);
  await expect(hero.globe).toHaveAttribute("data-globe-style", "dotted");
  await expect(hero.stage.locator("canvas").first()).toBeVisible();
  return hero;
}

async function readZoom(detailMap: Locator) {
  const raw = await detailMap.getAttribute("data-zoom");
  if (!raw || !/^\d+(?:\.\d+)?$/.test(raw)) return Number.NaN;
  return Number(raw);
}

async function expectDetailMapReady(
  hero: ReturnType<typeof heroLocators>,
  openFreeMap: OpenFreeMapTracker,
) {
  await expect(hero.detailMap).toBeVisible();
  await expect(hero.detailMap).toHaveAttribute("data-ready", "true");
  const canvas = hero.detailMap.locator("canvas");
  await expect(canvas).toBeVisible();
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.width).toBeGreaterThan(0);
  expect(canvasBox!.height).toBeGreaterThan(0);
  await expect(hero.detailMap).toHaveAttribute("data-zoom", /^\d+(?:\.\d+)?$/);
  await expect(hero.detailMap.locator(".detail-error")).toHaveCount(0);
  await expect(hero.detailMap.locator(".detail-loading")).toHaveCount(0);
  await expect(hero.zoomIn).toBeVisible();
  await expect(hero.zoomOut).toBeVisible();
  await expect(hero.resetGlobe).toBeVisible();
  await expect(hero.parisPin).toBeVisible();
  await expect(hero.parisPin).toHaveClass(/\bdetail-pin\b/);
  await expect.poll(() => openFreeMap.requests.length).toBeGreaterThan(0);
}

test("makes no OpenFreeMap requests in Dotted style and switches directly to the detailed globe in Grayscale", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await expect(hero.dotted).toHaveAttribute("aria-pressed", "true");
  await expect(hero.detailMap).toBeHidden();

  const stageBox = (await hero.stage.boundingBox())!;
  await page.mouse.move(
    stageBox.x + stageBox.width / 2,
    stageBox.y + stageBox.height / 2,
  );
  for (let step = 0; step < 6; step += 1) {
    await page.mouse.wheel(0, -180);
  }
  await hero.resetGlobe.click();

  await expect(hero.globe).toHaveAttribute("data-globe-style", "dotted");
  await expect(hero.detailMap).toBeHidden();
  expect(openFreeMap.requests).toEqual([]);

  // Switching to Grayscale immediately renders the detailed MapLibre globe without a separate overview renderer.
  await hero.grayscale.click();
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap).toHaveAttribute("data-globe-style", "atlas");
  await expect(hero.stage.locator("canvas")).toHaveCount(1);

  // Switching back to Dotted unmounts the vector globe and stops tile requests.
  await hero.dotted.click();
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "dotted");
  await expect(hero.dotted).toHaveAttribute("aria-pressed", "true");

  const countAfterReturnToDotted = openFreeMap.requests.length;
  await page.mouse.move(
    stageBox.x + stageBox.width / 2,
    stageBox.y + stageBox.height / 2,
  );
  for (let step = 0; step < 4; step += 1) {
    await page.mouse.wheel(0, -180);
  }
  await hero.resetGlobe.click();
  await expect(hero.detailMap).toBeHidden();
  expect(openFreeMap.requests.length).toBe(countAfterReturnToDotted);
  expect(errors).toEqual([]);
});

test("renders Grayscale directly at overview zoom, zooms via controls, and reopens the Paris gallery", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await hero.grayscale.click();
  await expect(hero.grayscale).toHaveAttribute("aria-pressed", "true");
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap).toHaveAttribute("data-style", "atlas");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "light");

  const [mapBox, pinBox] = await Promise.all([
    hero.detailMap.boundingBox(),
    hero.parisPin.boundingBox(),
  ]);
  expect(mapBox).not.toBeNull();
  expect(pinBox).not.toBeNull();
  expect(inside(pinBox!, mapBox!)).toBe(true);

  const baseZoom = await readZoom(hero.detailMap);
  expect(baseZoom).toBeGreaterThanOrEqual(0.7);
  expect(baseZoom).toBeLessThanOrEqual(2.5);

  await hero.zoomIn.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeGreaterThan(baseZoom);
  const zoomedIn = await readZoom(hero.detailMap);

  await hero.zoomOut.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeLessThan(zoomedIn);

  // Opening and closing the Paris gallery keeps the detailed globe active and allows reopening.
  const gallery = page.getByRole("dialog", { name: "Paris" });
  await hero.parisPin.click();
  await expect(gallery).toBeVisible();
  await expect(gallery.locator(".gallery-main-image")).toBeVisible();
  await gallery.getByRole("button", { name: "Close dialog" }).click();
  await expect(gallery).toHaveCount(0);
  await expect(hero.detailMap).toBeVisible();
  await expect(hero.parisPin).toBeVisible();

  await hero.parisPin.click();
  await expect(gallery).toBeVisible();
  await expect(gallery.locator(".gallery-main-image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toHaveCount(0);
  await expect(hero.detailMap).toBeVisible();
  expect(errors).toEqual([]);
});

test("supports Classic style, theme switching, and reset to overview zoom without remounting", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await hero.classic.click();
  await expect(hero.classic).toHaveAttribute("aria-pressed", "true");
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap).toHaveAttribute("data-style", "orbit");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "dark");
  await expect(hero.detailMap).toHaveAttribute("data-globe-theme", "dark");
  await expect(hero.classic).toHaveAttribute("aria-pressed", "true");

  // Switching style and theme updates the vector globe live without losing pins.
  await hero.grayscale.click();
  await expect(hero.grayscale).toHaveAttribute("aria-pressed", "true");
  await expect(hero.classic).toHaveAttribute("aria-pressed", "false");
  await expect(hero.detailMap).toHaveAttribute("data-style", "atlas");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "dark");
  await expect(hero.parisPin).toBeVisible();

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "light");
  await expect(hero.parisPin).toBeVisible();

  await hero.classic.click();
  await expect(hero.detailMap).toHaveAttribute("data-style", "orbit");
  const overviewZoomValue = await readZoom(hero.detailMap);

  await hero.zoomIn.click();
  await hero.zoomIn.click();
  await expect
    .poll(() => readZoom(hero.detailMap))
    .toBeGreaterThan(overviewZoomValue + 1);

  await hero.resetGlobe.click();
  await expect
    .poll(() => readZoom(hero.detailMap))
    .toBeCloseTo(overviewZoomValue, 1);
  await expect(hero.detailMap).toBeVisible();
  await expect(hero.detailMap).toHaveAttribute("data-style", "orbit");
  expect(errors).toEqual([]);
});

test("keeps detail map controls and pins usable on a narrow mobile viewport", async ({
  page,
  openFreeMap,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const mobileWidth = 375;
  await page.setViewportSize({ width: mobileWidth, height: 812 });
  const hero = await openHero(page);
  const tapOrClick = async (locator: Locator) => {
    if (testInfo.project.name === "mobile") await locator.tap();
    else await locator.click();
  };

  await tapOrClick(hero.grayscale);
  await expectDetailMapReady(hero, openFreeMap);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(mobileWidth);

  const [stageBox, canvasBox, resetBox, zoomInBox, zoomOutBox, pinBox] =
    await Promise.all([
      hero.stage.boundingBox(),
      hero.detailMap.locator("canvas").boundingBox(),
      hero.resetGlobe.boundingBox(),
      hero.zoomIn.boundingBox(),
      hero.zoomOut.boundingBox(),
      hero.parisPin.boundingBox(),
    ]);

  expect(stageBox).not.toBeNull();
  for (const box of [canvasBox, resetBox, zoomInBox, zoomOutBox, pinBox]) {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(mobileWidth + 1);
    expect(inside(box!, stageBox!)).toBe(true);
  }
  expect(overlaps(resetBox!, zoomInBox!)).toBe(false);
  expect(overlaps(resetBox!, zoomOutBox!)).toBe(false);
  expect(overlaps(zoomInBox!, zoomOutBox!)).toBe(false);

  const baseZoom = await readZoom(hero.detailMap);
  await tapOrClick(hero.zoomIn);
  await expect.poll(() => readZoom(hero.detailMap)).toBeGreaterThan(baseZoom);

  const gallery = page.getByRole("dialog", { name: "Paris" });
  await tapOrClick(hero.parisPin);
  await expect(gallery).toBeVisible();
  await expect(gallery.locator(".gallery-main-image")).toBeVisible();
  await tapOrClick(gallery.getByRole("button", { name: "Close dialog" }));
  await expect(gallery).toHaveCount(0);

  // Reopen on mobile to verify touch/pointer state is not lost after closing the dialog.
  await tapOrClick(hero.parisPin);
  await expect(gallery).toBeVisible();
  await tapOrClick(gallery.getByRole("button", { name: "Close dialog" }));
  await expect(gallery).toHaveCount(0);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(mobileWidth);
  expect(errors).toEqual([]);
});

test("zooms smoothly via wheel without switching renderers and resets cleanly", async ({
  page,
  openFreeMap,
}) => {
  const hero = await openHero(page);
  await hero.grayscale.click();
  await expectDetailMapReady(hero, openFreeMap);

  const startZoom = await readZoom(hero.detailMap);
  const stageBox = (await hero.stage.boundingBox())!;
  await page.mouse.move(
    stageBox.x + stageBox.width / 2,
    stageBox.y + stageBox.height / 2,
  );
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, -350);
  }
  await expect.poll(() => readZoom(hero.detailMap)).toBeGreaterThan(startZoom);
  await expect(hero.stage.locator("canvas")).toHaveCount(1);

  await hero.resetGlobe.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeCloseTo(startZoom, 1);
});

test("recovers from a tile service failure without losing gallery access", async ({
  page,
  openFreeMap,
}) => {
  const hero = await openHero(page);
  await page.route(
    OPENFREEMAP_ORIGIN + "/planet",
    (route) =>
      route.fulfill({
        status: 503,
        headers: OPENFREEMAP_CORS_HEADERS,
        body: "Unavailable",
      }),
    { times: 1 },
  );
  await hero.classic.click();
  await expect(hero.detailMap.getByRole("status")).toContainText(
    "Map detail unavailable",
  );
  await hero.detailMap.getByRole("button", { name: "Retry" }).click();
  await expectDetailMapReady(hero, openFreeMap);
  await hero.parisPin.click();
  await expect(page.getByRole("dialog", { name: "Paris" })).toBeVisible();
});

test("keeps a single detail map through repeated style changes and street zoom", async ({
  page,
  openFreeMap,
}) => {
  const hero = await openHero(page);
  await hero.grayscale.click();
  await expectDetailMapReady(hero, openFreeMap);
  const canvas = hero.detailMap.locator("canvas");
  const startZoom = await readZoom(hero.detailMap);

  for (let i = 0; i < 18; i++) await hero.zoomIn.click();
  await expect(hero.detailMap).toHaveAttribute("data-zoom", "18.00");

  for (let i = 0; i < 3; i++) {
    await hero.classic.click();
    await hero.grayscale.click();
  }
  await expect(canvas).toHaveCount(1);
  await expect(hero.detailMap).toHaveAttribute("data-zoom", "18.00");
  await expect(hero.parisPin).toBeVisible();
  expect(
    openFreeMap.requests.filter((url) => url.endsWith("/planet")),
  ).toHaveLength(1);

  await hero.resetGlobe.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeCloseTo(startZoom, 1);
  await expect(canvas).toHaveCount(1);
});

test("offers retry when metadata succeeds but every vector tile fails", async ({
  page,
  openFreeMap,
}) => {
  const hero = await openHero(page);
  const pattern = OPENFREEMAP_ORIGIN + "/planet/**/*.pbf";
  await page.route(pattern, (route) =>
    route.fulfill({
      status: 503,
      headers: OPENFREEMAP_CORS_HEADERS,
      body: "Unavailable",
    }),
  );
  await hero.grayscale.click();
  await expect(hero.detailMap.getByRole("status")).toContainText(
    "Map detail unavailable",
  );
  await page.unroute(pattern);
  await hero.detailMap.getByRole("button", { name: "Retry" }).click();
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap.locator(".detail-error")).toHaveCount(0);
});
