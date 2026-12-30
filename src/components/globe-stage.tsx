"use client";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Globe2, LocateFixed, Pause, Play, List, ZoomIn } from "lucide-react";
import { placeView, type DetailView } from "@/lib/detail-camera";
import type { GlobeStyle } from "@/lib/globe-style";
import type { PlaceDto } from "@/lib/types";
import { Button } from "./ui/button";

export type AtlasCountry = {
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown[] };
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  rank: number;
};

export type GlobeWebGLConfig = {
  canvas: HTMLCanvasElement;
  context: WebGL2RenderingContext;
  antialias: true;
  alpha: true;
};

let countriesCache: AtlasCountry[] | null = null;
let countriesRequest: Promise<AtlasCountry[]> | null = null;

function loadAtlasCountries(): Promise<AtlasCountry[]> {
  if (countriesCache) return Promise.resolve(countriesCache);
  if (!countriesRequest) {
    countriesRequest = fetch("/atlas-countries.geojson")
      .then((response) => {
        if (!response.ok) throw new Error("Atlas geometry unavailable");
        return response.json() as Promise<AtlasCountry[]>;
      })
      .then((data) => {
        countriesCache = data;
        return data;
      })
      .catch((error) => {
        countriesRequest = null;
        throw error;
      });
  }
  return countriesRequest;
}

