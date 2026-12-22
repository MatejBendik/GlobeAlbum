import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { config } from "dotenv";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import pg from "pg";
import { getDb } from "../src/lib/db";
import * as domain from "../src/lib/domain";
import {
  publicGlobePreview,
  readPublicGlobePreview,
  readPublishedGlobe,
} from "../src/lib/public-globe-preview";

const { getSessionMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
}));
vi.mock("../src/lib/auth-server", () => ({
  authConfigured: () =>
    ["DATABASE_URL", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET"].every(
      (key) => !!process.env[key],
    ),
  auth: {
    getSession: getSessionMock,
  },
}));

import { navigationViewer } from "../src/lib/navigation-viewer";

config({ path: ".local/database.env", quiet: true });
const url = process.env.TEST_DATABASE_URL;
if (
  !url ||
  new URL(url).hostname !== "127.0.0.1" ||
  !new URL(url).pathname.endsWith("_test")
) {
  throw new Error(
    "Integration tests require an isolated local *_test database. Run node scripts/local-db.mjs start.",
  );
}
process.env.DATABASE_URL = url;
process.env.DIRECT_URL = url;
process.env.NEON_AUTH_ADMIN_API_KEY = "";
process.env.IMAGE_WORKER_URL = "http://127.0.0.1:8787";
process.env.IMAGE_WORKER_SECRET = "test-secret-at-least-32-characters-long";

async function countQueries<T>(
  operation: () => Promise<T>,
): Promise<{ result: T; queries: string[] }> {
  const queries: string[] = [];
  const clientProto = pg.Client.prototype as unknown as {
    query: (...args: unknown[]) => unknown;
  };
  const original = clientProto.query;
  const spy = vi.spyOn(clientProto, "query").mockImplementation(function (
    this: unknown,
    ...args: unknown[]
  ) {
    const first = args[0];
    const text =
      typeof first === "string"
        ? first
        : first && typeof first === "object" && "text" in first
          ? String((first as { text: unknown }).text)
          : "";
    if (text) queries.push(text);
    return original.apply(this, args);
  });
  try {
    const result = await operation();
    return { result, queries };
  } finally {
    spy.mockRestore();
  }
}

beforeAll(async () => {
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { env: process.env, stdio: "pipe" },
  );
  await getDb().$executeRaw`CREATE SCHEMA IF NOT EXISTS neon_auth`;
  await getDb()
    .$executeRaw`CREATE TABLE IF NOT EXISTS neon_auth."user" (id text PRIMARY KEY)`;
});

beforeEach(async () => {
  await getDb().$executeRaw`TRUNCATE TABLE neon_auth."user"`;
  await getDb()
    .$executeRaw`TRUNCATE TABLE "User", "CleanupJob", "RetiredUsername", "DeletedIdentity", "Usage", "MonthlyUsage", "RequestWindow" CASCADE`;
  for (const id of ["alice", "bob"]) {
    await getDb().user.create({
      data: { id, name: id, email: `${id}@example.test`, emailVerified: true },
    });
    await domain.createGlobe(id, {
      username: `${id}-travels`,
      displayName: `${id}'s globe`,
    });
  }
});

afterEach(() => {
  getSessionMock.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await getDb().$disconnect();
});

