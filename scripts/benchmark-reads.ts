import { config } from "dotenv";
import { getDb } from "../src/lib/db";
import * as domain from "../src/lib/domain";
import * as previews from "../src/lib/public-globe-preview";
import assert from "node:assert/strict";

const { readPublicGlobePreview } = previews;
config({ path: ".local/database.env", quiet: true });
const url = new URL(process.env.TEST_DATABASE_URL!);
assert(url.hostname === "127.0.0.1" && url.pathname.endsWith("_test"));
Object.assign(process.env, {
  DATABASE_URL: url.href,
  IMAGE_WORKER_URL: "https://example.invalid",
  IMAGE_WORKER_SECRET: "Z".repeat(48),
});
const db = getDb(),
  id = crypto.randomUUID();
await db.user.create({
  data: { id, email: id + "@example.invalid", name: "test" },
});
try {
  const g = await db.globe.create({
    data: { userId: id, username: id, displayName: "test", published: true },
  });
  const places = Array.from({ length: 5 }, (_, i) => ({
    id: id + "-" + i,
    globeId: g.id,
    name: "Test",
    latitude: 1,
    longitude: 2,
    sourceCountry: "SK",
  }));
  await db.place.createMany({ data: places });
  await db.visit.createMany({
    data: places.map((p) => ({ id: p.id, placeId: p.id })),
  });
  await db.photo.createMany({
    data: places.flatMap((p) =>
      Array.from({ length: 10 }, (_, i) => ({
        visitId: p.id,
        status: "READY" as const,
        thumbnailKey: "photos/" + p.id + "-" + i + "/thumbnail.webp",
        displayKey: "photos/" + p.id + "-" + i + "/display.webp",
      })),
    ),
  });
  for (const method of ["profile", "gallery"]) {
    const times: number[] = [];
    for (let i = 0; i < 56; i++) {
      const start = performance.now();
      if (method === "gallery") {
        const result = await domain.readGallery(places[0].id);
        assert.equal(result.photos.length, 10);
      } else if ("readPublishedGlobe" in previews) {
        const record = await previews.readPublishedGlobe(id);
        assert(record);
        const result = await domain.globeDto(record, false);
        const preview = previews.publicGlobePreview(record);
        assert.equal(result.photoCount, 50);
        assert.equal(preview.photoCount, 50);
      } else {
        // The baseline page and generateMetadata issued independent reads.
        const [result, preview] = await Promise.all([
          domain.readGlobe({ username: id }),
          readPublicGlobePreview(id),
        ]);
        assert.equal(result?.photoCount, 50);
        assert.equal(preview?.photoCount, 50);
      }
      if (i >= 5) times.push(performance.now() - start);
    }
    console.log(method, "median (ms)", times.sort((a, b) => a - b)[25]);
  }
} finally {
  await db.user.delete({ where: { id } });
  await db.$disconnect();
}
