import { describe, it, expect } from "vitest";
import { regionalView, wrappedLongitude } from "../src/lib/detail-camera";
describe("detail camera", () => {
  it("tracks the projected globe size across viewports", () => {
    const view = regionalView(48, 21, 600, 50, 0.5);
    expect(view.zoom).toBeGreaterThan(3);
    expect(regionalView(48, 21, 1200, 50, 0.5).zoom).toBeCloseTo(view.zoom + 1);
    expect(regionalView(48, 21, 120, 50, 0.5)).toEqual({
      lat: 48,
      lng: 21,
      zoom: 3,
    });
  });
  it("matches the larger projected radius at high latitudes and guards invalid lens data", () => {
    const equator = regionalView(0, 0, 800, 50, 0.5);
    expect(regionalView(60, 0, 800, 50, 0.5).zoom).toBeCloseTo(
      equator.zoom - 1,
    );
    expect(regionalView(90, 0, 800, NaN, 0)).toEqual({
      lat: 85,
      lng: 0,
      zoom: 3,
    });
  });
  it("places pins on the nearest copy of the world", () => {
    expect(wrappedLongitude(-179, 179)).toBe(181);
    expect(wrappedLongitude(179, -179)).toBe(-181);
    expect(wrappedLongitude(21, 17)).toBe(21);
  });
});
