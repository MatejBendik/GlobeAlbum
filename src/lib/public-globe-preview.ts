import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "./db";
import type { GlobeStyle } from "./globe-style";

export type GlobePlaceRecord = {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  visitCount: number;
  photoCount: number;
  coverPhotoId: string | null;
  coverThumbnailKey: string | null;
};

type RawReadyPhotoRecord = {
  id: string;
  thumbnailKey: string;
  createdAt: string;
  placeId: string;
  placeName: string;
  isCover: boolean;
};

export type GlobeReadyPhotoRecord = {
  id: string;
  thumbnailKey: string;
  createdAt: Date;
  placeId: string;
  placeName: string;
  isCover: boolean;
};

type RawGlobeRow = {
  username: string;
  published: boolean;
  avatarKey: string | null;
  displayName: string;
  style: GlobeStyle;
  photoSlotsUsed: number;
  places: GlobePlaceRecord[] | string;
  readyPhotos: RawReadyPhotoRecord[] | string;
};

export type GlobeRecord = {
  username: string;
  published: boolean;
  avatarKey: string | null;
  displayName: string;
  style: GlobeStyle;
  photoSlotsUsed: number;
  places: GlobePlaceRecord[];
  readyPhotos: GlobeReadyPhotoRecord[];
};

function parseJsonArray<T>(value: T[] | string | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return JSON.parse(value) as T[];
  return [];
}

export async function readPublishedGlobe(
  username: string,
): Promise<GlobeRecord | null> {
  return readGlobeRecord({ username });
}

export async function readGlobeRecord(
  options: { username: string } | { userId: string },
): Promise<GlobeRecord | null> {
  const owner = "userId" in options;
  const access = owner
    ? Prisma.sql`"userId" = ${options.userId}`
    : Prisma.sql`"username" = ${options.username} AND "published" = true`;
  // One snapshot for counts, ordered covers, and the public share revision.
  const [row] = await getDb().$queryRaw<RawGlobeRow[]>`
    WITH target_globe AS (
      SELECT
        "id",
        "username",
        "displayName",
        "avatarKey",
        "published",
        "style"
      FROM "Globe"
      WHERE ${access}
      LIMIT 1
    ),
    globe_places AS (
      SELECT
        pl."id",
        pl."name",
        COALESCE(pl."countryOverride", pl."sourceCountry") AS "country",
        pl."latitude",
        pl."longitude",
        pl."coverPhotoId",
        pl."createdAt"
      FROM target_globe g
      INNER JOIN "Place" pl ON pl."globeId" = g."id"
    ),
    globe_visits AS (
      SELECT v."id", v."placeId", v."createdAt"
      FROM globe_places pl
      INNER JOIN "Visit" v ON v."placeId" = pl."id"
    ),
    visit_counts AS (
      SELECT v."placeId", COUNT(*)::int AS "visitCount"
      FROM globe_visits v
      GROUP BY v."placeId"
    ),
    ready_photos AS (
      SELECT
        ph."id",
        ph."thumbnailKey",
        ph."createdAt",
        pl."id" AS "placeId",
        pl."name" AS "placeName",
        (ph."id" IS NOT DISTINCT FROM pl."coverPhotoId") AS "isCover",
        v."createdAt" AS "visitCreatedAt",
        v."id" AS "visitId"
      FROM globe_places pl
      INNER JOIN globe_visits v ON v."placeId" = pl."id"
      INNER JOIN "Photo" ph
        ON ph."visitId" = v."id"
       AND ph."status" = 'READY'
    ),
    photo_counts AS (
      SELECT rp."placeId", COUNT(*)::int AS "photoCount"
      FROM ready_photos rp
      GROUP BY rp."placeId"
    ),
    place_covers AS (
      SELECT DISTINCT ON (rp."placeId")
        rp."placeId",
        rp."id" AS "coverPhotoId",
        rp."thumbnailKey" AS "coverThumbnailKey"
      FROM ready_photos rp
      ORDER BY
        rp."placeId",
        CASE WHEN rp."isCover" THEN 0 ELSE 1 END ASC,
        rp."visitCreatedAt" ASC,
        rp."visitId" ASC,
        rp."createdAt" ASC,
        rp."id" ASC
    )
    SELECT
      g."username",
      g."displayName",
      g."avatarKey",
      g."published",
      g."style",
      CASE WHEN ${owner} THEN (
        SELECT COUNT(*)::int FROM globe_visits v
        JOIN "Photo" ph ON ph."visitId" = v."id"
        WHERE ph."status" <> 'FAILED'
      ) ELSE 0 END AS "photoSlotsUsed",
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', pl."id",
              'name', pl."name",
              'country', pl."country",
              'latitude', pl."latitude",
              'longitude', pl."longitude",
              'visitCount', COALESCE(vc."visitCount", 0),
              'photoCount', COALESCE(pc."photoCount", 0),
              'coverPhotoId', cov."coverPhotoId",
              'coverThumbnailKey', cov."coverThumbnailKey"
            )
            ORDER BY pl."createdAt" ASC, pl."id" ASC
          )
          FROM globe_places pl
          LEFT JOIN visit_counts vc ON vc."placeId" = pl."id"
          LEFT JOIN photo_counts pc ON pc."placeId" = pl."id"
          LEFT JOIN place_covers cov ON cov."placeId" = pl."id"
        ),
        '[]'::json
      ) AS "places",
      CASE WHEN ${owner} THEN '[]'::json ELSE COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', rp."id",
              'thumbnailKey', rp."thumbnailKey",
              'createdAt', to_char(rp."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
              'placeId', rp."placeId",
              'placeName', rp."placeName",
              'isCover', rp."isCover"
            )
          )
          FROM ready_photos rp
        ),
        '[]'::json
      ) END AS "readyPhotos"
    FROM target_globe g
  `;
  if (!row) return null;

  return {
    username: row.username,
    published: row.published,
    avatarKey: row.avatarKey,
    displayName: row.displayName,
    style: row.style,
    photoSlotsUsed: row.photoSlotsUsed,
    places: parseJsonArray<GlobePlaceRecord>(row.places),
    readyPhotos: parseJsonArray<RawReadyPhotoRecord>(row.readyPhotos).map(
      (photo) => ({
        ...photo,
        createdAt: new Date(photo.createdAt),
      }),
    ),
  };
}

export async function readPublicGlobePreview(username: string) {
  const globe = await readPublishedGlobe(username);
  return globe ? publicGlobePreview(globe) : null;
}

export function publicGlobePreview(globe: GlobeRecord) {
  const places = globe.places.map((place) => ({
    id: place.id,
    name: place.name,
    latitude: place.latitude,
    longitude: place.longitude,
    country: place.country,
  }));
  const photos = [...globe.readyPhotos].sort(
    (a, b) =>
      b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id),
  );
  const cover = photos.find((photo) => photo.isCover);
  const postcards = cover
    ? [cover, ...photos.filter((photo) => photo !== cover)].slice(0, 3)
    : photos.slice(0, 3);
  const revision = createHash("sha256")
    .update(
      JSON.stringify([
        "share-image-v1",
        globe.displayName,
        globe.style,
        places,
        photos.map(({ id, isCover }) => [id, isCover]),
      ]),
    )
    .digest("hex")
    .slice(0, 24);

  return {
    displayName: globe.displayName,
    style: globe.style,
    places,
    postcards,
    photoCount: photos.length,
    countryCount: new Set(places.map((place) => place.country)).size,
    revision,
  };
}
