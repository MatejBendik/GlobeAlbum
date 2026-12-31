import type {
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";

/**
 * Public OpenFreeMap endpoints verified on 2026-12-30:
 * - TileJSON 3.0.0: https://tiles.openfreemap.org/planet
 * - PBF glyph ranges: https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf
 *   (Noto Sans Regular, Noto Sans Bold, Noto Sans Italic)
 */
export const OPENFREEMAP_TILEJSON_URL = "https://tiles.openfreemap.org/planet";
export const OPENFREEMAP_GLYPHS_URL =
  "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf";
export const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">&copy; OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

export const DETAIL_SOURCE_ID = "openfreemap";

export const DETAIL_LABEL_LAYER_IDS = {
  country: "label-country",
  state: "label-state",
  capital: "label-capital",
  city: "label-city",
  town: "label-town",
  village: "label-village",
  district: "label-district",
  streetMajor: "label-street-major",
  streetMinor: "label-street-minor",
  water: "label-water",
  waterLine: "label-water-line",
  waterway: "label-waterway",
} as const;

const FONT_REGULAR = ["Noto Sans Regular"];
const FONT_BOLD = ["Noto Sans Bold"];
const FONT_ITALIC = ["Noto Sans Italic"];

const POLYGON_FILTER: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["Polygon", "MultiPolygon"],
  true,
  false,
];

const LINE_FILTER: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["LineString", "MultiLineString"],
  true,
  false,
];

const POINT_FILTER: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["Point", "MultiPoint"],
  true,
  false,
];

const ENGLISH_NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name:en"],
  ["get", "name_en"],
  ["get", "name:latin"],
  ["get", "name"],
];

// Keep bilingual labels where the renderer can shape both scripts.
const LOCAL_NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name"],
  ["get", "name:latin"],
  ["get", "name:en"],
  "",
];
const LOCAL_LINE_NAME: ExpressionSpecification = [
  "case",
  ["is-supported-script", ["to-string", LOCAL_NAME]],
  LOCAL_NAME,
  ["coalesce", ["get", "name:latin"], ["get", "name:en"], ""],
];
const LOCAL_PLACE_NAME: ExpressionSpecification = [
  "case",
  [
    "all",
    ["has", "name:latin"],
    ["has", "name:nonlatin"],
    ["is-supported-script", ["to-string", ["get", "name:nonlatin"]]],
    ["!=", ["get", "name:latin"], ["get", "name:nonlatin"]],
  ],
  ["concat", ["get", "name:latin"], "\n", ["get", "name:nonlatin"]],
  LOCAL_LINE_NAME,
];

const WATER_LABEL_NAME: ExpressionSpecification = [
  "case",
  ["match", ["get", "class"], ["ocean", "sea"], true, false],
  ENGLISH_NAME,
  LOCAL_PLACE_NAME,
];

type DetailPalette = {
  name: string;
  land: string;
  residential: string;
  farmland: string;
  farmlandOpacity: number;
  grass: string;
  wood: string;
  park: string;
  ice: string;
  water: string;
  waterway: string;
  building: string;
  buildingOutline: string;
  path: string;
  roadMinor: string;
  roadMinorCasing: string;
  roadSecondary: string;
  roadSecondaryCasing: string;
  roadPrimary: string;
  roadPrimaryCasing: string;
  roadMotorway: string;
  roadMotorwayCasing: string;
  railway: string;
  borderCountry: string;
  borderRegion: string;
  labelHalo: string;
  waterHalo: string;
  labelCountry: string;
  labelState: string;
  labelCapital: string;
  labelCity: string;
  labelTown: string;
  labelVillage: string;
  labelDistrict: string;
  labelStreet: string;
  labelWater: string;
};

const PALETTES: Record<
  "grayscaleLight" | "grayscaleDark" | "classicLight" | "classicDark",
  DetailPalette