describe("single-query globe and gallery reads", () => {
  async function seedRichGlobe() {
    const globe = await getDb().globe.findUniqueOrThrow({
      where: { userId: "alice" },
    });
    await getDb().globe.update({
      where: { id: globe.id },
      data: {
        published: true,
        style: "atlas",
        avatarKey: "avatars/abc123.webp",
      },
    });

    const paris = await getDb().place.create({
      data: {
        id: "place-paris",
        globeId: globe.id,
        name: "Paris",
        sourceCountry: "FR",
        latitude: 48.85,
        longitude: 2.35,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
    const tokyo = await getDb().place.create({
      data: {
        id: "place-tokyo",
        globeId: globe.id,
        name: "Tokyo",
        sourceCountry: "JP",
        countryOverride: "HK",
        latitude: 35.68,
        longitude: 139.76,
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
      },
    });
    const lisbon = await getDb().place.create({
      data: {
        id: "place-lisbon",
        globeId: globe.id,
        name: "Lisbon",
        sourceCountry: "PT",
        latitude: 38.72,
        longitude: -9.14,
        createdAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    });

    const parisVisit1 = await getDb().visit.create({
      data: {
        id: "visit-paris-1",
        placeId: paris.id,
        startDate: new Date("2025-04-10T00:00:00.000Z"),
        createdAt: new Date("2026-01-01T01:00:00.000Z"),
      },
    });
    const parisVisit2 = await getDb().visit.create({
      data: {
        id: "visit-paris-2",
        placeId: paris.id,
        startDate: new Date("2025-09-20T00:00:00.000Z"),
        endDate: new Date("2025-09-25T00:00:00.000Z"),
        createdAt: new Date("2026-01-01T02:00:00.000Z"),
      },
    });
    const parisVisit3 = await getDb().visit.create({
      data: {
        id: "visit-paris-3",
        placeId: paris.id,
        createdAt: new Date("2026-01-01T03:00:00.000Z"),
      },
    });
    const tokyoVisit = await getDb().visit.create({
      data: {
        id: "visit-tokyo-1",
        placeId: tokyo.id,
        createdAt: new Date("2026-01-02T01:00:00.000Z"),
      },
    });
    await getDb().visit.create({
      data: {
        id: "visit-lisbon-1",
        placeId: lisbon.id,
        createdAt: new Date("2026-01-03T01:00:00.000Z"),
      },
    });

    await getDb().photo.createMany({
      data: [
        {
          id: "photo-p1",
          visitId: parisVisit1.id,
          caption: "Seine",
          status: "READY",
          thumbnailKey: "photos/p1/thumbnail.webp",
          displayKey: "photos/p1/display.webp",
          createdAt: new Date("2026-02-01T10:00:00.123Z"),
        },
        {
          id: "photo-p2",
          visitId: parisVisit2.id,
          caption: "Montmartre",
          status: "READY",
          thumbnailKey: "photos/p2/thumbnail.webp",
          displayKey: "photos/p2/display.webp",
          createdAt: new Date("2026-02-03T10:00:00.456Z"),
        },
        {
          id: "photo-p-pending",
          visitId: parisVisit2.id,
          caption: "",
          status: "PENDING",
          thumbnailKey: "photos/pp/thumbnail.webp",
          displayKey: "photos/pp/display.webp",
          createdAt: new Date("2026-02-03T11:00:00.000Z"),
        },
        {
          id: "photo-p-failed",
          visitId: parisVisit2.id,
          caption: "",
          status: "FAILED",
          thumbnailKey: "photos/pf/thumbnail.webp",
          displayKey: "photos/pf/display.webp",
          createdAt: new Date("2026-02-03T12:00:00.000Z"),
        },
        {
          id: "photo-t1",
          visitId: tokyoVisit.id,
          caption: "Shibuya",
          status: "READY",
          thumbnailKey: "photos/t1/thumbnail.webp",
          displayKey: "photos/t1/display.webp",
          createdAt: new Date("2026-02-02T10:00:00.789Z"),
        },
        {
          id: "photo-t2",
          visitId: tokyoVisit.id,
          caption: "Shinjuku",
          status: "READY",
          thumbnailKey: "photos/t2/thumbnail.webp",
          displayKey: "photos/t2/display.webp",
          createdAt: new Date("2026-02-04T10:00:00.000Z"),
        },
      ],
    });

    await getDb().place.update({
      where: { id: paris.id },
      data: { coverPhotoId: "photo-p2" },
    });

    return { paris, tokyo, lisbon, parisVisit1, parisVisit2, parisVisit3 };
  }

  it("reads owner and public globes in one SQL query with exact covers, counts, and privacy", async () => {
    await seedRichGlobe();

    const ownerRead = await countQueries(() =>
      domain.readGlobe({ userId: "alice" }),
    );
    expect(ownerRead.queries).toHaveLength(1);
    expect(ownerRead.result).toMatchObject({
      username: "alice-travels",
      displayName: "alice's globe",
      avatarUrl: "/api/avatars/alice-travels?v=abc123",
      published: true,
      style: "atlas",
      countryCount: 3,
      photoCount: 4,
      visitCount: 5,
      photoSlotsUsed: 5,
    });
    expect(
      ownerRead.result?.places.map((p) => ({
        id: p.id,
        country: p.country,
        visitCount: p.visitCount,
        photoCount: p.photoCount,
        coverPhotoId: p.coverPhotoId,
        hasCoverUrl: Boolean(p.coverUrl),
      })),
    ).toEqual([
      {
        id: "place-paris",
        country: "FR",
        visitCount: 3,
        photoCount: 2,
        coverPhotoId: "photo-p2",
        hasCoverUrl: true,
      },
      {
        id: "place-tokyo",
        country: "HK",
        visitCount: 1,
        photoCount: 2,
        coverPhotoId: "photo-t1",
        hasCoverUrl: true,
      },
      {
        id: "place-lisbon",
        country: "PT",
        visitCount: 1,
        photoCount: 0,
        coverPhotoId: null,
        hasCoverUrl: false,
      },
    ]);

    const publicRead = await countQueries(() =>
      domain.readGlobe({ username: "alice-travels" }),
    );
    expect(publicRead.queries).toHaveLength(1);
    expect(publicRead.result).not.toHaveProperty("photoSlotsUsed");
    expect(publicRead.result?.places).toHaveLength(3);
    expect(publicRead.result?.places[0].coverPhotoId).toBe("photo-p2");
    expect(publicRead.result?.places[1].coverPhotoId).toBe("photo-t1");
    expect(JSON.stringify(publicRead.result)).not.toMatch(
      /photo-p-pending|photo-p-failed|2025-04-10|alice@example\.test/,
    );

    const recordRead = await countQueries(() =>
      readPublishedGlobe("alice-travels"),
    );
    expect(recordRead.queries).toHaveLength(1);
    const preview = publicGlobePreview(recordRead.result!);
    const directPreview = await countQueries(() =>
      readPublicGlobePreview("alice-travels"),
    );
    expect(directPreview.queries).toHaveLength(1);
    expect(directPreview.result).toEqual(preview);

    const expectedPlaces = [
      {
        id: "place-paris",
        name: "Paris",
        latitude: 48.85,
        longitude: 2.35,
        country: "FR",
      },
      {
        id: "place-tokyo",
        name: "Tokyo",
        latitude: 35.68,
        longitude: 139.76,
        country: "HK",
      },
      {
        id: "place-lisbon",
        name: "Lisbon",
        latitude: 38.72,
        longitude: -9.14,
        country: "PT",
      },
    ];
    const expectedRevision = createHash("sha256")
      .update(
        JSON.stringify([
          "share-image-v1",
          "alice's globe",
          "atlas",
          expectedPlaces,
          [
            ["photo-t2", false],
            ["photo-p2", true],
            ["photo-t1", false],
            ["photo-p1", false],
          ],
        ]),
      )
      .digest("hex")
      .slice(0, 24);
    expect(preview.revision).toBe(expectedRevision);
    expect(preview.postcards.map((p) => p.id)).toEqual([
      "photo-p2",
      "photo-t2",
      "photo-t1",
    ]);
    expect(preview.postcards[0].createdAt.toISOString()).toBe(
      "2026-02-03T10:00:00.456Z",
    );
  });

  it("reads owner, signed-in non-owner, anonymous, and embedded galleries in one SQL query", async () => {
    const { paris } = await seedRichGlobe();

    const ownerGallery = await countQueries(() =>
      domain.readGallery(paris.id, "alice"),
    );
    expect(ownerGallery.queries).toHaveLength(1);
    expect(ownerGallery.result.photos.map((p) => p.id)).toEqual([
      "photo-p1",
      "photo-p2",
    ]);
    expect(ownerGallery.result.photos.map((p) => p.visitId)).toEqual([
      "visit-paris-1",
      "visit-paris-2",
    ]);
    expect(ownerGallery.result.pendingPhotos).toEqual([
      { id: "photo-p-pending", status: "PENDING" },
      { id: "photo-p-failed", status: "FAILED" },
    ]);
    expect(ownerGallery.result.visits).toEqual([
      {
        id: "visit-paris-1",
        startDate: "2025-04-10",
        endDate: "",
        photoCount: 1,
      },
      {
        id: "visit-paris-2",
        startDate: "2025-09-20",
        endDate: "2025-09-25",
        photoCount: 1,
      },
      { id: "visit-paris-3", startDate: "", endDate: "", photoCount: 0 },
    ]);

    const otherUserGallery = await countQueries(() =>
      domain.readGallery(paris.id, "bob"),
    );
    expect(otherUserGallery.queries).toHaveLength(1);
    expect(otherUserGallery.result.photos.map((p) => p.id)).toEqual([
      "photo-p1",
      "photo-p2",
    ]);
    expect(otherUserGallery.result).not.toHaveProperty("visits");
    expect(otherUserGallery.result).not.toHaveProperty("pendingPhotos");
    expect(otherUserGallery.result.photos[0]).not.toHaveProperty("visitId");
    expect(JSON.stringify(otherUserGallery.result)).not.toMatch(
      /2025-04-10|visit-paris|photo-p-pending|photo-p-failed/,
    );

    const anonGallery = await countQueries(() => domain.readGallery(paris.id));
    expect(anonGallery.queries).toHaveLength(1);
    expect(anonGallery.result.photos.map((p) => p.id)).toEqual([
      "photo-p1",
      "photo-p2",
    ]);
    expect(anonGallery.result).not.toHaveProperty("visits");
    expect(anonGallery.result).not.toHaveProperty("pendingPhotos");

    const embeddedGallery = await countQueries(() =>
      domain.readEmbeddedGallery("alice-travels", paris.id),
    );
    expect(embeddedGallery.queries).toHaveLength(1);
    expect(embeddedGallery.result.photos.map((p) => p.id)).toEqual([
      "photo-p1",
      "photo-p2",
    ]);
    expect(embeddedGallery.result).not.toHaveProperty("visits");
    expect(embeddedGallery.result).not.toHaveProperty("pendingPhotos");
  });

  it("uses one read-only SQL query for unchanged syncIdentity and navigationViewer", async () => {
    await domain.setPublication("alice", true);

    const unchanged = await countQueries(() =>
      domain.syncIdentity({
        id: "alice",
        name: "alice",
        email: "alice@example.test",
        emailVerified: true,
      }),
    );
    expect(unchanged.queries).toHaveLength(1);
    expect(unchanged.queries[0]).not.toMatch(
      /\b(pg_advisory_xact_lock|INSERT|UPDATE)\b/i,
    );
    expect(unchanged.result).toMatchObject({
      id: "alice",
      name: "alice",
      email: "alice@example.test",
      emailVerified: true,
    });

    const updated = await domain.syncIdentity({
      id: "alice",
      name: "Alice Updated",
      email: "alice@example.test",
      emailVerified: true,
    });
    expect(updated).toMatchObject({ id: "alice", name: "Alice Updated" });

    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example.test/auth");
    vi.stubEnv(
      "NEON_AUTH_COOKIE_SECRET",
      "test-cookie-secret-at-least-32-chars",
    );
    getSessionMock.mockResolvedValue({
      data: {
        user: {
          id: "alice",
          name: "Alice Updated",
          email: "alice@example.test",
          emailVerified: true,
          image: "https://lh3.googleusercontent.com/a/avatar",
        },
      },
      error: null,
    });

    const viewerRead = await countQueries(() => navigationViewer());
    expect(viewerRead.queries).toHaveLength(1);
    expect(viewerRead.queries[0]).not.toMatch(
      /\b(pg_advisory_xact_lock|INSERT|UPDATE)\b/i,
    );
    expect(viewerRead.result).toEqual({
      displayName: "alice's globe",
      profileHref: "/u/alice-travels",
      avatarUrl: "https://lh3.googleusercontent.com/a/avatar",
    });

    await domain.deleteAccount("alice");
    const deletedRead = await countQueries(() => navigationViewer());
    expect(deletedRead.queries).toHaveLength(1);
    expect(deletedRead.result).toBeNull();
  });

  it("handles empty globes and private/mismatched denials in one SQL query", async () => {
    const emptyOwner = await countQueries(() =>
      domain.readGlobe({ userId: "bob" }),
    );
    expect(emptyOwner.queries).toHaveLength(1);
    expect(emptyOwner.result).toMatchObject({
      username: "bob-travels",
      published: false,
      places: [],
      countryCount: 0,
      photoCount: 0,
      visitCount: 0,
      photoSlotsUsed: 0,
    });

    const hiddenPublic = await countQueries(() =>
      domain.readGlobe({ username: "bob-travels" }),
    );
    expect(hiddenPublic.queries).toHaveLength(1);
    expect(hiddenPublic.result).toBeNull();

    const hiddenPreview = await countQueries(() =>
      readPublicGlobePreview("bob-travels"),
    );
    expect(hiddenPreview.queries).toHaveLength(1);
    expect(hiddenPreview.result).toBeNull();

    const { paris } = await seedRichGlobe();
    await domain.setPublication("alice", false);

    const deniedAnon = await countQueries(async () => {
      await expect(domain.readGallery(paris.id)).rejects.toMatchObject({
        status: 404,
      });
    });
    expect(deniedAnon.queries).toHaveLength(1);

    const deniedOtherUser = await countQueries(async () => {
      await expect(domain.readGallery(paris.id, "bob")).rejects.toMatchObject({
        status: 404,
      });
    });
    expect(deniedOtherUser.queries).toHaveLength(1);

    const deniedEmbed = await countQueries(async () => {
      await expect(
        domain.readEmbeddedGallery("alice-travels", paris.id),
      ).rejects.toMatchObject({ status: 404 });
    });
    expect(deniedEmbed.queries).toHaveLength(1);
  });
});
