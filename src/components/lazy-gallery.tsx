"use client";

import dynamic from "next/dynamic";

// Give the gallery its own Suspense boundary. Suspending the whole page
// tears down the globe's layout effects and removes its HTML markers.
export const PlaceGallery = dynamic(
  () => import("./place-gallery").then((module) => module.PlaceGallery),
  { loading: () => null },
);
