import type { PlaceDto } from "./types";

export type DetailView = { lat: number; lng: number; zoom: number };

export const OVERVIEW_MIN_ZOOM = 0.5;
export const OVERVIEW_MAX_ZOOM = 18;

export function placeView(place: PlaceDto): DetailView {
  return { lat: place.latitude, lng: place.longitude, zoom: 12 };
}

/**
 * Compute a full-globe overview zoom level so the projected sphere fits
 * comfortably inside the container on mobile, hero, embed, and desktop sizes.
 */
export function overviewZoom(
  width: number,
  height: number,
  embedded = false,
): number {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return 1.6;
  }
  const minDim = Math.min(width, height);
  const radiusRatio = embedded ? 0.41 : 0.38;
  const zoom = Math.log2((radiusRatio * minDim * Math.PI) / 256);
  return Math.min(2.35, Math.max(0.7, Number(zoom.toFixed(2))));
}

export function overviewView(
  places: PlaceDto[],
  selectedId: string | undefined,
  width: number,
  height: number,
  embedded = false,
): DetailView {
  const target =
    places.find((place) => place.id === selectedId) ??
    places.find((place) => place.coverUrl) ??
    places[0];
  return {
    lat: target ? Math.max(-85, Math.min(85, target.latitude)) : 30,
    lng: target?.longitude ?? 16,
    zoom: overviewZoom(width, height, embedded),
  };
}

export function wrappedLongitude(lng: number, center: number) {
  return lng + 360 * Math.round((center - lng) / 360);
}
