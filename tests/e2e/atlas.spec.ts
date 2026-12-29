import { expect, test } from "@playwright/test";
import { demoGlobe } from "../../src/lib/demo";

test("the photo strip opens the matching demo gallery by keyboard", async ({
  page,
}) => {
  await page.goto("/");
  const strip = page.locator(".story-roll");
  await expect(strip.getByRole("link")).toHaveCount(demoGlobe.places.length);
  for (const place of demoGlobe.places) {
    await expect(
      strip.getByRole("link", { name: place.name, exact: true }),
    ).toHaveAttribute("href", "/demo?place=" + place.id);
  }
  await strip.getByRole("link", { name: "Kyoto" }).press("Enter");
  const gallery = page.getByRole("dialog");
  await expect(gallery).toContainText("Kyoto");
  await expect(gallery.locator(".gallery-main-image")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gallery).toHaveCount(0);
});

test("the final invitation leads to readable account and legal pages at narrow widths", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page.getByRole("link", { name: "Start your album" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  for (const route of ["/sign-in", "/sign-up", "/privacy", "/terms"]) {
    if (route !== "/sign-in") await page.goto(route);
    await expect(page.locator("main h1")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    await expect(page.locator(".album-print")).toBeHidden();
  }
});
