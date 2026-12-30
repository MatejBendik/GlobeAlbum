import type { PlaceDto } from "./types";

export type DetailView = { lat: number; lng: number; zoom: number };
export function placeView(place: PlaceDto): DetailView {
  return { lat: place.latitude, lng: place.longitude, zoom: 12 };
}

// Match the globe's projected equator to MapLibre's 512px zoom-zero world.
export function regionalView(
  lat: number,
  lng: number,
  height: number,
  fov: number,
  altitude: number,
): DetailView {
  lat = Math.max(-85, Math.min(85, lat));
  if (
    ![height, fov, altitude].every(
      (value) => Number.isFinite(value) && value > 0,
    ) ||
    fov >= 180
  )
    return { lat, lng, zoom: 3 };
  const focalLength = height / (2 * Math.tan((fov * Math.PI) / 360));
  const world =
    (2 * Math.PI * focalLength * Math.cos((lat * Math.PI) / 180)) / altitude;
  return { lat, lng, zoom: Math.min(6, Math.max(3, Math.log2(world / 512))) };
}

export function wrappedLongitude(lng: number, center: number) {
  return lng + 360 * Math.round((center - lng) / 360);
}
