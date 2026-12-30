import { describe, it, expect } from "vitest";
import {
  overviewView,
  overviewZoom,
  placeView,
  wrappedLongitude,
} from "../src/lib/detail-camera";
import type { PlaceDto } from "../src/lib/types";

const samplePlace: PlaceDto = {
  id: "paris",
  name: "Paris",
  country: "FR",
  latitude: 48.8566,
  longitude: 2.3522,
  visitedAt: null,
  photoCount: 2,
  coverUrl: "/demo/paris.jpg",
  coverThumbUrl: "/demo/paris.jpg",
  coverWidth: 800,
  coverHeight: 600,
};

describe("detail camera", () => {
  it("computes overview zoom scaled to viewport size and clamps extremes", () => {
    const mobile = overviewZoom(375, 812);
    const desktop = overviewZoom(1280, 800);
    expect(mobile).toBeGreaterThanOrEqual(0.7);
    expect(desktop).toBeGreaterThan(mobile);
    expect(desktop).toBeLessThanOrEqual(2.35);
    expect(overviewZoom(100, 100)).toBe(0.7);
    expect(overviewZoom(4000, 4000)).toBe(2.35);
    expect(overviewZoom(0, NaN)).toBe(1.6);
  });

  it("centers overviewView on selected or featured place and defaults safely", () => {
    const selected = overviewView([samplePlace], "paris", 800, 600);
    expect(selected.lat).toBe(samplePlace.latitude);
    expect(selected.lng).toBe(samplePlace.longitude);
    expect(selected.zoom).toBe(overviewZoom(800, 600));

    const empty = overviewView([], undefined, 800, 600);
    expect(empty.lat).toBe(30);
    expect(empty.lng).toBe(16);

    expect(placeView(samplePlace)).toEqual({
      lat: samplePlace.latitude,
      lng: samplePlace.longitude,
      zoom: 12,
    });
  });

  it("places pins on the nearest copy of the world", () => {
    expect(wrappedLongitude(-179, 179)).toBe(181);
    expect(wrappedLongitude(179, -179)).toBe(-181);
    expect(wrappedLongitude(21, 17)).toBe(21);
  });
});
