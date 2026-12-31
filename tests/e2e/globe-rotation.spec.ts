import { expect, test, type Page } from "@playwright/test";
import { stubOpenFreeMap } from "./openfreemap-stub";

const STYLES = ["dotted", "atlas", "orbit"] as const;

async function measureRightToLeft(page: Page, style: (typeof STYLES)[number]) {
  const preview = page.locator(".hero-globe-composition");
  const stage = preview.locator(".hero-stage");
  const styleGroup = preview.getByRole("group", {
    name: "Preview globe style",
  });
  const styleButton = styleGroup.locator(`button:has([data-style="${style}"])`);

  await styleButton.click();
  await expect(styleButton).toHaveAttribute("aria-pressed", "true");
  await expect(stage.locator(`[data-globe-style="${style}"]`)).toBeVisible();
  if (style !== "dotted") {
    await expect(stage.locator(".detail-map")).toHaveAttribute(
      "data-ready",
      "true",
    );
  }

  const parisButton = stage.getByRole("button", { name: "Open Paris gallery" });
  const parisPhoto = parisButton.locator("img");
  await expect(parisPhoto).toBeVisible();

  const centerX = () =>
    parisPhoto.evaluate((photo) => {
      const rect = photo.getBoundingClientRect();
      return rect.x + rect.width / 2;
    });
  const startX = await centerX();
  await expect
    .poll(centerX, {
      timeout: 10000,
      message: style + " should move photos left",
    })
    .toBeLessThan(startX - 3);
}

test("auto-rotates visible photos right-to-left across all globe styles", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await stubOpenFreeMap(context);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  for (const style of STYLES) {
    await measureRightToLeft(page, style);
  }

  expect(errors).toEqual([]);
});
