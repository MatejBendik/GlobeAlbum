"use client";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { useTheme } from "next-themes";
import { MeshPhongMaterial } from "three";
import type { PlaceDto } from "@/lib/types";
import { choosePostcards, postcardScale } from "@/lib/marker-layout";

const dottedPalette = {
  light: { ocean: "#f4f3ee", atmosphere: "#d9d6cb", dots: "#858b88" },
  dark: { ocean: "#14171b", atmosphere: "#8597b4", dots: "#6c737e" },
};
const surfaceAltitude = 0;
const keepSurfaceElementsMounted = () => {};

export default function GlobeRenderer({
  places,
  selectedId,
  focusRequest,
  onSelect,
  rotating,
  active = true,
  embedded = false,
  reset,
  width,
  height,
  onFailure,
}: {
  places: PlaceDto[];
  selectedId?: string;
  focusRequest?: { placeId: string };
  onSelect: (id: string) => void;
  rotating: boolean;
  active?: boolean;
  embedded?: boolean;
  reset: number;
  width: number;
  height: number;
  onFailure: () => void;
}) {
  const { resolvedTheme, forcedTheme } = useTheme();
  const dark = (forcedTheme ?? resolvedTheme) === "dark";
  const palette = dottedPalette[dark ? "dark" : "light"];

  // Perspective projection fits height; compensate for narrow portrait viewports.
  const cameraScale = Math.max(1, height / width);
  const featured = places.find((place) => place.coverUrl) ?? places[0];
  const focusPlace = useEffectEvent(
    (animate: boolean, placeId = selectedId) => {
      const current = globe.current;
      if (!current) return;
      const selected = places.find((place) => place.id === placeId);
      const place = selected ?? featured;
      const controls = current.controls();
      // Flush momentum from the previous drag before changing the view.
      const damping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = damping;
      current.pointOfView(
        {
          lat: place?.latitude ?? 30,
          lng: place?.longitude ?? 16,
          altitude:
            (selected ? 2.7 : 3.15) * cameraScale * (embedded ? 0.84 : 1) - 1,
        },
        animate &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 650
          : 0,
      );
    },
  );
  const stage = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeMethods | undefined>(undefined);
  const [dots, setDots] = useState<{ lat: number; lng: number }[]>([]);
  const [ready, setReady] = useState(false);
  const material = useMemo(
    () =>
      new MeshPhongMaterial({
        color: palette.ocean,
        shininess: 4,
      }),
    [palette.ocean],
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch("/land-dots.json", { signal: controller.signal })
      .then((response) => response.json())
      .then(setDots)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    const current = globe.current;
    if (!current) return;
    const renderer = current.renderer();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.addEventListener("webglcontextlost", onFailure);
    setReady(true);
    return () =>
      renderer.domElement.removeEventListener("webglcontextlost", onFailure);
  }, [onFailure]);
  useEffect(() => {
    if (!ready || !globe.current) return;
    const controls = globe.current.controls();
    controls.autoRotate = rotating;
    // Orbit camera eastward so visible places move right-to-left on screen.
    controls.autoRotateSpeed = -0.38;
    controls.enablePan = false;
    controls.minDistance = 150;
    controls.maxDistance = Math.max(700, 440 * cameraScale);
  }, [ready, rotating, cameraScale]);
  useEffect(() => {
    if (ready) focusPlace(reset > 0);
  }, [ready, reset, featured?.latitude, featured?.longitude]);
  useEffect(() => {
    if (ready && focusRequest) focusPlace(true, focusRequest.placeId);
  }, [ready, focusRequest]);
  useEffect(() => {
    if (!ready || !globe.current) return;
    if (active) globe.current.resumeAnimation();
    else globe.current.pauseAnimation();
  }, [ready, active]);

  const markers = useMemo(() => {
    const elements = new Map<string, HTMLButtonElement>();
    let frame = 0;
    let lastScale = 0;
    let selection: string | undefined;
    function layout() {
      const current = globe.current;
      if (!current) return;
      const camera = current.camera();
      camera.updateMatrixWorld();
      const radius = current.getGlobeRadius();
      const limb = radius * radius;
      const facesCamera = (place: PlaceDto) => {
        const { x, y, z } = current.getCoords(
          place.latitude,
          place.longitude,
          surfaceAltitude,
        );
        // A surface point is visible when the camera lies above its tangent plane.
        return (
          x * camera.position.x +
            y * camera.position.y +
            z * camera.position.z >
          limb
        );
      };
      const distance = (1 + current.pointOfView().altitude) / cameraScale;
      const scale = postcardScale(distance);
      if (scale !== lastScale) {
        stage.current?.style.setProperty("--postcard-scale", String(scale));
        lastScale = scale;
      }
      const visible = places.filter((place) => {
        const button = elements.get(place.id);
        if (!button) return false;
        const isVisible = facesCamera(place);
        const facing = String(isVisible);
        if (button.dataset.facing !== facing) {
          button.dataset.facing = facing;
          button.style.opacity = isVisible ? "1" : "0";
          button.style.pointerEvents = isVisible ? "auto" : "none";
          button.tabIndex = isVisible ? 0 : -1;
        }
        return isVisible;
      });
      const candidates = visible
        .map((place) => ({
          id: place.id,
          coverUrl: place.coverUrl,
          selected: place.id === selection,
          ...current.getScreenCoords(
            place.latitude,
            place.longitude,
            surfaceAltitude,
          ),
        }))
        .filter(({ x, y }) => x >= 0 && x <= width && y >= 0 && y <= height);
      const shown = choosePostcards(
        candidates.filter((place) => place.coverUrl),
        width < 600 ? 5 : 9,
        scale,
      );
      for (const place of places) {
        const button = elements.get(place.id);
        if (!button) continue;
        const postcard = shown.has(place.id);
        button.classList.toggle("photo-marker", postcard);
        button.classList.toggle("dot-marker", !postcard);
        button.classList.toggle("marker-selected", place.id === selection);
        const image = button.querySelector("img");
        if (postcard && image && !image.getAttribute("src") && place.coverUrl)
          image.src = place.coverUrl;
      }
    }
    function scheduleLayout() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        layout();
      });
    }
    function element(object: object) {
      const place = object as PlaceDto;
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.style.opacity = "0";
      button.style.pointerEvents = "none";
      button.className = "globe-marker dot-marker";
      button.setAttribute("aria-label", `Open ${place.name} gallery`);
      if (place.coverUrl) {
        // Keep the geographic hit target steady while its postcard enlarges.
        const card = document.createElement("span");
        card.className = "marker-card";
        card.dataset.layers = String(Math.min(3, place.photoCount));
        if (place.photoCount > 1)
          button.setAttribute("aria-description", `${place.photoCount} photos`);
        const paper = document.createElement("span");
        paper.className = "marker-paper";
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        img.draggable = false;
        const label = document.createElement("span");
        label.className = "marker-label";
        label.textContent = place.name;
        paper.append(img, label);
        card.append(paper);
        button.append(card);
      }
      const dot = document.createElement("span");
      dot.className = "marker-core";
      button.append(dot);
      button.onclick = (event) => {
        event.stopPropagation();
        onSelect(place.id);
      };
      elements.set(place.id, button);
      scheduleLayout();
      return button;
    }
    return {
      element,
      scheduleLayout,
      select(id: string | undefined) {
        selection = id;
        scheduleLayout();
      },
      dispose() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      },
    };
  }, [cameraScale, height, onSelect, places, width]);

  useEffect(() => {
    markers.select(selectedId);
  }, [markers, selectedId]);
  useEffect(() => {
    markers.scheduleLayout();
    return () => markers.dispose();
  }, [markers, ready]);

  return (
    <div
      ref={stage}
      data-globe-theme={dark ? "dark" : "light"}
      data-globe-style="dotted"
      onContextMenu={(event) => event.preventDefault()}
    >
      <Globe
        ref={globe}
        enablePointerInteraction={false}
        width={width}
        height={height}
        backgroundColor="rgba(0,0,0,0)"
        globeMaterial={material}
        showAtmosphere
        atmosphereColor={palette.atmosphere}
        atmosphereAltitude={0.075}
        pointsData={dots}
        pointLat="lat"
        pointLng="lng"
        pointColor={() => palette.dots}
        pointRadius={0.19}
        pointAltitude={0.003}
        pointResolution={4}
        pointsMerge
        htmlElementsData={places}
        htmlLat="latitude"
        htmlLng="longitude"
        htmlAltitude={surfaceAltitude}
        htmlTransitionDuration={0}
        htmlElement={markers.element}
        htmlElementVisibilityModifier={keepSurfaceElementsMounted}
        onZoom={() => markers.scheduleLayout()}
      />
    </div>
  );
}
