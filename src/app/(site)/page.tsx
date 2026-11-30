import Link from "next/link";
import localFont from "next/font/local";
import type { Metadata } from "next";
import { ArrowDown, ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { navigationViewer } from "@/lib/navigation-viewer";
import { PageHeader } from "@/components/page-header";
import { HeroGlobe } from "@/components/hero-globe";
import { demoGallery, demoGlobe } from "@/lib/demo";
import { DEMO_EMBED_USERNAME, EMBED_SANDBOX, embedPath } from "@/lib/embed";
import "./landing.css";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
};

const displayFont = localFont({
  src: "../fonts/bricolage-grotesque-latin.woff2",
  weight: "400 800",
  variable: "--landing-display",
  display: "swap",
});

const createGlobeLabel = "Create your globe";
const coastPhoto = demoGallery("cinque-terre").photos[0];

export default async function HomePage() {
  const viewer = await navigationViewer();
  const globeHref = viewer ? "/studio" : "/sign-in";
  const globeLabel = viewer ? "Open your globe" : createGlobeLabel;

  return (
    <main className={`home-page ${displayFont.variable}`}>
      <PageHeader viewer={viewer}>
        {!viewer && (
          <Button asChild variant="ghost" className="home-nav-link">
            <Link href="/demo">Explore an example</Link>
          </Button>
        )}
        <Button asChild variant="ghost" className="home-nav-link">
          <Link href="#embed-example">Embedding</Link>
        </Button>
        {!viewer && (
          <Button asChild variant="secondary" className="home-nav-create">
            <Link href={globeHref}>
              {globeLabel} <ArrowRight />
            </Link>
          </Button>
        )}
      </PageHeader>

      <section className="home-hero" aria-labelledby="landing-heading">
        <div className="hero-content landing-width">
          <div className="hero-copy">
            <h1 id="landing-heading">
              A map of the
              <br />
              places you
              <br />
              remember.
            </h1>
            <p>
              Pin the places you’ve been, add the photos you took there, and
              bring your travels together on a globe you can explore and share.{" "}
              <strong className="block">GlobeAlbum is free to use.</strong>
            </p>
          </div>
          <HeroGlobe />
          <div className="hero-actions">
            <Button asChild size="lg" className="landing-primary">
              <Link href={globeHref}>
                {globeLabel} <ArrowUpRight />
              </Link>
            </Button>
            {!viewer && (
              <small>Sign in to start. Private until you publish.</small>
            )}
          </div>
        </div>
      </section>

      <section
        className="home-story landing-width"
        aria-labelledby="home-story-heading"
      >
        <figure className="story-photo">
          <img
            src={coastPhoto.displayUrl}
            srcSet={`${coastPhoto.thumbnailUrl} 320w, ${coastPhoto.displayUrl} 1600w`}
            sizes="(max-width: 760px) calc(100vw - 32px), (max-width: 1280px) 48vw, 560px"
            alt="Colorful houses on a rocky coast in Cinque Terre"
            width={900}
            height={680}
            loading="lazy"
            decoding="async"
          />
          <figcaption>
            <Link href="/demo?place=cinque-terre">
              <MapPin size={16} aria-hidden="true" />
              <span>
                <strong>Cinque Terre, Italy</strong> From the example album
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </figcaption>
        </figure>

        <div className="story-copy">
          <h2 id="home-story-heading">Every photo has a place.</h2>
          <dl className="story-steps">
            <div>
              <dt>Start with somewhere you’ve been.</dt>
              <dd>
                Find a city or mark a spot on the map. Add a new visit when you
                go back.
              </dd>
            </div>
            <div>
              <dt>Give the place its own album.</dt>
              <dd>
                Add photos and captions. The postcard on your globe opens the
                gallery for that place.
              </dd>
            </div>
            <div>
              <dt>Share it when you’re ready.</dt>
              <dd>
                Publish your globe to share a link. You can make it private
                again at any time.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section
        className="home-embed"
        id="embed-example"
        aria-labelledby="home-embed-heading"
      >
        <div className="landing-width home-embed-content">
          <div className="home-embed-copy">
            <h2 id="home-embed-heading">Put your globe on your own site.</h2>
            <p>
              Paste the embed code for your published globe into a blog, travel
              journal, or portfolio. Readers can spin it and open galleries
              without leaving the page.
            </p>
            <a className="home-embed-link" href="#embedded-globe">
              Try the live embed <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
          <figure className="landing-embed-example">
            <figcaption>
              <span>Travel journal</span>
              <strong>{demoGlobe.displayName}</strong>
            </figcaption>
            <iframe
              id="embedded-globe"
              src={embedPath(DEMO_EMBED_USERNAME, "light")}
              title={`${demoGlobe.displayName} — embedded travel globe`}
              loading="lazy"
              sandbox={EMBED_SANDBOX}
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </figure>
        </div>
      </section>
    </main>
  );
}
