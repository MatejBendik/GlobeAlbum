"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Map as VectorMap, Marker, LngLat } from "maplibre-gl";
import { Globe2, Minus, Plus, LocateFixed } from "lucide-react";
import { useTheme } from "next-themes";
import { detailStyle } from "@/lib/detail-style";
import type { PlaceDto } from "@/lib/types";
import { wrappedLongitude, type DetailView } from "@/lib/detail-camera";
import "maplibre-gl/dist/maplibre-gl.css";
import "./detail-map.css";

type Props = {
  focusOnOpen?: boolean;
  selectedId?: string;
  onMove?: (view: DetailView) => void;
  view: DetailView;
  classic: boolean;
  places: PlaceDto[];
  onSelect: (id: string) => void;
  onReset: () => void;
  onBack: (view: DetailView) => void;
};
function duration() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300;
}
export default function DetailMap({
  view,
  selectedId,
  focusOnOpen,
  onMove,
  classic,
  places,
  onSelect,
  onBack,
  onReset,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<VectorMap | null>(null);
  const { resolvedTheme, forcedTheme } = useTheme();
  const dark = (forcedTheme ?? resolvedTheme) === "dark";
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const initial = useEffectEvent(() => ({ view, classic, dark, focusOnOpen }));
  const moved = useEffectEvent((map: VectorMap) => {
    const { lat, lng } = map.getCenter().wrap();
    onMove?.({ lat, lng, zoom: map.getZoom() });
  });
  const leave = useEffectEvent((map: VectorMap) => {
    const { lat, lng } = map.getCenter().wrap();
    onBack({ lat, lng, zoom: map.getZoom() });
  });
  const select = useEffectEvent((id: string) => onSelect(id));
  const currentStyle = useRef("");
  const currentView = useRef(view);
  useEffect(() => {
    const container = host.current!;
    const start = initial();
    currentView.current = start.view;
    currentStyle.current = String(start.classic) + start.dark;
    container.replaceChildren();
    let map: VectorMap;
    try {
      map = new VectorMap({
        container,
        style: detailStyle(start.classic, start.dark),
        center: [start.view.lng, start.view.lat],
        zoom: start.view.zoom,
        minZoom: 2,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
        attributionControl: { compact: true },
        maxTileCacheSize: 72,
        pixelRatio: Math.min(devicePixelRatio, 1.5),
        cancelPendingTileRequestsWhileZooming: true,
        transformRequest: (url) => ({
          url,
          credentials: "same-origin",
          referrerPolicy: "no-referrer",
        }),
      });
    } catch {
      setError(true);
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.getCanvas().setAttribute("aria-label", "Detailed travel map");
    if (start.focusOnOpen) map.getCanvas().focus({ preventScroll: true });
    const update = () => {
      if (root.current) root.current.dataset.zoom = map.getZoom().toFixed(2);
    };
    update();
    map.on("zoom", update);
    map.on("zoomend", () => {
      if (map.getZoom() <= 2.01) leave(map);
    });
    const failed = () => setError(true);
    map.on("webglcontextlost", failed);
    map.on("webglcontextrestored", () => setError(false));
    let tileLoaded = false;
    let tileFailure: ReturnType<typeof setTimeout> | undefined;
    map.on("movestart", () => {
      tileLoaded = false;
      clearTimeout(tileFailure);
      tileFailure = undefined;
    });
    map.on("sourcedata", (event) => {
      if (!("tile" in event) || !event.tile) return;
      tileLoaded = true;
      clearTimeout(tileFailure);
      if (tileFailure !== undefined) setError(false);
      tileFailure = undefined;
    });
    map.on("error", (event) => {
      // A single missing glyph or vector tile does not invalidate the map.
      if (/glyph range|\/fonts\//i.test(event.error?.message ?? "")) return;
      if ("tile" in event) {
        if (!tileLoaded && tileFailure === undefined)
          tileFailure = setTimeout(failed, 600);
        return;
      }
      failed();
    });
    map.on("moveend", () => moved(map));
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);
    return () => {
      clearTimeout(tileFailure);
      observer.disconnect();
      mapRef.current = null;
      map.remove();
    };
  }, [retry]);
  useEffect(() => {
    const map = mapRef.current;
    const key = String(classic) + dark;
    if (!map || key === currentStyle.current) return;
    currentStyle.current = key;
    map.setStyle(detailStyle(classic, dark));
  }, [classic, dark]);
  useEffect(() => {
    if (currentView.current === view) return;
    currentView.current = view;
    mapRef.current?.easeTo({
      center: [view.lng, view.lat],
      zoom: view.zoom,
      duration: duration(),
    });
  }, [view]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pins = new Map<string, Marker>();
    const priority = (p: PlaceDto) =>
      p.id === selectedId ? 2 : Number(!!p.coverUrl);
    const ordered = [...places].sort((a, b) => priority(b) - priority(a));
    const sync = () => {
      const { clientWidth, clientHeight } = map.getContainer();
      const center = map.getCenter().lng;
      const visible = new Set<string>();
      const occupied: { x: number; y: number }[] = [];
      for (const place of ordered) {
        const lng = wrappedLongitude(place.longitude, center);
        const coordinate = new LngLat(lng, place.latitude);
        if (map.transform.isLocationOccluded(coordinate)) continue;
        const { x, y } = map.project(coordinate);
        if (x < 0 || y < 0 || x > clientWidth || y > clientHeight) continue;
        if (
          occupied.some(
            (pin) => Math.abs(pin.x - x) < 48 && Math.abs(pin.y - y) < 52,
          )
        )
          continue;
        occupied.push({ x, y });
        visible.add(place.id);
        if (!pins.has(place.id)) {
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
            button.append(img);
          }
          // A second gallery tap must not become a map double-tap gesture.
          button.ontouchstart = button.ontouchend = (event) =>
            event.stopPropagation();
          button.onclick = () => select(place.id);
          const marker = new Marker({
            element: button,
            anchor: "bottom",
            subpixelPositioning: true,
          })
            .setLngLat([lng, place.latitude])
            .addTo(map);
          pins.set(place.id, marker);
        }
        if (visible.size >= 80) break;
      }
      for (const [id, pin] of pins)
        if (!visible.has(id)) {
          pin.remove();
          pins.delete(id);
        }
    };
    sync();
    map.on("style.load", sync);
    map.on("moveend", sync);
    return () => {
      map.off("style.load", sync);
      map.off("moveend", sync);
      for (const pin of pins.values()) pin.remove();
    };
  }, [places, retry, selectedId]);
  function back() {
    const map = mapRef.current;
    if (!map) return onBack(view);
    const { lat, lng } = map.getCenter().wrap();
    onBack({ lat, lng, zoom: map.getZoom() });
  }
  return (
    <div
      ref={root}
      className="detail-map"
      data-style={classic ? "orbit" : "atlas"}
      data-theme={dark ? "dark" : "light"}
    >
      <div className="detail-surface" ref={host} />
      <div className="detail-actions">
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => mapRef.current?.zoomIn({ duration: duration() })}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => mapRef.current?.zoomOut({ duration: duration() })}
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="Reset globe view"
          title="Reset globe view"
          onClick={onReset}
        >
          <LocateFixed />
        </button>
        <button
          type="button"
          aria-label="Back to globe"
          title="Back to globe"
          onClick={back}
        >
          <Globe2 />
        </button>
      </div>
      {error && (
        <div className="detail-error" role="status">
          Map detail unavailable.{" "}
          <button
            type="button"
            onClick={() => {
              setError(false);
              setRetry((v) => v + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
