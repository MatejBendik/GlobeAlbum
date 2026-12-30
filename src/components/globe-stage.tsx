"use client";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Globe2, LocateFixed, Pause, Play, List } from "lucide-react";
import type { GlobeStyle } from "@/lib/globe-style";
import type { PlaceDto } from "@/lib/types";
import { Button } from "./ui/button";

const DetailMap = dynamic(() => import("./detail-map"), {
  ssr: false,
  loading: () => (
    <div className="globe-loading detail-loading" role="status">
      <div className="globe-loading-sphere" />
      <span>Bringing your world together</span>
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
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [supported, setSupported] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [rotationOverride, setRotationOverride] = useState<boolean>();
  const rotating = rotationOverride ?? !reducedMotion;
  const usesVectorGlobe = globeStyle !== "dotted";

  const [reset, setReset] = useState(0);
  function resetView() {
    setRotationOverride(false);
    setReset((value) => value + 1);
  }

  const toggleRotation = useCallback(() => {
    setRotationOverride((current) => !(current ?? !reducedMotion));
  }, [reducedMotion]);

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
    onUnavailable?.();
  }, [onUnavailable]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => {
      setReducedMotion(media.matches);
      setRotationOverride(undefined);
    };
    change();
    media.addEventListener("change", change);

    // Probe WebGL2 once and release the probe context immediately; the active
    // renderer creates and owns its own WebGL2 context on mount.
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

    context.getExtension("WEBGL_lose_context")?.loseContext();
    setSupported(true);
    if (globeStyle === "dotted") void import("./globe-renderer");
    else void import("./detail-map");

    return () => {
      media.removeEventListener("change", change);
    };
    // Probe once on mount; style changes swap renderers declaratively below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (usesVectorGlobe) return;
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
  }, [usesVectorGlobe]);

  const active = inView && documentVisible && !renderPaused;

  return (
    <div
      ref={container}
      className={`globe-stage ${hero ? "hero-stage" : ""}`}
      aria-label="Interactive travel globe"
    >
      <div className="globe-glow" />
      {supported ? (
        usesVectorGlobe ? (
          <DetailMap
            classic={globeStyle === "orbit"}
            places={places}
            selectedId={selectedId}
            focusRequest={focusRequest}
            rotating={rotating && !pauseRotation}
            onToggleRotation={toggleRotation}
            active={active}
            embedded={embedded}
            onSelect={onSelect}
            onUnavailable={handleFailure}
          />
        ) : size.width > 0 ? (
          <Renderer
            {...size}
            reset={reset}
            places={places}
            embedded={embedded}
            selectedId={selectedId}
            focusRequest={focusRequest}
            onSelect={onSelect}
            rotating={rotating && !pauseRotation}
            active={active}
            onFailure={handleFailure}
          />
        ) : (
          <div className="globe-loading">
            <div className="globe-loading-sphere" />
          </div>
        )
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
      {!usesVectorGlobe && !embedded && (!hero || supported) && (
        <div className="globe-controls">
          <Button
            variant="ghost"
            size="icon"
            className="stage-button"
            aria-label={rotating ? "Pause rotation" : "Start rotation"}
            onClick={toggleRotation}
          >
            {rotating ? <Pause /> : <Play />}
          </Button>
          <span />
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
      {!hero && !embedded && (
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
