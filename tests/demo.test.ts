import { existsSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/demo/[id]/[file]/route";
import { demoGallery, demoGlobe } from "@/lib/demo";
import { photoUrl } from "@/lib/storage";

vi.mock("@/lib/storage", () => ({ photoUrl: vi.fn() }));

it("keeps demo postcards and gallery photos on the same origin", () => {
  for (const place of demoGlobe.places) {
    const [photo] = demoGallery(place.id).photos;
    expect(place.coverUrl).toBe(`/demo-v2/${place.id}/thumbnail.webp`);
    for (const url of [photo.thumbnailUrl, photo.displayUrl]) {
      expect(existsSync(`public${url}`)).toBe(true);
    }
    expect(photo.thumbnailUrl).toBe(place.coverUrl);
    expect(photo.displayUrl).toBe(`/demo-v2/${place.id}/display.webp`);
  }
});

it.each([
  ["private-photo", "display.webp"],
  ["paris", "original.webp"],
  ["paris", "../display.webp"],
])("rejects %s/%s before signing a storage URL", async (id, file) => {
  const response = await GET(new Request("https://example.com"), {
    params: Promise.resolve({ id, file }),
  });
  expect(response.status).toBe(404);
  expect(photoUrl).not.toHaveBeenCalled();
});
