import type { GlobeDto, GalleryDto } from "./types";

export function demoPhotoKey(
  id: string,
  file: "thumbnail.webp" | "display.webp",
) {
  return `photos/demo-v1-${id}/${file}`;
}

const entries = [
  ["paris", "Paris", "FR", 48.8566, 2.3522, "A morning with nowhere to be."],
  [
    "kyoto",
    "Kyoto",
    "JP",
    35.0116,
    135.7681,
    "Taking the quiet way through the city.",
  ],
  [
    "cinque-terre",
    "Cinque Terre",
    "IT",
    44.119,
    9.709,
    "The view was worth the long walk.",
  ],
  ["santorini", "Oia", "GR", 36.4618, 25.3753, "One last evening by the sea."],
  [
    "venice",
    "Venice",
    "IT",
    45.4408,
    12.3155,
    "Getting a little lost on purpose.",
  ],
  [
    "bangkok",
    "Bangkok",
    "TH",
    13.7563,
    100.5018,
    "A city that never stops surprising you.",
  ],
] as const;
export const demoGlobe: GlobeDto = {
  avatarUrl: null,
  username: "the-long-way-home",
  displayName: "The long way home",
  published: true,
  style: "dotted",
  countryCount: 5,
  photoCount: 6,
  visitCount: 8,
  places: entries.map(([id, name, country, latitude, longitude]) => ({
    id,
    name,
    country,
    latitude,
    longitude,
    photoCount: 1,
    visitCount: id === "paris" ? 3 : 1,
    coverPhotoId: id,
    coverUrl: `/api/demo/${id}/thumbnail.webp`,
  })),
};
export function demoGallery(id: string): GalleryDto {
  return {
    photos: entries
      .filter((e) => e[0] === id)
      .map(([id, , , , , caption]) => ({
        id,
        caption,
        thumbnailUrl: `/api/demo/${id}/thumbnail.webp`,
        displayUrl: `/api/demo/${id}/display.webp`,
      })),
  };
}
