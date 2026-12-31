import { describe, expect, it } from "vitest";
import {
  expression,
  latest,
  validateStyleMin,
} from "@maplibre/maplibre-gl-style-spec";
import type {
  LayerSpecification,
  SymbolLayerSpecification,
  VectorSourceSpecification,
} from "maplibre-gl";
import {
  DETAIL_LABEL_LAYER_IDS,
  DETAIL_SOURCE_ID,
  OPENFREEMAP_ATTRIBUTION,
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_TILEJSON_URL,
  detailStyle,
} from "../src/lib/detail-style";

import { GLOBE_STYLE_OPTIONS, GLOBE_STYLES } from "../src/lib/globe-style";

const VARIANTS: Array<{
  label: string;
  classic: boolean;
  dark: boolean;
}> = [
  { label: "grayscale light", classic: false, dark: false },
  { label: "grayscale dark", classic: false, dark: true },
  { label: "classic light", classic: true, dark: false },
  { label: "classic dark", classic: true, dark: true },
];

const ALLOWED_FONTS = new Set([
  "Noto Sans Regular",
  "Noto Sans Bold",
  "Noto Sans Italic",
]);

function findLayer(
  layers: LayerSpecification[],
  id: string,
): LayerSpecification {
  const layer = layers.find((entry) => entry.id === id);
  expect(layer, `missing layer ${id}`).toBeDefined();
  return layer!;
}

function evaluateTextField(
  layer: SymbolLayerSpecification,
  properties: Record<string, string | number | undefined>,
  isSupportedScript = (_text: string) => true,
): string {
  const field = layer.layout?.["text-field"];
  expect(field).toBeDefined();
  const parsed = expression.createExpression(
    field,
    latest.layout_symbol["text-field"],
  );
  if (parsed.result !== "success") {
    throw new Error(
      `Invalid text-field on ${layer.id}: ${parsed.value.map((e) => e.message).join("; ")}`,
    );
  }
  const cleanProps: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value !== undefined) cleanProps[key] = value;
  }
  const result = parsed.value.evaluate(
    { zoom: 10, isSupportedScript },
    {
      type: 1,
      properties: cleanProps,
    },
  );
  return String(result);
}

