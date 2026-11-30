"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { demoGlobe } from "@/lib/demo";
import { countryName } from "@/lib/countries";
import {
  GLOBE_STYLE_OPTIONS,
  GLOBE_STYLES,
  type GlobeStyle,
} from "@/lib/globe-style";
import { PlaceGallery } from "./place-gallery";
import { GlobeStage } from "./globe-stage";

const unchanged = () => {};

export function HeroGlobe() {
  const [selected, setSelected] = useState("paris");
  const [preview, setPreview] = useState(false);
  const [globeStyle, setGlobeStyle] = useState<GlobeStyle>(demoGlobe.style);
  const [unavailable, setUnavailable] = useState(false);
  const markUnavailable = useCallback(() => setUnavailable(true), []);
  const select = useCallback((id: string) => {
    setSelected(id);
    setPreview(true);
  }, []);
  const place = demoGlobe.places.find((item) => item.id === selected)!;

  return (
    <figure className="hero-globe-composition">
      <div className="hero-map">
        <header className="hero-map-heading">
          <h2 className="hero-example-title">{demoGlobe.displayName}</h2>
          <span>Interactive example</span>
        </header>
        <GlobeStage
          hero
          places={demoGlobe.places}
          globeStyle={globeStyle}
          selectedId={selected}
          pauseRotation={preview}
          onSelect={select}
          onUnavailable={markUnavailable}
        />
      </div>
      <figcaption className="hero-preview-controls">
        <Link href={`/demo?place=${selected}`} className="hero-place-note">
          <MapPin size={17} aria-hidden="true" />
          <span>
            <strong>
              {place.name}, {countryName(place.country)}
            </strong>
            <small>Explore the album · No sign-up needed</small>
          </span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
        {unavailable ? (
          <div
            className="hero-fallback-places"
            role="group"
            aria-label="Example places"
          >
            {demoGlobe.places.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => select(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : (
          <div
            className="hero-style-options"
            role="group"
            aria-label="Preview globe style"
          >
            {GLOBE_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                className="hero-style-button"
                aria-pressed={globeStyle === style}
                onClick={() => setGlobeStyle(style)}
              >
                <span
                  className="globe-style-swatch"
                  data-style={style}
                  aria-hidden="true"
                />
                {GLOBE_STYLE_OPTIONS[style].name}
              </button>
            ))}
          </div>
        )}
      </figcaption>
      {preview && (
        <PlaceGallery
          key={selected}
          place={place}
          owner={false}
          demo
          remaining={0}
          onClose={() => setPreview(false)}
          onChanged={unchanged}
        />
      )}
    </figure>
  );
}