const DetailMap = dynamic(() => import("./detail-map"), {
  ssr: false,
  loading: () => (
    <div className="globe-loading detail-loading" role="status">
      Loading detailed map…
    </div>
  ),
});
const Renderer = dynamic(() => import("./globe-renderer"), {
  ssr: false,
  loading: () => (
    <div className="globe-loading">
      <div className="globe-loading-sphere" />
      <span>Bringing your world together</span>
    </div>
  ),
});
export function GlobeStage({
  places,
  globeStyle = "dotted",
  selectedId,
  focusRequest,
  pauseRotation = false,
  onSelect,
  hero = false,
  onUnavailable,
  embedded = false,
  renderPaused = false,
}: {
  places: PlaceDto[];
  globeStyle?: GlobeStyle;
  selectedId?: string;
  focusRequest?: { placeId: string };
  pauseRotation?: boolean;
  onSelect: (id: string) => void;
  hero?: boolean;
  onUnavailable?: () => void;
  embedded?: boolean;
  renderPaused?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const claimRendererRef = useRef<(() => void) | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [supported, setSupported] = useState<boolean | null>(null);
  const [rendererConfig, setRendererConfig] = useState<
    GlobeWebGLConfig | undefined
  >(undefined);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const rotating = rotationOverride ?? !reducedMotion;
  const zoomButton = useRef<HTMLButtonElement>(null);
  const [restoreFocus, setRestoreFocus] = useState(false);
  const [detail, setDetail] = useState<DetailView>();
  const [returnView, setReturnView] = useState<DetailView>();
  const [lastPlace, setLastPlace] = useState<string>();
  const latestView = useRef<DetailView | undefined>(undefined);
  const rememberView = useCallback((v: DetailView) => {
    latestView.current = v;
  }, []);
  const detailed = globeStyle !== "dotted" && detail;
  useEffect(() => {
    if (!detailed && restoreFocus) {
      zoomButton.current?.focus({ preventScroll: true });
      setRestoreFocus(false);
    }
  }, [detailed, restoreFocus]);
  const target =
    places.find((p) => p.id === (selectedId ?? lastPlace)) ??
    places.find((p) => p.coverUrl) ??
    places[0];
  const select = useCallback(
    (id: string) => {
      setLastPlace(id);
      onSelect(id);
    },
    [onSelect],
  );
  const openDetail = useCallback((view: DetailView) => {
    setRotationOverride(false);
    latestView.current = view;
    setDetail(view);
  }, []);
  const closeDetail = useCallback((view: DetailView) => {
    setReturnView(view);
    setDetail(undefined);
  }, []);
  const focus = useEffectEvent((placeId: string) => {
    const place = places.find((p) => p.id === placeId);
    if (supported !== false && place && globeStyle !== "dotted")
      openDetail(placeView(place));
  });
  useEffect(() => {
    if (focusRequest) focus(focusRequest.placeId);
  }, [focusRequest]);
  useEffect(() => {
    if (globeStyle === "dotted" && detail)
      closeDetail(latestView.current ?? detail);
  }, [globeStyle, detail, closeDetail]);
  const [reset, setReset] = useState(0);
  function resetView() {
    setReturnView(undefined);
    setDetail(undefined);
    setRotationOverride(false);
    setReset((value) => value + 1);
  }
  const [inView, setInView] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(true);
  const notifyUnavailable = useEffectEvent(() => onUnavailable?.());
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting),
    );
    if (container.current) observer.observe(container.current);
    const visibility = () =>
      setDocumentVisible(document.visibilityState !== "hidden");
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const handleFailure = useCallback(() => {
    setSupported(false);
    setRendererConfig(undefined);
    onUnavailable?.();
  }, [onUnavailable]);
  const handleRendererMount = useCallback(() => {
    claimRendererRef.current?.();
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      setReducedMotion(media.matches);
      setRotationOverride(undefined);
    };
    change();
    media.addEventListener("change", change);

    // Probe WebGL2 once and hand the live canvas/context to Three.js.
    const canvas = document.createElement("canvas");
    let context: WebGL2RenderingContext | null = null;
    try {
      context = canvas.getContext("webgl2", { antialias: true, alpha: true });
    } catch {
      context = null;
    }
    if (!context) {
      setSupported(false);
      notifyUnavailable();
      return () => media.removeEventListener("change", change);
    }

    let claimed = false;
    claimRendererRef.current = () => {
      claimed = true;
    };
    setRendererConfig({
      canvas,
      context,
      antialias: true,
      alpha: true,
    });
    setSupported(true);
    void import("./globe-renderer");
    return () => {
      media.removeEventListener("change", change);
      claimRendererRef.current = null;
      if (!claimed) {
        context.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  }, []);
  useEffect(() => {
    if (supported && globeStyle !== "dotted") {
      loadAtlasCountries().catch(() => {});
    }
  }, [supported, globeStyle]);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const updateSize = (width: number, height: number) => {
      const nextWidth = Math.round(width);
      const nextHeight = Math.round(height);
      if (nextWidth <= 0 || nextHeight <= 0) return;
      setSize((current) =>
        current.width === nextWidth && current.height === nextHeight
          ? current
          : { width: nextWidth, height: nextHeight },
      );
    };
    const rect = element.getBoundingClientRect();
    updateSize(rect.width, rect.height);
    const observer = new ResizeObserver(([entry]) =>
      updateSize(entry.contentRect.width, entry.contentRect.height),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={container}
      className={`globe-stage ${hero ? "hero-stage" : ""}`}
      aria-label="Interactive travel globe"
    >
      <div className="globe-glow" />
      {supported && size.width > 0 ? (
        <>
          <div
            className="overview-layer"
            inert={!!detailed}
            aria-hidden={!!detailed}
          >
            <Renderer
              {...size}
              reset={reset}
              places={places}
              globeStyle={globeStyle}
              embedded={embedded}
              selectedId={selectedId}
              focusRequest={globeStyle === "dotted" ? focusRequest : undefined}
              onSelect={select}
              onDetail={openDetail}
              returnView={returnView}
              rotating={rotating && !pauseRotation}
              active={inView && documentVisible && !renderPaused && !detailed}
              rendererConfig={rendererConfig}
              onRendererMount={handleRendererMount}
              initialCountries={countriesCache ?? undefined}
              loadCountries={loadAtlasCountries}
              onFailure={handleFailure}
            />
          </div>
        </>
      ) : supported === false ? (
        <div className="globe-unavailable">
          <Globe2 size={64} strokeWidth={0.6} />
          <h3>Your places are still here.</h3>
          <p>Use the place list to explore every gallery.</p>
          <List size={20} />
        </div>
      ) : (
        <div className="globe-loading">
          <div className="globe-loading-sphere" />
        </div>
      )}
      {detailed && (
        <DetailMap
          focusOnOpen={restoreFocus}
          view={detailed}
          selectedId={selectedId ?? lastPlace}
          onMove={rememberView}
          classic={globeStyle === "orbit"}
          places={places}
          onSelect={select}
          onBack={closeDetail}
          onReset={resetView}
        />
      )}
      {!detailed && !embedded && (!hero || supported) && (
        <div className="globe-controls">
          <Button
            variant="ghost"
            size="icon"
            className="stage-button"
            aria-label={rotating ? "Pause rotation" : "Start rotation"}
            onClick={() => setRotationOverride(!rotating)}
          >
            {rotating ? <Pause /> : <Play />}
          </Button>
          <span />
          {supported && globeStyle !== "dotted" && target && (
            <Button
              variant="ghost"
              size="icon"
              className="stage-button"
              ref={zoomButton}
              aria-label="Zoom to place"
              title={`Zoom to ${target.name}`}
              onClick={(event) => {
                setRestoreFocus(event.detail === 0);
                openDetail(placeView(target));
              }}
            >
              <ZoomIn />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="stage-button"
            aria-label="Reset globe view"
            onClick={resetView}
          >
            <LocateFixed />
          </Button>
        </div>
      )}
      {!detailed && !hero && !embedded && (
        <>
          <div className="stage-topline">
            <span>
              <span className="live-dot" />
              THE WORLD, THROUGH YOUR EYES
            </span>
            <span>3D VIEW</span>
          </div>
          <div className="stage-caption">
            Drag to explore <span>·</span> Scroll to zoom <span>·</span> Select
            a place
          </div>
          <span className="stage-coordinate">48° 51′ N &nbsp; 2° 21′ E</span>
        </>
      )}
    </div>
  );
}