describe("detailStyle", () => {
  it.each(VARIANTS)(
    "produces a valid MapLibre v5 globe style for $label",
    ({ classic, dark }) => {
      const style = detailStyle(classic, dark);
      const errors = validateStyleMin(style);
      expect(errors).toEqual([]);

      expect(style.version).toBe(8);
      expect(style.projection).toEqual({ type: "globe" });
      expect(style.sprite).toBeUndefined();
      expect(style.glyphs).toBe(OPENFREEMAP_GLYPHS_URL);

      const source = style.sources[
        DETAIL_SOURCE_ID
      ] as VectorSourceSpecification;
      expect(source).toEqual({
        type: "vector",
        url: OPENFREEMAP_TILEJSON_URL,
        attribution: OPENFREEMAP_ATTRIBUTION,
      });
      expect(source.attribution).toContain("OpenFreeMap");
      expect(source.attribution).toContain("OpenMapTiles");
      expect(source.attribution).toContain("OpenStreetMap");
    },
  );

  it.each(VARIANTS)(
    "uses only verified OpenFreeMap glyphs and no external sprites for $label",
    ({ classic, dark }) => {
      const style = detailStyle(classic, dark);
      const ids = new Set<string>();
      for (const layer of style.layers) {
        expect(ids.has(layer.id), `duplicate layer id ${layer.id}`).toBe(false);
        ids.add(layer.id);

        if (layer.type === "symbol") {
          expect(layer.layout?.["icon-image"]).toBeUndefined();
          const fonts = layer.layout?.["text-font"];
          if (Array.isArray(fonts)) {
            for (const font of fonts) {
              expect(ALLOWED_FONTS.has(String(font))).toBe(true);
            }
          }
        }
      }
    },
  );

  it("renders English country names and localized settlement, district, and street names", () => {
    const style = detailStyle(false, false);

    const countryLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.country,
    ) as SymbolLayerSpecification;
    const cityLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.city,
    ) as SymbolLayerSpecification;
    expect(
      evaluateTextField(
        cityLayer,
        { name: "القاهرة", "name:nonlatin": "القاهرة", "name:latin": "Cairo" },
        () => false,
      ),
    ).toBe("Cairo");
    const townLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.town,
    ) as SymbolLayerSpecification;
    const villageLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.village,
    ) as SymbolLayerSpecification;
    const districtLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.district,
    ) as SymbolLayerSpecification;
    const streetLayer = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.streetMinor,
    ) as SymbolLayerSpecification;

    expect(
      evaluateTextField(countryLayer, {
        class: "country",
        name: "Slovensko",
        "name:en": "Slovakia",
        name_en: "Slovakia",
        "name:latin": "Slovensko",
      }),
    ).toBe("Slovakia");

    expect(
      evaluateTextField(countryLayer, {
        class: "country",
        name: "Ελλάδα",
        "name:en": "Greece",
        name_en: "Greece",
        "name:latin": "Greece",
        "name:nonlatin": "Ελλάδα",
      }),
    ).toBe("Greece");

    expect(
      evaluateTextField(cityLayer, {
        class: "city",
        name: "Košice",
        "name:en": "Košice",
        "name:latin": "Košice",
      }),
    ).toBe("Košice");

    expect(
      evaluateTextField(townLayer, {
        class: "town",
        name: "Moldava nad Bodvou",
        "name:latin": "Moldava nad Bodvou",
      }),
    ).toBe("Moldava nad Bodvou");

    expect(
      evaluateTextField(villageLayer, {
        class: "village",
        name: "Veľká Ida",
        "name:latin": "Veľká Ida",
      }),
    ).toBe("Veľká Ida");

    expect(
      evaluateTextField(districtLayer, {
        class: "suburb",
        name: "Staré Mesto",
        "name:en": "Old Town",
        "name:latin": "Staré Mesto",
      }),
    ).toBe("Staré Mesto");

    expect(
      evaluateTextField(cityLayer, {
        class: "city",
        name: "東京都",
        "name:en": "Tokyo",
        "name:latin": "Tokyo",
        "name:nonlatin": "東京都",
      }),
    ).toBe("Tokyo\n東京都");

    expect(
      evaluateTextField(streetLayer, {
        class: "minor",
        name: "Rázusova",
        "name:latin": "Rázusova",
      }),
    ).toBe("Rázusova");
  });

  it("includes progressive zoom layers for water, borders, roads, buildings, districts, and streets", () => {
    const style = detailStyle(true, false);
    const layerIds = style.layers.map((layer) => layer.id);

    for (const requiredId of [
      "background",
      "water",
      "waterway",
      "building",
      "road-minor",
      "road-secondary",
      "road-primary",
      "road-motorway",
      "boundary-region",
      "boundary-country",
      DETAIL_LABEL_LAYER_IDS.streetMinor,
      DETAIL_LABEL_LAYER_IDS.streetMajor,
      DETAIL_LABEL_LAYER_IDS.district,
      DETAIL_LABEL_LAYER_IDS.village,
      DETAIL_LABEL_LAYER_IDS.town,
      DETAIL_LABEL_LAYER_IDS.city,
      DETAIL_LABEL_LAYER_IDS.capital,
      DETAIL_LABEL_LAYER_IDS.country,
    ]) {
      expect(layerIds).toContain(requiredId);
    }

    const building = findLayer(style.layers, "building");
    const streetMinor = findLayer(
      style.layers,
      DETAIL_LABEL_LAYER_IDS.streetMinor,
    );
    const district = findLayer(style.layers, DETAIL_LABEL_LAYER_IDS.district);
    const town = findLayer(style.layers, DETAIL_LABEL_LAYER_IDS.town);
    const country = findLayer(style.layers, DETAIL_LABEL_LAYER_IDS.country);

    expect(building.minzoom).toBeGreaterThanOrEqual(13);
    expect(streetMinor.minzoom).toBeGreaterThanOrEqual(14);
    expect(district.minzoom).toBeGreaterThan(town.minzoom ?? 0);
    expect(country.minzoom ?? 0).toBe(0);

    // Higher-priority country labels appear after local labels in MapLibre's symbol order.
    expect(layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.country)).toBeGreaterThan(
      layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.city),
    );
    expect(layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.city)).toBeGreaterThan(
      layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.town),
    );
    expect(layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.town)).toBeGreaterThan(
      layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.village),
    );
    expect(layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.village)).toBeGreaterThan(
      layerIds.indexOf(DETAIL_LABEL_LAYER_IDS.district),
    );
  });

  it("differentiates Grayscale and Classic palettes across light and dark modes", () => {
    const grayscaleLight = detailStyle(false, false);
    const grayscaleDark = detailStyle(false, true);
    const classicLight = detailStyle(true, false);
    const classicDark = detailStyle(true, true);

    expect(grayscaleLight.name).toBe("GlobeAlbum Grayscale Light");
    expect(grayscaleDark.name).toBe("GlobeAlbum Grayscale Dark");
    expect(classicLight.name).toBe("GlobeAlbum Classic Light");
    expect(classicDark.name).toBe("GlobeAlbum Classic Dark");

    expect(GLOBE_STYLES).toEqual(["dotted", "atlas", "orbit"]);
    expect(GLOBE_STYLE_OPTIONS.dotted.name).toBe("Dotted");
    expect(GLOBE_STYLE_OPTIONS.atlas.name).toBe("Grayscale");
    expect(GLOBE_STYLE_OPTIONS.orbit.name).toBe("Classic");

    const bgColor = (style: ReturnType<typeof detailStyle>) => {
      const bg = findLayer(style.layers, "background");
      return bg.type === "background" ? bg.paint?.["background-color"] : "";
    };
    const waterColor = (style: ReturnType<typeof detailStyle>) => {
      const water = findLayer(style.layers, "water");
      return water.type === "fill" ? water.paint?.["fill-color"] : "";
    };

    const backgrounds = new Set([
      bgColor(grayscaleLight),
      bgColor(grayscaleDark),
      bgColor(classicLight),
      bgColor(classicDark),
    ]);
    expect(backgrounds.size).toBe(4);

    const waters = new Set([
      waterColor(grayscaleLight),
      waterColor(grayscaleDark),
      waterColor(classicLight),
      waterColor(classicDark),
    ]);
    expect(waters.size).toBe(4);

    // Grayscale light keeps a bright white land canvas; Classic light uses muted natural green land and blue water.
    expect(bgColor(grayscaleLight)).toBe("#ffffff");
    expect(bgColor(classicLight)).toBe("#d7e4d1");
    expect(waterColor(classicLight)).toBe("#b6d6e4");
  });
});
