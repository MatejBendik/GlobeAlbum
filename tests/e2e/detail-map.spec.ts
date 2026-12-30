import { readFileSync } from "node:fs";
import {
  test as base,
  expect,
  type Locator,
  type Page,
  type Route,
} from "@playwright/test";

const OPENFREEMAP_ORIGIN = "https://tiles.openfreemap.org";
const CORS_HEADERS = { "access-control-allow-origin": "*" };
const BLANK_PBF = Buffer.alloc(0);
const TINY_PNG = readFileSync(new URL("../fixtures/tiny.png", import.meta.url));

const MINIMAL_TILEJSON = {
  tilejson: "3.0.0",
  name: "OpenFreeMap test fixture",
  scheme: "xyz",
  tiles: [`${OPENFREEMAP_ORIGIN}/planet/{z}/{x}/{y}.pbf`],
  minzoom: 0,
  maxzoom: 14,
  bounds: [-180, -85.0511, 180, 85.0511],
  center: [2.3522, 48.8566, 6],
  attribution: "© OpenFreeMap",
  vector_layers: [
    { id: "water", fields: {} },
    { id: "waterway", fields: {} },
    { id: "water_name", fields: {} },
    { id: "landcover", fields: {} },
    { id: "landuse", fields: {} },
    { id: "park", fields: {} },
    { id: "boundary", fields: {} },
    { id: "transportation", fields: {} },
    { id: "transportation_name", fields: {} },
    { id: "building", fields: {} },
    { id: "place", fields: {} },
  ],
};

