"use client";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Map as VectorMap, Marker, LngLat } from "maplibre-gl";
import { LocateFixed, Minus, Pause, Play, Plus } from "lucide-react";
import { useTheme } from "next-themes";
import { detailStyle } from "@/lib/detail-style";
import type { PlaceDto } from "@/lib/types";
import {
  OVERVIEW_MAX_ZOOM,
  OVERVIEW_MIN_ZOOM,
  overviewView,
  placeView,
  wrappedLongitude,
} from "@/lib/detail-camera";
import "maplibre-gl/dist/maplibre-gl.css";
import "./detail-map.css";

type Props = {
  classic: boolean;
  places: PlaceDto[];
  selectedId?: string;
  focusRequest?: { placeId: string };
  rotating?: boolean;
  onToggleRotation?: () => void;
  active?: boolean;
  embedded?: boolean;
  onSelect: (id: string) => void;
  onUnavailable?: () => void;
};

type PinEntry = {
  marker: Marker;
  button: HTMLButtonElement;
  coverUrl: string | null;
  name: string;
  lng: number;
  lat: number;
  attached: boolean;
};

function motionDuration(ms = 300) {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
}

export default function DetailMap({
  classic,
  places,
  selectedId,
  focusRequest,
  rotating = false,
  onToggleRotation,
  active = true,
  embedded = false,
  onSelect,
  onUnavailable,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<VectorMap | null>(null);
  const pinsRef = useRef<Map<string, PinEntry>>(new Map());
  const scheduleSyncRef = useRef<() => void>(() => {});
  const interactingRef = useRef(false);
  const { resolvedTheme, forcedTheme } = useTheme();
  const dark = (forcedTheme ?? resolvedTheme) === "dark";
  const [ready, setReady] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  const orderedPlaces = useMemo(() => {
    const priority = (place: PlaceDto) =>
      place.id === selectedId ? 2 : Number(Boolean(place.coverUrl));
    return [...places].sort((a, b) => priority(b) - priority(a));
  }, [places, selectedId]);

  const orderedPlacesRef = useRef(orderedPlaces);
  orderedPlacesRef.current = orderedPlaces;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const initial = useEffectEvent(() => ({
    classic,
    dark,
    places,
    selectedId,
    embedded,
  }));
  const select = useEffectEvent((id: string) => onSelect(id));
  const notifyUnavailable = useEffectEvent(() => onUnavailable?.());
  const currentStyle = useRef("");

  useEffect(() => {
    const container = host.current!;
    const start = initial();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const startView = overviewView(
      start.places,
      start.selectedId,
      width,
      height,
      start.embedded,
    );

    currentStyle.current = `${start.classic}:${start.dark}`;
    container.replaceChildren();
    setReady(false);

    let map: VectorMap;
    try {
      map = new VectorMap({
        container,
        style: detailStyle(start.classic, start.dark),
        center: [startView.lng, startView.lat],
        zoom: startView.zoom,
        minZoom: OVERVIEW_MIN_ZOOM,
        maxZoom: OVERVIEW_MAX_ZOOM,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
        fadeDuration: 150,
        attributionControl: { compact: true },
        maxTileCacheSize: 96,
        pixelRatio: Math.min(devicePixelRatio, 1.5),
        cancelPendingTileRequestsWhileZooming: true,
        canvasContextAttributes: { antialias: true, alpha: true },
        transformRequest: (url) => ({
          url,
          credentials: "same-origin",
          referrerPolicy: "no-referrer",
        }),
      });
    } catch {
      setError(true);
      setReady(true);
      notifyUnavailable();
      return;
    }

    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.getCanvas().setAttribute("aria-label", "Interactive travel globe");

    let isReady = false;
    const markReady = () => {
      if (isReady) return;
      isReady = true;
      setReady(true);
    };
    const readyTimeout = setTimeout(markReady, 3500);

    const updateZoomAttr = () => {
      const element = root.current;
      if (!element) return;
      const zoom = map.getZoom();
      const isZoomed = zoom > 3.5;
      element.dataset.zoom = zoom.toFixed(2);
      element.dataset.zoomed = isZoomed ? "true" : "false";
      setZoomedIn((current) => (current === isZoomed ? current : isZoomed));
    };
    updateZoomAttr();
    map.on("zoom", updateZoomAttr);

    const failed = () => {
      markReady();
      setError(true);
    };
    map.on("webglcontextlost", failed);
    map.on("webglcontextrestored", () => setError(false));

    let tileLoaded = false;
    let tileErrorShown = false;
    let tileFailure: ReturnType<typeof setTimeout> | undefined;
    map.on("movestart", () => {
      tileLoaded = false;
      clearTimeout(tileFailure);
      tileFailure = undefined;
    });
    map.on("sourcedata", (event) => {
      if (event.isSourceLoaded) markReady();
      if (!("tile" in event) || !event.tile) return;
      const tileState = (event.tile as { state?: string }).state;
      if (tileState === "errored") return;
      tileLoaded = true;
      clearTimeout(tileFailure);
      tileFailure = undefined;
      if (tileErrorShown) {
        tileErrorShown = false;
        setError(false);
      }
    });
    map.once("load", markReady);
    map.once("idle", markReady);
    map.on("error", (event) => {
      // A single missing glyph or vector tile does not invalidate the map.
      if (/glyph range|\/fonts\//i.test(event.error?.message ?? "")) return;
      if ("tile" in event) {
        if (!tileLoaded && tileFailure === undefined) {
          tileFailure = setTimeout(() => {
            tileFailure = undefined;
            tileErrorShown = true;
            failed();
          }, 600);
        }
        return;
      }
      failed();
    });

    // Track direct user interaction so auto-rotation yields immediately.
    let interactionReset: ReturnType<typeof setTimeout> | undefined;
    const beginInteraction = () => {
      clearTimeout(interactionReset);
      interactingRef.current = true;
    };
    const endInteraction = () => {
      clearTimeout(interactionReset);
      interactionReset = setTimeout(() => {
        interactingRef.current = false;
      }, 600);
    };
    const handleWheel = () => {
      beginInteraction();
      endInteraction();
    };
    map.on("dragstart", beginInteraction);
    map.on("zoomstart", beginInteraction);
    map.on("dragend", endInteraction);
    map.on("zoomend", endInteraction);
    container.addEventListener("pointerdown", beginInteraction, {
      passive: true,
    });
    container.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener("pointerup", endInteraction, { passive: true });
    window.addEventListener("pointercancel", endInteraction, { passive: true });

    // Persistent, rAF-throttled marker synchronization.
    const pins = pinsRef.current;
    let syncFrame = 0;

    const createPinButton = (place: PlaceDto) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "detail-pin";
      button.setAttribute("aria-label", `Open ${place.name} gallery`);
      button.title = place.name;
      if (place.coverUrl) {
        const img = document.createElement("img");
        img.src = place.coverUrl;
        img.alt = "";
        img.draggable = false;
        img.decoding = "async";
        img.onerror = () => {
          img.remove();
          button.classList.add("detail-pin-fallback");
        };
        button.append(img);
      } else {
        button.classList.add("detail-pin-fallback");
      }
      // A second gallery tap must not become a map double-tap gesture.
      button.ontouchstart = button.ontouchend = (event) =>
        event.stopPropagation();
      button.onclick = () => select(place.id);
      return button;
    };

    const syncPins = () => {
      syncFrame = 0;
      const { clientWidth, clientHeight } = map.getContainer();
      if (clientWidth <= 0 || clientHeight <= 0) return;

      const list = orderedPlacesRef.current;
      const currentSelected = selectedIdRef.current;
      const validIds = new Set(list.map((place) => place.id));

      for (const [id, entry] of pins) {
        if (!validIds.has(id)) {
          if (entry.attached) entry.marker.remove();
          pins.delete(id);
        }
      }

      const center = map.getCenter().lng;
      const visible = new Set<string>();
      const occupied: { x: number; y: number }[] = [];

      for (const place of list) {
        const lng = wrappedLongitude(place.longitude, center);
        const coordinate = new LngLat(lng, place.latitude);
        if (map.transform.isLocationOccluded(coordinate)) continue;
        const { x, y } = map.project(coordinate);
        if (x < 0 || y < 0 || x > clientWidth || y > clientHeight) continue;
        if (
          occupied.some(
            (pin) => Math.abs(pin.x - x) < 48 && Math.abs(pin.y - y) < 52,
          )
        ) {
          continue;
        }
        occupied.push({ x, y });
        visible.add(place.id);

        let entry = pins.get(place.id);
        const nextCover = place.coverUrl ?? null;
        if (
          entry &&
          (entry.coverUrl !== nextCover || entry.name !== place.name)
        ) {
          if (entry.attached) entry.marker.remove();
          pins.delete(place.id);
          entry = undefined;
        }

        if (!entry) {
          const button = createPinButton(place);
          const marker = new Marker({
            element: button,
            anchor: "bottom",
            subpixelPositioning: true,
          })
            .setLngLat([lng, place.latitude])
            .addTo(map);
          entry = {
            marker,
            button,
            coverUrl: nextCover,
            name: place.name,
            lng,
            lat: place.latitude,
            attached: true,
          };
          pins.set(place.id, entry);
        } else {
          if (entry.lng !== lng || entry.lat !== place.latitude) {
            entry.marker.setLngLat([lng, place.latitude]);
            entry.lng = lng;
            entry.lat = place.latitude;
          }
          if (!entry.attached) {
            entry.marker.addTo(map);
            entry.attached = true;
          }
        }
        entry.button.classList.toggle(
          "detail-pin-selected",
          place.id === currentSelected,
        );

        if (visible.size >= 80) break;
      }

      for (const [id, entry] of pins) {
        if (!visible.has(id) && entry.attached) {
          entry.marker.remove();
          entry.attached = false;
        }
      }
    };

    const scheduleSync = () => {
      if (syncFrame) return;
      syncFrame = requestAnimationFrame(syncPins);
    };
    scheduleSyncRef.current = scheduleSync;

    syncPins();
    map.on("style.load", scheduleSync);
    map.on("move", scheduleSync);
    map.on("moveend", scheduleSync);

    let resizeFrame = 0;
    const observer = new ResizeObserver(() => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        map.resize();
        scheduleSync();
      });
    });
    observer.observe(container);

    return () => {
      clearTimeout(readyTimeout);
      clearTimeout(tileFailure);
      clearTimeout(interactionReset);
      interactingRef.current = false;
      if (syncFrame) cancelAnimationFrame(syncFrame);
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      container.removeEventListener("pointerdown", beginInteraction);
      container.removeEventListener("wheel", handleWheel);
      window.removeEventListener("pointerup", endInteraction);
      window.removeEventListener("pointercancel", endInteraction);
      observer.disconnect();
      scheduleSyncRef.current = () => {};
      for (const entry of pins.values()) {
        if (entry.attached) entry.marker.remove();
      }
      pins.clear();
      mapRef.current = null;
      map.remove();
    };
  }, [retry]);

  useEffect(() => {
    const map = mapRef.current;
    const key = `${classic}:${dark}`;
    if (!map || key === currentStyle.current) return;
    currentStyle.current = key;
    map.setStyle(detailStyle(classic, dark));
  }, [classic, dark]);

  useEffect(() => {
    scheduleSyncRef.current();
  }, [orderedPlaces, selectedId]);

  const focusPlace = useEffectEvent((placeId: string) => {
    const map = mapRef.current;
    if (!map) return;
    const place = places.find((item) => item.id === placeId);
    if (!place) return;
    const target = placeView(place);
    map.easeTo({
      center: [target.lng, target.lat],
      zoom: target.zoom,
      duration: motionDuration(550),
    });
  });

  useEffect(() => {
    if (focusRequest) focusPlace(focusRequest.placeId);
  }, [focusRequest]);

  // Gentle globe auto-rotation at overview zoom when active and unpaused.
  useEffect(() => {
    if (!rotating || !active || error || zoomedIn) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = performance.now();

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      const map = mapRef.current;
      if (!map || interactingRef.current || map.isMoving()) return;
      if (map.getZoom() >= 3.5) return;
      const center = map.getCenter();
      // Advance longitude eastward so visible places move right-to-left on screen.
      const rawLng = center.lng + (dt / 1000) * 2.4;
      const nextLng = ((((rawLng + 180) % 360) + 360) % 360) - 180;
      map.setCenter([nextLng, center.lat]);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [rotating, active, error, zoomedIn, retry]);

  function resetView() {
    const map = mapRef.current;
    const container = host.current;
    if (!map || !container) return;
    const target = overviewView(
      places,
      selectedId,
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
      embedded,
    );
    map.easeTo({
      center: [target.lng, target.lat],
      zoom: target.zoom,
      duration: motionDuration(450),
    });
  }

  const styleName = classic ? "orbit" : "atlas";
  const themeName = dark ? "dark" : "light";

  return (
    <div
      ref={root}
      className="detail-map"
      data-globe-style={styleName}
      data-globe-theme={themeName}
      data-style={styleName}
      data-theme={themeName}
      data-ready={ready ? "true" : "false"}
    >
      <div className="detail-surface" ref={host} />
      {!ready && !error && (
        <div className="globe-loading detail-loading" role="status">
          <div className="globe-loading-sphere" />
          <span>Bringing your world together</span>
        </div>
      )}
      <div className="detail-actions">
        {!embedded && onToggleRotation && (
          <button
            type="button"
            aria-label={rotating ? "Pause rotation" : "Start rotation"}
            title={rotating ? "Pause rotation" : "Start rotation"}
            onClick={onToggleRotation}
          >
            {rotating ? <Pause /> : <Play />}
          </button>
        )}
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => mapRef.current?.zoomIn({ duration: motionDuration() })}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() =>
            mapRef.current?.zoomOut({ duration: motionDuration() })
          }
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="Reset globe view"
          title="Reset globe view"
          onClick={resetView}
        >
          <LocateFixed />
        </button>
      </div>
      {error && (
        <div className="detail-error" role="status">
          Map detail unavailable.{" "}
          <button
            type="button"
            onClick={() => {
              setError(false);
              setReady(false);
              setRetry((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