> = {
  grayscaleLight: {
    name: "GlobeAlbum Grayscale Light",
    land: "#ffffff",
    residential: "#f8f8f7",
    farmland: "#fdfdfc",
    farmlandOpacity: 0.35,
    grass: "#fcfcfb",
    wood: "#f8f9f8",
    park: "#fafbf9",
    ice: "#ffffff",
    water: "#dde4e8",
    waterway: "#cfd8dd",
    building: "#e8e8e6",
    buildingOutline: "#dadad6",
    path: "#e3e4e1",
    roadMinor: "#e2e4e3",
    roadMinorCasing: "#ffffff",
    roadSecondary: "#d6d8d7",
    roadSecondaryCasing: "#ffffff",
    roadPrimary: "#c9cccb",
    roadPrimaryCasing: "#ffffff",
    roadMotorway: "#bec2c3",
    roadMotorwayCasing: "#ffffff",
    railway: "#d2d5d4",
    borderCountry: "#9da2a0",
    borderRegion: "#cfd2d0",
    labelHalo: "rgba(248, 248, 247, 0.92)",
    waterHalo: "rgba(221, 228, 232, 0.9)",
    labelCountry: "#505659",
    labelState: "#7c8285",
    labelCapital: "#24292b",
    labelCity: "#303639",
    labelTown: "#41474a",
    labelVillage: "#5b6266",
    labelDistrict: "#747b7f",
    labelStreet: "#61676b",
    labelWater: "#74848d",
  },
  grayscaleDark: {
    name: "GlobeAlbum Grayscale Dark",
    land: "#1f2123",
    residential: "#25282b",
    farmland: "#222528",
    farmlandOpacity: 0.3,
    grass: "#222726",
    wood: "#202524",
    park: "#242928",
    ice: "#2c3033",
    water: "#141618",
    waterway: "#1b1f22",
    building: "#2a2d31",
    buildingOutline: "#363a3f",
    path: "#303438",
    roadMinor: "#303439",
    roadMinorCasing: "#191b1d",
    roadSecondary: "#3b4046",
    roadSecondaryCasing: "#181a1c",
    roadPrimary: "#464c53",
    roadPrimaryCasing: "#17191b",
    roadMotorway: "#535a62",
    roadMotorwayCasing: "#151719",
    railway: "#3c4146",
    borderCountry: "#5c6268",
    borderRegion: "#3e4349",
    labelHalo: "rgba(24, 26, 28, 0.9)",
    waterHalo: "rgba(20, 22, 24, 0.9)",
    labelCountry: "#aeb4b9",
    labelState: "#7e858b",
    labelCapital: "#f0f3f5",
    labelCity: "#dfe4e8",
    labelTown: "#cbd1d6",
    labelVillage: "#a5acb2",
    labelDistrict: "#878e94",
    labelStreet: "#99a0a6",
    labelWater: "#6c7982",
  },
  classicLight: {
    name: "GlobeAlbum Classic Light",
    land: "#d7e4d1",
    residential: "#e3e8de",
    farmland: "#dfe9d8",
    farmlandOpacity: 0.65,
    grass: "#cde0c5",
    wood: "#bfd6b6",
    park: "#c5dbb9",
    ice: "#eef4f1",
    water: "#b6d6e4",
    waterway: "#9ac1d4",
    building: "#d5ddd0",
    buildingOutline: "#bec9b8",
    path: "#c0ccb8",
    roadMinor: "#eef2ea",
    roadMinorCasing: "#c8d3c1",
    roadSecondary: "#f4f6f0",
    roadSecondaryCasing: "#bcc9b5",
    roadPrimary: "#f8f7ee",
    roadPrimaryCasing: "#b2c0aa",
    roadMotorway: "#f4edd5",
    roadMotorwayCasing: "#a9b7a2",
    railway: "#b1beb0",
    borderCountry: "#6e8b73",
    borderRegion: "#91ab95",
    labelHalo: "rgba(215, 228, 209, 0.9)",
    waterHalo: "rgba(182, 214, 228, 0.88)",
    labelCountry: "#3b5645",
    labelState: "#5c7664",
    labelCapital: "#1c3025",
    labelCity: "#263c30",
    labelTown: "#32493c",
    labelVillage: "#4a6254",
    labelDistrict: "#5d7567",
    labelStreet: "#4a6053",
    labelWater: "#477085",
  },
  classicDark: {
    name: "GlobeAlbum Classic Dark",
    land: "#24342b",
    residential: "#2a3b31",
    farmland: "#27382e",
    farmlandOpacity: 0.55,
    grass: "#213128",
    wood: "#1d2d24",
    park: "#263a2f",
    ice: "#334642",
    water: "#152933",
    waterway: "#1c3745",
    building: "#304338",
    buildingOutline: "#3d5346",
    path: "#33463b",
    roadMinor: "#34483d",
    roadMinorCasing: "#1e2d25",
    roadSecondary: "#405649",
    roadSecondaryCasing: "#1c2a22",
    roadPrimary: "#4d6557",
    roadPrimaryCasing: "#1a2820",
    roadMotorway: "#5d7765",
    roadMotorwayCasing: "#18251e",
    railway: "#42584c",
    borderCountry: "#6f917b",
    borderRegion: "#4b6656",
    labelHalo: "rgba(31, 46, 38, 0.9)",
    waterHalo: "rgba(21, 41, 51, 0.9)",
    labelCountry: "#acc6b3",
    labelState: "#7f9c89",
    labelCapital: "#eaf2ec",
    labelCity: "#dce8df",
    labelTown: "#c4d6c9",
    labelVillage: "#9db4a5",
    labelDistrict: "#849d8e",
    labelStreet: "#96ad9f",
    labelWater: "#79a3b6",
  },
};