const MINIMAL_STYLE_JSON = {
  version: 8,
  name: "OpenFreeMap test style",
  sources: {
    openfreemap: {
      type: "vector",
      url: `${OPENFREEMAP_ORIGIN}/planet`,
    },
  },
  glyphs: `${OPENFREEMAP_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#f4f3ee" },
    },
  ],
};

async function fulfillOpenFreeMap(route: Route) {
  const request = route.request();
  if (request.method() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        ...CORS_HEADERS,
        "access-control-allow-methods": "GET, HEAD, OPTIONS",
      },
    });
    return;
  }

  const { pathname } = new URL(request.url());
  if (pathname.endsWith(".pbf") || pathname.endsWith(".mvt")) {
    await route.fulfill({
      status: 200,
      headers: CORS_HEADERS,
      contentType: "application/x-protobuf",
      body: BLANK_PBF,
    });
    return;
  }
  if (pathname.endsWith(".png")) {
    await route.fulfill({
      status: 200,
      headers: CORS_HEADERS,
      contentType: "image/png",
      body: TINY_PNG,
    });
    return;
  }
  if (pathname.startsWith("/sprites/") && pathname.endsWith(".json")) {
    await route.fulfill({
      status: 200,
      headers: CORS_HEADERS,
      contentType: "application/json",
      body: "{}",
    });
    return;
  }
  if (pathname.startsWith("/styles/")) {
    await route.fulfill({
      status: 200,
      headers: CORS_HEADERS,
      contentType: "application/json",
      body: JSON.stringify(MINIMAL_STYLE_JSON),
    });
    return;
  }
  await route.fulfill({
    status: 200,
    headers: CORS_HEADERS,
    contentType: "application/json",
    body: JSON.stringify(MINIMAL_TILEJSON),
  });
}

type OpenFreeMapTracker = {
  requests: string[];
};

const test = base.extend<{ openFreeMap: OpenFreeMapTracker }>({
  openFreeMap: [
    async ({ context }, use) => {
      const requests: string[] = [];
      await context.route(`${OPENFREEMAP_ORIGIN}/**`, async (route) => {
        requests.push(route.request().url());
        await fulfillOpenFreeMap(route);
      });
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
    minimal: styles.getByRole("button", { name: "Minimal", exact: true }),
    classic: styles.getByRole("button", { name: "Classic", exact: true }),
    zoomToPlace: stage.getByRole("button", { name: "Zoom to place" }),
    backToGlobe: stage.getByRole("button", { name: "Back to globe" }),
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

async function readPostcardScale(globe: Locator) {
  return globe.evaluate((element) =>
    Number.parseFloat(
      getComputedStyle(element).getPropertyValue("--postcard-scale"),
    ),
  );
}

async function expectDetailMapReady(
  hero: ReturnType<typeof heroLocators>,
  openFreeMap: OpenFreeMapTracker,
) {
  await expect(hero.detailMap).toBeVisible();
  const canvas = hero.detailMap.locator("canvas");
  await expect(canvas).toBeVisible();
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.width).toBeGreaterThan(0);
  expect(canvasBox!.height).toBeGreaterThan(0);
  await expect(hero.detailMap).toHaveAttribute("data-zoom", /^\d+(?:\.\d+)?$/);
  await expect(hero.detailMap.locator(".detail-error")).toHaveCount(0);
  await expect(hero.backToGlobe).toBeVisible();
  await expect(hero.zoomIn).toBeVisible();
  await expect(hero.zoomOut).toBeVisible();
  await expect(hero.parisPin).toBeVisible();
  await expect(hero.parisPin).toHaveClass(/\bdetail-pin\b/);
  await expect.poll(() => openFreeMap.requests.length).toBeGreaterThan(0);
}

test("makes no OpenFreeMap requests in Dotted style", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await expect(hero.dotted).toHaveAttribute("aria-pressed", "true");
  await expect(hero.zoomToPlace).toHaveCount(0);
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

  // Switching back to Dotted while the detail map is open closes it and stops tile requests.
  await hero.minimal.click();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");
  await hero.zoomToPlace.click();
  await expectDetailMapReady(hero, openFreeMap);

  await hero.dotted.click();
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "dotted");
  await expect(hero.dotted).toHaveAttribute("aria-pressed", "true");
  await expect(hero.zoomToPlace).toHaveCount(0);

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

test("opens the detail map from Minimal, zooms via controls, and reopens the Paris gallery", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await hero.minimal.click();
  await expect(hero.minimal).toHaveAttribute("aria-pressed", "true");
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");

  await hero.zoomToPlace.click();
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
  expect(baseZoom).toBeGreaterThan(0);

  await hero.zoomIn.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeGreaterThan(baseZoom);
  const zoomedIn = await readZoom(hero.detailMap);

  await hero.zoomOut.click();
  await expect.poll(() => readZoom(hero.detailMap)).toBeLessThan(zoomedIn);

  // Opening and closing the Paris gallery must keep the detail map active and allow reopening.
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

  await hero.backToGlobe.click();
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");
  await expect(hero.minimal).toHaveAttribute("aria-pressed", "true");
  await expect(hero.zoomToPlace).toBeVisible();
  expect(errors).toEqual([]);
});

test("supports Classic style, resets back to the overview globe, and retains theme and style", async ({
  page,
  openFreeMap,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const hero = await openHero(page);
  await hero.classic.click();
  await expect(hero.classic).toHaveAttribute("aria-pressed", "true");
  await expect(hero.globe).toHaveAttribute("data-globe-style", "orbit");

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(hero.globe).toHaveAttribute("data-globe-theme", "dark");

  await hero.zoomToPlace.click();
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap).toHaveAttribute("data-style", "orbit");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(hero.classic).toHaveAttribute("aria-pressed", "true");

  // Switching style and theme while in the detail map updates it live and persists back on the globe.
  await hero.minimal.click();
  await expect(hero.minimal).toHaveAttribute("aria-pressed", "true");
  await expect(hero.classic).toHaveAttribute("aria-pressed", "false");
  await expect(hero.detailMap).toHaveAttribute("data-style", "atlas");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "dark");
  await expect(hero.parisPin).toBeVisible();

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "light");
  await expect(hero.parisPin).toBeVisible();

  await hero.backToGlobe.click();
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");
  await expect(hero.globe).toHaveAttribute("data-globe-theme", "light");
  await expect(hero.minimal).toHaveAttribute("aria-pressed", "true");

  // Return to Classic + dark, zoom in, go back to globe, and reset to the overview distance.
  await hero.classic.click();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "orbit");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(hero.globe).toHaveAttribute("data-globe-theme", "dark");

  await hero.zoomToPlace.click();
  await expectDetailMapReady(hero, openFreeMap);
  const initialZoom = await readZoom(hero.detailMap);
  await hero.zoomIn.click();
  await expect
    .poll(() => readZoom(hero.detailMap))
    .toBeGreaterThan(initialZoom);
  const zoomedIn = await readZoom(hero.detailMap);

  await hero.backToGlobe.click();
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.resetGlobe).toBeVisible();
  await expect.poll(() => readPostcardScale(hero.globe)).toBeGreaterThan(0.95);
  const scaleAfterBack = await readPostcardScale(hero.globe);

  await hero.resetGlobe.click();
  await expect
    .poll(() => readPostcardScale(hero.globe))
    .toBeLessThan(scaleAfterBack - 0.1);
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "orbit");
  await expect(hero.globe).toHaveAttribute("data-globe-theme", "dark");
  await expect(hero.classic).toHaveAttribute("aria-pressed", "true");

  // Re-entering after reset starts cleanly at the place zoom rather than the previous zoom level.
  await hero.zoomToPlace.click();
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap).toHaveAttribute("data-style", "orbit");
  await expect(hero.detailMap).toHaveAttribute("data-theme", "dark");
  expect(await readZoom(hero.detailMap)).toBeLessThan(zoomedIn);

  await hero.backToGlobe.click();
  await expect(hero.detailMap).toBeHidden();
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

  await tapOrClick(hero.minimal);
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");
  await tapOrClick(hero.zoomToPlace);
  await expectDetailMapReady(hero, openFreeMap);

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(mobileWidth);

  const [stageBox, canvasBox, backBox, zoomInBox, zoomOutBox, pinBox] =
    await Promise.all([
      hero.stage.boundingBox(),
      hero.detailMap.locator("canvas").boundingBox(),
      hero.backToGlobe.boundingBox(),
      hero.zoomIn.boundingBox(),
      hero.zoomOut.boundingBox(),
      hero.parisPin.boundingBox(),
    ]);

  expect(stageBox).not.toBeNull();
  for (const box of [canvasBox, backBox, zoomInBox, zoomOutBox, pinBox]) {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(mobileWidth + 1);
    expect(inside(box!, stageBox!)).toBe(true);
  }
  expect(overlaps(backBox!, zoomInBox!)).toBe(false);
  expect(overlaps(backBox!, zoomOutBox!)).toBe(false);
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

  await tapOrClick(hero.backToGlobe);
  await expect(hero.detailMap).toBeHidden();
  await expect(hero.globe).toHaveAttribute("data-globe-style", "atlas");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(mobileWidth);
  expect(errors).toEqual([]);
});

test("wheel zoom over the selected pin enters regional detail and zooming out returns to the globe", async ({
  page,
}) => {
  const hero = await openHero(page);
  await hero.minimal.click();
  const pin = hero.globe
    .getByRole("button", { name: "Open Paris gallery" })
    .locator(".marker-core");
  await expect(pin).toBeVisible();
  await pin.hover();
  await expect
    .poll(
      async () => {
        if (await hero.detailMap.count()) return true;
        await page.mouse.wheel(0, -500);
        return false;
      },
      { intervals: [160], timeout: 15000 },
    )
    .toBe(true);
  await expect(hero.detailMap).toHaveAttribute("data-zoom", /^[3-6]\./);
  for (let i = 0; i < 5 && (await hero.detailMap.count()); i++) {
    await hero.zoomOut.click();
  }
  await expect(hero.detailMap).toHaveCount(0);
  await expect(hero.zoomToPlace).toBeVisible();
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
        headers: CORS_HEADERS,
        body: "Unavailable",
      }),
    { times: 1 },
  );
  await hero.classic.click();
  await hero.zoomToPlace.click();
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
  await hero.minimal.click();
  await hero.zoomToPlace.focus();
  await page.keyboard.press("Enter");
  await expectDetailMapReady(hero, openFreeMap);
  const canvas = hero.detailMap.locator("canvas");
  await expect(canvas).toBeFocused();
  for (let i = 0; i < 7; i++) await hero.zoomIn.click();
  await expect(hero.detailMap).toHaveAttribute("data-zoom", "18.00");
  for (let i = 0; i < 3; i++) {
    await hero.classic.click();
    await hero.minimal.click();
  }
  await expect(canvas).toHaveCount(1);
  await expect(hero.detailMap).toHaveAttribute("data-zoom", "18.00");
  await expect(hero.parisPin).toBeVisible();
  expect(
    openFreeMap.requests.filter((url) => url.endsWith("/planet")),
  ).toHaveLength(1);
  await hero.resetGlobe.click();
  await expect(hero.detailMap).toHaveCount(0);
  await expect(hero.zoomToPlace).toBeFocused();
});

test("offers retry when metadata succeeds but every vector tile fails", async ({
  page,
  openFreeMap,
}) => {
  const hero = await openHero(page);
  const pattern = OPENFREEMAP_ORIGIN + "/planet/**/*.pbf";
  await page.route(pattern, (route) =>
    route.fulfill({ status: 503, headers: CORS_HEADERS, body: "Unavailable" }),
  );
  await hero.minimal.click();
  await hero.zoomToPlace.click();
  await expect(hero.detailMap.getByRole("status")).toContainText(
    "Map detail unavailable",
  );
  await page.unroute(pattern);
  await hero.detailMap.getByRole("button", { name: "Retry" }).click();
  await expectDetailMapReady(hero, openFreeMap);
  await expect(hero.detailMap.getByRole("status")).toHaveCount(0);
});
