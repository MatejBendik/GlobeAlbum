export const GLOBE_STYLES = ["dotted", "atlas", "orbit"] as const;
export type GlobeStyle = (typeof GLOBE_STYLES)[number];

export const GLOBE_STYLE_OPTIONS = {
  dotted: { name: "Dotted", description: "Minimal land dots" },
  atlas: {
    name: "Grayscale",
    description: "Grayscale borders, towns and streets",
  },
  orbit: { name: "Classic", description: "Colored land, towns and streets" },
};