function selectPalette(classic: boolean, dark: boolean): DetailPalette {
  if (classic) return dark ? PALETTES.classicDark : PALETTES.classicLight;
  return dark ? PALETTES.grayscaleDark : PALETTES.grayscaleLight;
}

function buildLayers(p: DetailPalette): LayerSpecification[] {
  return [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": p.land,
      },
    },
    {
      id: "landuse-residential",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "landuse",
      minzoom: 6,
      filter: ["all", POLYGON_FILTER, ["==", ["get", "class"], "residential"]],
      paint: {
        "fill-color": p.residential,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0, 9, 0.85],
      },
    },
    {
      id: "landcover-farmland",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "landcover",
      minzoom: 8,
      filter: ["all", POLYGON_FILTER, ["==", ["get", "class"], "farmland"]],
      paint: {
        "fill-color": p.farmland,
        "fill-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          8,
          0,
          11,
          p.farmlandOpacity,
        ],
      },
    },
    {
      id: "landcover-grass",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "landcover",
      minzoom: 9,
      filter: ["all", POLYGON_FILTER, ["==", ["get", "class"], "grass"]],
      paint: {
        "fill-color": p.grass,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 12, 0.75],
      },
    },
    {
      id: "landcover-wood",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "landcover",
      minzoom: 7,
      filter: ["all", POLYGON_FILTER, ["==", ["get", "class"], "wood"]],
      paint: {
        "fill-color": p.wood,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 10, 0.8],
      },
    },
    {
      id: "park",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "park",
      minzoom: 5,
      filter: POLYGON_FILTER,
      paint: {
        "fill-color": p.park,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0, 8, 0.7],
      },
    },
    {
      id: "landcover-ice",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "landcover",
      maxzoom: 9,
      filter: [
        "all",
        POLYGON_FILTER,
        ["match", ["get", "subclass"], ["glacier", "ice_shelf"], true, false],
      ],
      paint: {
        "fill-color": p.ice,
        "fill-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          0.85,
          8,
          0.35,
          9,
          0,
        ],
      },
    },
    {
      id: "waterway",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "waterway",
      minzoom: 5,
      filter: ["all", LINE_FILTER, ["!=", ["get", "brunnel"], "tunnel"]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.waterway,
        "line-width": [
          "interpolate",
          ["exponential", 1.3],
          ["zoom"],
          5,
          ["case", ["==", ["get", "class"], "river"], 0.6, 0.25],
          10,
          ["case", ["==", ["get", "class"], "river"], 1.4, 0.6],
          15,
          ["case", ["==", ["get", "class"], "river"], 3.5, 1.4],
        ],
        "line-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          5,
          ["case", ["==", ["get", "class"], "river"], 0.6, 0],
          9,
          ["case", ["==", ["get", "class"], "river"], 0.9, 0.45],
          12,
          1,
        ],
      },
    },
    {
      id: "water",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "water",
      filter: ["all", POLYGON_FILTER, ["!=", ["get", "brunnel"], "tunnel"]],
      paint: {
        "fill-antialias": false,
        "fill-color": p.water,
      },
    },
    {
      id: "building",
      type: "fill",
      source: DETAIL_SOURCE_ID,
      "source-layer": "building",
      minzoom: 13,
      filter: POLYGON_FILTER,
      paint: {
        "fill-color": p.building,
        "fill-outline-color": p.buildingOutline,
        "fill-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          13,
          0,
          14.2,
          0.75,
          16,
          0.95,
        ],
      },
    },
    {
      id: "road-path",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 13,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["path", "track"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.path,
        "line-dasharray": [2, 2],
        "line-width": ["interpolate", ["linear"], ["zoom"], 13, 0.6, 17, 1.3],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 0.8],
      },
    },
    {
      id: "road-minor-casing",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 13,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["minor", "service"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadMinorCasing,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          13,
          1.4,
          15,
          3.4,
          18,
          8.2,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 0.85],
      },
    },
    {
      id: "road-minor",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 11,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["minor", "service"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadMinor,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          11,
          0.45,
          14,
          1.6,
          16,
          3.6,
          18,
          6.8,
        ],
        "line-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          11,
          0.25,
          13,
          0.9,
        ],
      },
    },
    {
      id: "road-secondary-casing",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 11,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["secondary", "tertiary"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadSecondaryCasing,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          11,
          2,
          14,
          4.2,
          18,
          10.5,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 12.5, 0.9],
      },
    },
    {
      id: "road-secondary",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 8,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["secondary", "tertiary"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadSecondary,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          8,
          0.45,
          11,
          1.2,
          14,
          2.8,
          18,
          8.5,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.3, 10, 0.95],
      },
    },
    {
      id: "road-primary-casing",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 9,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["primary", "trunk"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadPrimaryCasing,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          9,
          1.8,
          14,
          5.2,
          18,
          12.5,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 11, 0.9],
      },
    },
    {
      id: "road-primary",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 6,
      filter: [
        "all",
        LINE_FILTER,
        ["match", ["get", "class"], ["primary", "trunk"], true, false],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadPrimary,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          6,
          0.5,
          10,
          1.4,
          14,
          3.6,
          18,
          10,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.35, 8, 0.95],
      },
    },
    {
      id: "road-motorway-casing",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 7,
      filter: ["all", LINE_FILTER, ["==", ["get", "class"], "motorway"]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadMotorwayCasing,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          7,
          1.8,
          12,
          4.2,
          18,
          14.5,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 9.5, 0.9],
      },
    },
    {
      id: "road-motorway",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 4,
      filter: ["all", LINE_FILTER, ["==", ["get", "class"], "motorway"]],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.roadMotorway,
        "line-width": [
          "interpolate",
          ["exponential", 1.5],
          ["zoom"],
          4,
          0.55,
          8,
          1.2,
          12,
          2.8,
          18,
          11.5,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.35, 7, 0.95],
      },
    },
    {
      id: "railway",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation",
      minzoom: 12,
      filter: [
        "all",
        LINE_FILTER,
        ["==", ["get", "class"], "rail"],
        ["!", ["has", "service"]],
      ],
      paint: {
        "line-color": p.railway,
        "line-dasharray": [3, 3],
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.7, 16, 1.3],
        "line-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          12,
          0,
          13.5,
          0.75,
        ],
      },
    },
    {
      id: "boundary-region",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "boundary",
      minzoom: 5,
      filter: [
        "all",
        ["==", ["typeof", ["get", "admin_level"]], "number"],
        [">=", ["get", "admin_level"], 3],
        ["<=", ["get", "admin_level"], 6],
        ["!=", ["get", "maritime"], 1],
        ["!=", ["get", "disputed"], 1],
        ["!", ["has", "claimed_by"]],
      ],
      layout: {
        "line-join": "round",
      },
      paint: {
        "line-color": p.borderRegion,
        "line-dasharray": [3, 2],
        "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 11, 1],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0, 7, 0.7],
      },
    },
    {
      id: "boundary-country-disputed",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "boundary",
      filter: [
        "all",
        ["==", ["get", "disputed"], 1],
        ["!=", ["get", "maritime"], 1],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.borderCountry,
        "line-dasharray": [2, 2],
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          0.55,
          6,
          1.1,
          12,
          1.8,
        ],
        "line-opacity": 0.72,
      },
    },
    {
      id: "boundary-country",
      type: "line",
      source: DETAIL_SOURCE_ID,
      "source-layer": "boundary",
      filter: [
        "all",
        ["==", ["get", "admin_level"], 2],
        ["!=", ["get", "maritime"], 1],
        ["!=", ["get", "disputed"], 1],
        ["!", ["has", "claimed_by"]],
      ],
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": p.borderCountry,
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          0.6,
          5,
          0.95,
          10,
          1.6,
          14,
          2.2,
        ],
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 0, 0.75, 4, 0.88],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.streetMinor,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation_name",
      minzoom: 14,
      filter: [
        "all",
        LINE_FILTER,
        ["!=", LOCAL_LINE_NAME, ""],
        [
          "match",
          ["get", "class"],
          ["minor", "service", "track", "pedestrian"],
          true,
          false,
        ],
      ],
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 320,
        "text-field": LOCAL_LINE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": ["interpolate", ["linear"], ["zoom"], 14, 9.5, 17, 11.5],
        "text-max-angle": 30,
        "text-rotation-alignment": "map",
        "text-pitch-alignment": "viewport",
      },
      paint: {
        "text-color": p.labelStreet,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.3,
        "text-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 14.8, 0.9],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.streetMajor,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "transportation_name",
      minzoom: 12,
      filter: [
        "all",
        LINE_FILTER,
        ["!=", LOCAL_LINE_NAME, ""],
        [
          "match",
          ["get", "class"],
          ["motorway", "trunk", "primary", "secondary", "tertiary"],
          true,
          false,
        ],
      ],
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 360,
        "text-field": LOCAL_LINE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 16, 12],
        "text-max-angle": 30,
        "text-rotation-alignment": "map",
        "text-pitch-alignment": "viewport",
      },
      paint: {
        "text-color": p.labelStreet,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.5,
        "text-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          12,
          0,
          12.8,
          0.95,
        ],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.waterway,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "waterway",
      minzoom: 11,
      filter: [
        "all",
        LINE_FILTER,
        ["!=", ["get", "brunnel"], "tunnel"],
        ["has", "name"],
      ],
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 380,
        "text-field": LOCAL_LINE_NAME,
        "text-font": FONT_ITALIC,
        "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 15, 11.5],
        "text-letter-spacing": 0.06,
        "text-max-angle": 30,
      },
      paint: {
        "text-color": p.labelWater,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.waterLine,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "water_name",
      minzoom: 3,
      filter: LINE_FILTER,
      layout: {
        "symbol-placement": "line",
        "text-field": WATER_LABEL_NAME,
        "text-font": FONT_ITALIC,
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 8, 12.5],
        "text-letter-spacing": 0.14,
      },
      paint: {
        "text-color": p.labelWater,
        "text-halo-color": p.waterHalo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.water,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "water_name",
      minzoom: 2,
      filter: POINT_FILTER,
      layout: {
        "text-field": WATER_LABEL_NAME,
        "text-font": FONT_ITALIC,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          2,
          ["case", ["==", ["get", "class"], "ocean"], 11.5, 9.5],
          6,
          ["case", ["==", ["get", "class"], "ocean"], 13.5, 11],
          12,
          12,
        ],
        "text-letter-spacing": 0.12,
        "text-max-width": 7,
      },
      paint: {
        "text-color": p.labelWater,
        "text-halo-color": p.waterHalo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.district,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 11,
      filter: [
        "match",
        ["get", "class"],
        ["suburb", "quarter", "neighbourhood"],
        true,
        false,
      ],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "rank"], 20],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 15, 12],
        "text-letter-spacing": 0.04,
        "text-max-width": 8,
        "text-padding": 4,
      },
      paint: {
        "text-color": p.labelDistrict,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.4,
        "text-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 11.8, 1],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.village,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 9.5,
      filter: [
        "match",
        ["get", "class"],
        ["village", "hamlet", "isolated_dwelling"],
        true,
        false,
      ],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "rank"], 18],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          9.5,
          11,
          13,
          12,
          16,
          13,
        ],
        "text-max-width": 8,
        "text-padding": 3,
      },
      paint: {
        "text-color": p.labelVillage,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.5,
        "text-opacity": ["interpolate", ["linear"], ["zoom"], 9.5, 0.6, 10, 1],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.town,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 7,
      filter: [
        "all",
        ["==", ["get", "class"], "town"],
        ["!=", ["get", "capital"], 2],
      ],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "rank"], 14],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          7,
          10.5,
          11,
          12.5,
          15,
          14.5,
        ],
        "text-max-width": 8,
        "text-padding": 4,
      },
      paint: {
        "text-color": p.labelTown,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.6,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.state,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 4.5,
      maxzoom: 8.5,
      filter: ["match", ["get", "class"], ["state", "province"], true, false],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "rank"], 8],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_REGULAR,
        "text-transform": "uppercase",
        "text-letter-spacing": 0.12,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4.5, 9, 7.5, 11],
        "text-max-width": 7,
      },
      paint: {
        "text-color": p.labelState,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.4,
        "text-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          4.5,
          0,
          5.5,
          0.85,
          7.5,
          0.75,
          8.5,
          0,
        ],
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.city,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 4,
      filter: [
        "all",
        ["==", ["get", "class"], "city"],
        ["!=", ["get", "capital"], 2],
      ],
      layout: {
        "text-offset": [0, 1.35],
        "symbol-sort-key": ["coalesce", ["get", "rank"], 10],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_REGULAR,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          4,
          10.5,
          8,
          13,
          13,
          16.5,
        ],
        "text-max-width": 8,
        "text-padding": 5,
      },
      paint: {
        "text-color": p.labelCity,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.8,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.capital,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 3,
      filter: [
        "all",
        ["match", ["get", "class"], ["town", "city"], true, false],
        ["==", ["get", "capital"], 2],
      ],
      layout: {
        "text-offset": [0, 1.35],
        "symbol-sort-key": ["coalesce", ["get", "rank"], 5],
        "text-field": LOCAL_PLACE_NAME,
        "text-font": FONT_BOLD,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          3,
          11,
          7,
          13.5,
          12,
          17,
        ],
        "text-max-width": 8,
        "text-padding": 6,
      },
      paint: {
        "text-color": p.labelCapital,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.9,
      },
    },
    {
      id: DETAIL_LABEL_LAYER_IDS.country,
      type: "symbol",
      source: DETAIL_SOURCE_ID,
      "source-layer": "place",
      minzoom: 0,
      maxzoom: 9,
      filter: ["==", ["get", "class"], "country"],
      layout: {
        "symbol-sort-key": ["coalesce", ["get", "rank"], 6],
        "text-field": ENGLISH_NAME,
        "text-font": FONT_BOLD,
        "text-transform": "uppercase",
        "text-letter-spacing": 0.1,
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1,
          [
            "case",
            ["==", ["get", "rank"], 1],
            11.5,
            ["==", ["get", "rank"], 2],
            10,
            9,
          ],
          5,
          [
            "case",
            ["==", ["get", "rank"], 1],
            15,
            ["==", ["get", "rank"], 2],
            13.5,
            12,
          ],
          8,
          [
            "case",
            ["==", ["get", "rank"], 1],
            17.5,
            ["==", ["get", "rank"], 2],
            15.5,
            14,
          ],
        ],
        "text-max-width": 7,
        "text-padding": 6,
      },
      paint: {
        "text-color": p.labelCountry,
        "text-halo-color": p.labelHalo,
        "text-halo-width": 1.8,
        "text-opacity": ["interpolate", ["linear"], ["zoom"], 7.2, 1, 9, 0],
      },
    },
  ];
}

const styleCache = new Map<string, StyleSpecification>();

export function detailStyle(
  classic: boolean,
  dark: boolean,
): StyleSpecification {
  const key = `${classic}:${dark}`;
  const cached = styleCache.get(key);
  if (cached) return cached;
  const palette = selectPalette(classic, dark);
  const spec: StyleSpecification = {
    version: 8,
    name: palette.name,
    projection: { type: "globe" },
    glyphs: OPENFREEMAP_GLYPHS_URL,
    sources: {
      [DETAIL_SOURCE_ID]: {
        type: "vector",
        url: OPENFREEMAP_TILEJSON_URL,
        attribution: OPENFREEMAP_ATTRIBUTION,
      },
    },
    layers: buildLayers(palette),
  };
  styleCache.set(key, spec);
  return spec;
}
