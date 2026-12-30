import { readFileSync } from "node:fs";
import type { BrowserContext, Route } from "@playwright/test";

export const OPENFREEMAP_ORIGIN = "https://tiles.openfreemap.org";
export const OPENFREEMAP_CORS_HEADERS = { "access-control-allow-origin": "*" };
const BLANK_PBF = Buffer.alloc(0);
const TINY_PNG = readFileSync(new URL("../fixtures/tiny.png", import.meta.url));

const MINIMAL_TILEJSON = {
  tilejson: "3.0.0",
  name: "OpenFreeMap test fixture",
  scheme: "xyz",
  tiles: [`${OPENFREEMAP_ORIGIN}/planet/{z}/{x}/{y}.pbf`],
  minzoom: 0,
  maxzoom: 14,
  bounds: [-180, -85.0511, 180, 85.0511],
  center: [2.3522, 48.8566, 6],
  attribution: "© OpenFreeMap",
  vector_layers: [
    { id: "water", fields: {} },
    { id: "waterway", fields: {} },
    { id: "water_name", fields: {} },
    { id: "landcover", fields: {} },
    { id: "landuse", fields: {} },
    { id: "park", fields: {} },
    { id: "boundary", fields: {} },
    { id: "transportation", fields: {} },
    { id: "transportation_name", fields: {} },
    { id: "building", fields: {} },
    { id: "place", fields: {} },
  ],
};

const MINIMAL_STYLE_JSON = {
  version: 8,
  name: "OpenFreeMap test style",
  sources: {
    openfreemap: {
      type: "vector",
      url: `${OPENFREEMAP_ORIGIN}/planet`,
    },
  },
  glyphs: `${OPENFREEMAP_ORIGIN}/fonts/{fontstack}/{range}.pbf`,
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#f4f3ee" },
    },
  ],
};

export async function fulfillOpenFreeMap(route: Route) {
  const request = route.request();
  if (request.method() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        ...OPENFREEMAP_CORS_HEADERS,
        "access-control-allow-methods": "GET, HEAD, OPTIONS",
      },
    });
    return;
  }

  const { pathname } = new URL(request.url());
  if (pathname.endsWith(".pbf") || pathname.endsWith(".mvt")) {
    await route.fulfill({
      status: 200,
      headers: OPENFREEMAP_CORS_HEADERS,
      contentType: "application/x-protobuf",
      body: BLANK_PBF,
    });
    return;
  }
  if (pathname.endsWith(".png")) {
    await route.fulfill({
      status: 200,
      headers: OPENFREEMAP_CORS_HEADERS,
      contentType: "image/png",
      body: TINY_PNG,
    });
    return;
  }
  if (pathname.startsWith("/sprites/") && pathname.endsWith(".json")) {
    await route.fulfill({
      status: 200,
      headers: OPENFREEMAP_CORS_HEADERS,
      contentType: "application/json",
      body: "{}",
    });
    return;
  }
  if (pathname.startsWith("/styles/")) {
    await route.fulfill({
      status: 200,
      headers: OPENFREEMAP_CORS_HEADERS,
      contentType: "application/json",
      body: JSON.stringify(MINIMAL_STYLE_JSON),
    });
    return;
  }
  await route.fulfill({
    status: 200,
    headers: OPENFREEMAP_CORS_HEADERS,
    contentType: "application/json",
    body: JSON.stringify(MINIMAL_TILEJSON),
  });
}

export async function stubOpenFreeMap(context: BrowserContext) {
  const requests: string[] = [];
  await context.route(`${OPENFREEMAP_ORIGIN}/**`, async (route) => {
    requests.push(route.request().url());
    await fulfillOpenFreeMap(route);
  });
  return requests;
}
