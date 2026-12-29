import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build, type Plugin } from "esbuild";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { GalleryDto, PlaceDto } from "@/lib/types";

const TINY_PNG = readFileSync(
  path.resolve(process.cwd(), "tests/fixtures/tiny.png"),
);

const DEMO_PLACE: PlaceDto = {
  id: "paris",
  name: "Paris",
  country: "FR",
  latitude: 48.8566,
  longitude: 2.3522,
  photoCount: 1,
  visitCount: 3,
  coverPhotoId: "paris",
  coverUrl: "/demo-v2/paris/thumbnail.webp",
};

const PUBLIC_PLACE: PlaceDto = {
  id: "place-tokyo",
  name: "Tokyo",
  country: "JP",
  latitude: 35.6762,
  longitude: 139.6503,
  photoCount: 4,
  visitCount: 2,
  coverPhotoId: "p1",
  coverUrl: "https://media.test/p1/thumb.webp",
};

const PUBLIC_EMPTY_PLACE: PlaceDto = {
  id: "place-lisbon",
  name: "Lisbon",
  country: "PT",
  latitude: 38.7223,
  longitude: -9.1393,
  photoCount: 0,
  visitCount: 1,
  coverPhotoId: null,
  coverUrl: null,
};

function makeGallery(count: number, version = 1): GalleryDto {
  return {
    photos: Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`,
      caption: i === 2 ? "" : `Photo caption ${i + 1}`,
      thumbnailUrl: `https://media.test/p${i + 1}/thumb.webp?v=${version}`,
      displayUrl: `https://media.test/p${i + 1}/display.webp?v=${version}`,
    })),
  };
}

let bundleCode = "";
let browser: Browser;

async function buildHarnessBundle(): Promise<string> {
  const root = process.cwd();
  const stubPlugin: Plugin = {
    name: "gallery-test-stubs",
    setup(buildApi) {
      buildApi.onResolve({ filter: /^@\/app\/actions$/ }, () => ({
        path: "stub:actions",
        namespace: "stub",
      }));
      buildApi.onResolve({ filter: /^\.\/(upload-form|place-form)$/ }, () => ({
        path: "stub:forms",
        namespace: "stub",
      }));
      buildApi.onLoad({ filter: /^stub:actions$/, namespace: "stub" }, () => ({
        contents: `
          const ok = async () => ({});
          export const captionAction = ok;
          export const countryAction = ok;
          export const coverAction = ok;
          export const deletePhotoAction = async (id) => {
            window.__deletedPhotoIds = window.__deletedPhotoIds || [];
            window.__deletedPhotoIds.push(id);
            return {};
          };
          export const deleteVisitAction = ok;
        `,
        loader: "js",
      }));
      buildApi.onLoad({ filter: /^stub:forms$/, namespace: "stub" }, () => ({
        contents: `
          export function UploadForm() { return null; }
          export function VisitForm() { return null; }
        `,
        loader: "js",
      }));
    },
  };

  const entry = `
    import React, { useState } from "react";
    import { createRoot } from "react-dom/client";
    import { PlaceGallery } from "@/components/place-gallery";

    function Harness({ initialProps }) {
      const [open, setOpen] = useState(Boolean(initialProps.initiallyOpen));
      const [props, setProps] = useState(initialProps);
      window.__harness = {
        open: (next) => {
          if (next) setProps((current) => ({ ...current, ...next }));
          setOpen(true);
        },
        update: (next) => setProps((current) => ({ ...current, ...next })),
        close: () => setOpen(false),
      };
      return React.createElement(
        "div",
        null,
        React.createElement(
          "button",
          {
            id: "trigger-marker",
            type: "button",
            onClick: () => setOpen(true),
          },
          "Open gallery",
        ),
        open
          ? React.createElement(PlaceGallery, {
              place: props.place,
              owner: Boolean(props.owner),
              demo: Boolean(props.demo),
              remaining: props.remaining ?? 0,
              galleryUrl: props.galleryUrl,
              albumStyle: Boolean(props.albumStyle),
              onClose: () => {
                window.__closeCount = (window.__closeCount || 0) + 1;
                setOpen(false);
              },
              onChanged: () => {
                window.__changeCount = (window.__changeCount || 0) + 1;
              },
            })
          : null,
      );
    }

    window.__mountGallery = (initialProps) => {
      const root = createRoot(document.getElementById("root"));
      root.render(React.createElement(Harness, { initialProps }));
    };
  `;

  const result = await build({
    stdin: {
      contents: entry,
      resolveDir: root,
      loader: "tsx",
    },
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2022"],
    write: false,
    jsx: "automatic",
    tsconfig: path.resolve(root, "tsconfig.json"),
    define: {
      "process.env.NODE_ENV": '"test"',
    },
    plugins: [stubPlugin],
  });

  return result.outputFiles[0].text;
}

async function openHarness(
  page: Page,
  initialProps: {
    place: PlaceDto;
    owner?: boolean;
    demo?: boolean;
    remaining?: number;
    galleryUrl?: string;
    albumStyle?: boolean;
    initiallyOpen?: boolean;
  },
) {
  page.setDefaultTimeout(3_000);
  await page.route("https://app.test/", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html>
        <html lang="en">
          <head>
            <style>
              .sr-only {
                position: absolute;
                width: 1px;
                height: 1px;
                padding: 0;
                margin: -1px;
                overflow: hidden;
                clip: rect(0, 0, 0, 0);
                white-space: nowrap;
                border: 0;
              }
              .gallery-cached-image { display: none; }
            </style>
          </head>
          <body><div id="root"></div></body>
        </html>`,
    }),
  );
  await page.goto("https://app.test/");
  await page.addScriptTag({ content: bundleCode });
  await page.evaluate((props) => {
    (
      window as unknown as { __mountGallery: (value: unknown) => void }
    ).__mountGallery(props);
  }, initialProps);
}

beforeAll(async () => {
  bundleCode = await buildHarnessBundle();
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
});

describe("PlaceGallery accessibility and UX stress tests", () => {
  it("recovers a failed demo photo when clicking Try again instead of spinning forever", async () => {
    const page = await browser.newPage();
    try {
      let attempts = 0;
      await page.route("https://app.test/demo-v2/**", async (route) => {
        attempts += 1;
        if (attempts === 1) {
          await route.abort("failed");
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        });
      });

      await openHarness(page, {
        place: DEMO_PLACE,
        demo: true,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Paris" });
      await dialog
        .getByRole("heading", { name: "This photo could not load." })
        .waitFor();
      expect(
        await dialog.getByText("Please try loading it again.").isVisible(),
      ).toBe(true);

      // Single-photo gallery arrow keys and swipe must not clear imageError.
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowLeft");
      expect(
        await dialog
          .getByRole("heading", { name: "This photo could not load." })
          .isVisible(),
      ).toBe(true);

      await dialog.getByRole("button", { name: "Try again" }).click();

      const image = dialog.locator(".gallery-main-image");
      await image.waitFor({ state: "visible" });
      const loaded = await image.evaluate(
        (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
      );
      expect(loaded).toBe(true);
      expect(attempts).toBe(2);
      expect(await dialog.locator(".gallery-loading-indicator").count()).toBe(
        0,
      );
    } finally {
      await page.close();
    }
  });

  it("shows a retryable gallery error instead of 'No photos here yet.' on non-JSON 502 and recovers on retry", async () => {
    const page = await browser.newPage();
    try {
      let requests = 0;
      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        async (route) => {
          requests += 1;
          if (requests === 1) {
            await route.fulfill({
              status: 502,
              contentType: "text/html",
              body: "<html><body>Bad Gateway</body></html>",
            });
            return;
          }
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(makeGallery(2)),
          });
        },
      );
      await page.route("https://media.test/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: PUBLIC_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Tokyo" });
      const alert = dialog.getByRole("alert");
      await alert.waitFor();
      expect(await alert.textContent()).toBe("Could not load this place.");
      expect(await alert.textContent()).not.toMatch(/Unexpected token|JSON/i);
      expect(
        await dialog
          .getByRole("heading", { name: "Could not load this gallery." })
          .isVisible(),
      ).toBe(true);
      expect(await dialog.getByText("No photos here yet.").count()).toBe(0);

      await dialog.getByRole("button", { name: "Try again" }).click();
      await dialog.locator(".gallery-main-image").waitFor({ state: "visible" });
      expect(requests).toBe(2);
      expect(await dialog.getByRole("alert").count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("exposes accessible loading status while fetching and genuine empty copy for 0-photo places", async () => {
    const page = await browser.newPage();
    try {
      let releaseFetch!: () => void;
      const blocked = new Promise<void>((resolve) => {
        releaseFetch = resolve;
      });
      await page.route(
        "https://app.test/api/places/place-lisbon/gallery",
        async (route) => {
          await blocked;
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ photos: [] }),
          });
        },
      );

      await openHarness(page, {
        place: PUBLIC_EMPTY_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Lisbon" });
      const status = dialog.getByRole("status");
      await status.waitFor();
      expect(await status.textContent()).toContain("Loading gallery");

      releaseFetch();
      await dialog
        .getByRole("heading", { name: "A place worth remembering." })
        .waitFor();
      expect(await dialog.getByText("No photos here yet.").isVisible()).toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });

  it("announces photo changes via live counter, labels thumbnails with totals, and avoids empty captions", async () => {
    const page = await browser.newPage();
    try {
      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(makeGallery(3)),
          }),
      );
      await page.route("https://media.test/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: PUBLIC_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Tokyo" });
      await dialog.locator(".gallery-main-image").waitFor({ state: "visible" });

      const counter = dialog.locator(".gallery-counter");
      expect(await counter.getAttribute("role")).toBe("status");
      expect(await counter.getAttribute("aria-live")).toBe("polite");
      expect(await counter.getAttribute("aria-atomic")).toBe("true");
      expect(await counter.textContent()).toContain("1");
      expect(await counter.textContent()).toContain("3");

      const thumbsGroup = dialog.getByRole("group", { name: "Gallery photos" });
      expect(await thumbsGroup.isVisible()).toBe(true);
      const prevBtn = dialog.getByRole("button", { name: "Previous photo" });
      const nextBtn = dialog.getByRole("button", { name: "Next photo" });
      expect(await prevBtn.getAttribute("type")).toBe("button");
      expect(await nextBtn.getAttribute("type")).toBe("button");

      const thumb3 = thumbsGroup.getByRole("button", {
        name: "View photo 3 of 3",
      });
      expect(await thumb3.getAttribute("type")).toBe("button");
      await thumb3.click();
      expect(await thumb3.getAttribute("aria-pressed")).toBe("true");
      // Photo 3 has an empty caption; no blank caption paragraph should be rendered.
      expect(await dialog.locator(".photo-caption").count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("ignores modifier arrow shortcuts, portaled ConfirmDialog arrows, and single-photo arrows", async () => {
    const page = await browser.newPage();
    try {
      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              ...makeGallery(2),
              visits: [{ id: "v1", startDate: "", endDate: "", photoCount: 2 }],
            }),
          }),
      );
      await page.route("https://media.test/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: PUBLIC_PLACE,
        owner: true,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Tokyo" });
      await dialog.locator(".gallery-main-image").waitFor({ state: "visible" });
      await dialog.getByRole("button", { name: "Next photo" }).focus();

      // Modifier shortcuts (browser Back/Forward) must not navigate photos or call preventDefault.
      for (const modifier of ["Alt", "Meta", "Control", "Shift"] as const) {
        await page.keyboard.press(`${modifier}+ArrowRight`);
        expect(await dialog.locator("#photo-caption").inputValue()).toBe(
          "Photo caption 1",
        );
      }

      // Opening the portaled Delete confirmation dialog and pressing ArrowRight
      // must not change the active photo behind the confirmation modal.
      await dialog.getByRole("button", { name: "Delete photo" }).click();
      const alertDialog = page.getByRole("alertdialog", {
        name: "Delete this photo?",
      });
      await alertDialog.waitFor({ state: "visible" });
      await page.keyboard.press("ArrowRight");
      await alertDialog
        .getByRole("button", { name: "Delete permanently" })
        .click();
      const deleted = await page.evaluate(
        () =>
          (window as unknown as { __deletedPhotoIds?: string[] })
            .__deletedPhotoIds,
      );
      expect(deleted).toEqual(["p1"]);
    } finally {
      await page.close();
    }
  });

  it("ignores vertical scrolls and multi-touch gestures while keeping horizontal swipe working", async () => {
    const page = await browser.newPage();
    try {
      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(makeGallery(2)),
          }),
      );
      await page.route("https://media.test/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: PUBLIC_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Tokyo" });
      await dialog.locator(".gallery-main-image").waitFor({ state: "visible" });
      const stage = dialog.locator(".gallery-image");

      // Diagonal vertical scroll (deltaX = -70, deltaY = -180) must not advance photo.
      await stage.dispatchEvent("touchstart", {
        touches: [{ identifier: 0, clientX: 200, clientY: 300 }],
        changedTouches: [{ identifier: 0, clientX: 200, clientY: 300 }],
      });
      await stage.dispatchEvent("touchend", {
        changedTouches: [{ identifier: 0, clientX: 130, clientY: 120 }],
      });
      expect(await dialog.locator(".photo-caption").textContent()).toBe(
        "Photo caption 1",
      );

      // Multi-touch pinch gesture must not advance photo.
      await stage.dispatchEvent("touchstart", {
        touches: [
          { identifier: 0, clientX: 200, clientY: 200 },
          { identifier: 1, clientX: 260, clientY: 200 },
        ],
        changedTouches: [{ identifier: 0, clientX: 200, clientY: 200 }],
      });
      await stage.dispatchEvent("touchend", {
        changedTouches: [{ identifier: 0, clientX: 80, clientY: 200 }],
      });
      expect(await dialog.locator(".photo-caption").textContent()).toBe(
        "Photo caption 1",
      );

      // Genuine horizontal swipe advances photo.
      await stage.dispatchEvent("touchstart", {
        touches: [{ identifier: 0, clientX: 220, clientY: 200 }],
        changedTouches: [{ identifier: 0, clientX: 220, clientY: 200 }],
      });
      await stage.dispatchEvent("touchend", {
        changedTouches: [{ identifier: 0, clientX: 90, clientY: 210 }],
      });
      expect(await dialog.locator(".photo-caption").textContent()).toBe(
        "Photo caption 2",
      );
    } finally {
      await page.close();
    }
  });

  it("re-enables automatic expiry renewal after LRU eviction and avoids duplicate fetches on manual retry failure", async () => {
    const page = await browser.newPage();
    try {
      let galleryVersion = 0;
      let failNextGalleryFetch = false;
      const expiredUrls = new Set<string>([
        "https://media.test/p1/display.webp?v=1",
        "https://media.test/p1/display.webp?v=2",
        "https://media.test/p2/display.webp?v=1",
        "https://media.test/p2/display.webp?v=2",
        "https://media.test/p2/display.webp?v=3",
        "https://media.test/p2/display.webp?v=4",
      ]);

      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        async (route) => {
          galleryVersion += 1;
          if (failNextGalleryFetch) {
            failNextGalleryFetch = false;
            await route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({ error: "Temporary outage" }),
            });
            return;
          }
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(makeGallery(4, galleryVersion)),
          });
        },
      );
      await page.route("https://media.test/**", async (route) => {
        const url = route.request().url();
        if (expiredUrls.has(url)) {
          await route.fulfill({ status: 403, body: "expired" });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        });
      });

      // Allow v=2 of p1 to succeed first, then expire v=2 after LRU eviction!
      expiredUrls.delete("https://media.test/p1/display.webp?v=2");

      await openHarness(page, {
        place: PUBLIC_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const dialog = page.getByRole("dialog", { name: "Tokyo" });
      // p1?v=1 fails -> auto-renews to v=2 -> loads!
      await dialog
        .locator('.gallery-main-image[src*="p1/display.webp?v=2"]')
        .waitFor({ state: "visible" });
      expect(galleryVersion).toBe(2);

      // Navigate through p3, p4, and p2 (after allowing p2?v=2) to evict p1 from the 3-image LRU cache.
      expiredUrls.delete("https://media.test/p2/display.webp?v=2");
      await dialog.getByRole("button", { name: "View photo 3 of 4" }).click();
      await dialog
        .locator('.gallery-main-image[src*="p3/display.webp"]')
        .waitFor({ state: "visible" });
      await dialog.getByRole("button", { name: "View photo 4 of 4" }).click();
      await dialog
        .locator('.gallery-main-image[src*="p4/display.webp"]')
        .waitFor({ state: "visible" });
      await dialog.getByRole("button", { name: "View photo 2 of 4" }).click();
      await dialog
        .locator('.gallery-main-image[src*="p2/display.webp"]')
        .waitFor({ state: "visible" });

      // Now p1 was evicted; expire p1?v=2 and return to p1 -> should auto-renew to v=3!
      expiredUrls.add("https://media.test/p1/display.webp?v=2");
      await dialog.getByRole("button", { name: "View photo 1 of 4" }).click();
      await dialog
        .locator('.gallery-main-image[src*="p1/display.webp?v=3"]')
        .waitFor({ state: "visible" });
      expect(galleryVersion).toBe(3);

      // Now p3 was evicted when p1 returned (cache holds p4, p2, p1).
      // Expire all future p3 URLs so switching to p3 fails and shows manual Try again.
      expiredUrls.add("https://media.test/p3/display.webp?v=2");
      expiredUrls.add("https://media.test/p3/display.webp?v=3");
      expiredUrls.add("https://media.test/p3/display.webp?v=4");
      expiredUrls.add("https://media.test/p3/display.webp?v=5");
      await dialog.getByRole("button", { name: "View photo 3 of 4" }).click();
      await dialog
        .getByRole("heading", { name: "This photo could not load." })
        .waitFor();
      const versionBeforeManualRetry = galleryVersion;

      // Clicking the already-active thumbnail while in error state must not reset or loop.
      await dialog.getByRole("button", { name: "View photo 3 of 4" }).click();
      expect(
        await dialog
          .getByRole("heading", { name: "This photo could not load." })
          .isVisible(),
      ).toBe(true);
      expect(galleryVersion).toBe(versionBeforeManualRetry);

      // Clicking Try again when the gallery fetch returns 503 should make ONE request
      // and return cleanly to the error state instead of looping.
      failNextGalleryFetch = true;
      await dialog.getByRole("button", { name: "Try again" }).click();
      await dialog
        .getByRole("heading", { name: "This photo could not load." })
        .waitFor();
      await page.waitForTimeout(150);
      expect(galleryVersion).toBe(versionBeforeManualRetry + 1);
    } finally {
      await page.close();
    }
  });

  it("restores focus to an active trigger on close and skips disabled or non-tabbable triggers", async () => {
    const page = await browser.newPage();
    try {
      await page.route("https://app.test/demo-v2/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: DEMO_PLACE,
        demo: true,
        initiallyOpen: false,
      });

      const trigger = page.locator("#trigger-marker");
      await trigger.focus();
      await trigger.press("Enter");
      const dialog = page.getByRole("dialog", { name: "Paris" });
      await dialog.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForTimeout(50);
      expect(await page.evaluate(() => document.activeElement?.id)).toBe(
        "trigger-marker",
      );

      // Reopen, then simulate the globe marker rotating behind the globe (tabIndex = -1).
      await trigger.press("Enter");
      await dialog.waitFor({ state: "visible" });
      await page.evaluate(() => {
        const el = document.getElementById("trigger-marker");
        if (el) el.tabIndex = -1;
      });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForTimeout(50);
      expect(await page.evaluate(() => document.activeElement?.id)).not.toBe(
        "trigger-marker",
      );
    } finally {
      await page.close();
    }
  });

  it("resets photo index, cache, and error state when place changes without remounting", async () => {
    const page = await browser.newPage();
    try {
      await page.route(
        "https://app.test/api/places/place-tokyo/gallery",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(makeGallery(3)),
          }),
      );
      await page.route(
        "https://app.test/api/places/place-lisbon/gallery",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              photos: [
                {
                  id: "l1",
                  caption: "Lisbon tram",
                  thumbnailUrl: "https://media.test/l1/thumb.webp",
                  displayUrl: "https://media.test/l1/display.webp",
                },
                {
                  id: "l2",
                  caption: "Alfama sunset",
                  thumbnailUrl: "https://media.test/l2/thumb.webp",
                  displayUrl: "https://media.test/l2/display.webp",
                },
              ],
            }),
          }),
      );
      await page.route("https://media.test/**", (route) =>
        route.fulfill({
          status: 200,
          contentType: "image/png",
          body: TINY_PNG,
        }),
      );

      await openHarness(page, {
        place: PUBLIC_PLACE,
        demo: false,
        initiallyOpen: true,
      });

      const tokyoDialog = page.getByRole("dialog", { name: "Tokyo" });
      await tokyoDialog
        .locator(".gallery-main-image")
        .waitFor({ state: "visible" });
      await tokyoDialog.getByRole("button", { name: "Next photo" }).click();
      expect(await tokyoDialog.locator(".photo-caption").textContent()).toBe(
        "Photo caption 2",
      );

      await page.evaluate((nextPlace) => {
        (
          window as unknown as {
            __harness: { update: (next: unknown) => void };
          }
        ).__harness.update({ place: nextPlace });
      }, PUBLIC_EMPTY_PLACE);

      const lisbonDialog = page.getByRole("dialog", { name: "Lisbon" });
      await lisbonDialog
        .locator('.gallery-main-image[src*="l1/display.webp"]')
        .waitFor({ state: "visible" });
      expect(await lisbonDialog.locator(".photo-caption").textContent()).toBe(
        "Lisbon tram",
      );
      expect(
        await lisbonDialog.locator(".gallery-counter").textContent(),
      ).toContain("1");
    } finally {
      await page.close();
    }
  });
});
