import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDown, ArrowRight, ArrowUpRight, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { navigationViewer } from "@/lib/navigation-viewer";
import { PageHeader } from "@/components/page-header";
import { HeroGlobe } from "@/components/hero-globe";
import { demoGallery, demoGlobe } from "@/lib/demo";
import { LandingEmbed } from "@/components/landing-embed";
import "./landing.css";

export const metadata: Metadata = {
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
};

const createGlobeLabel = "Create your globe";

export default async function HomePage() {
  const viewer = await navigationViewer();
  const globeHref = viewer ? "/studio" : "/sign-in";
  const globeLabel = viewer ? "Open your globe" : createGlobeLabel;

  return (
    <main className="home-page">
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
            <div className="atlas-kicker">
              <Compass size={18} aria-hidden="true" /> Your travel album
            </div>
            <h1 id="landing-heading">
              A map of the <br />
              places you <br />
              <em>remember.</em>
            </h1>
            <p>
              Pin your favorite places, add your photos, and share a globe that
              friends can spin and explore.
            </p>
          </div>
          <HeroGlobe />
          <div className="hero-actions">
            <Button asChild size="lg" className="landing-primary">
              <Link href={globeHref}>
                {globeLabel} <ArrowUpRight />
              </Link>
            </Button>
            {!viewer && <small>Free to use. Private until you publish.</small>}
          </div>
        </div>
      </section>

      <section
        className="home-story landing-width"
        aria-labelledby="home-story-heading"
      >
        <div className="story-intro">
          <h2 id="home-story-heading">
            Every photo has <em>a place.</em>
          </h2>
          <Link className="story-link" href="/demo">
            Explore the sample album{" "}
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <ul className="story-roll">
          {demoGlobe.places.map(({ id, name }, index) => {
            const photo = demoGallery(id).photos[0];
            return (
              <li key={id}>
                <Link href={`/demo?place=${id}`}>
                  <span className="story-print">
                    <img
                      src={photo.thumbnailUrl}
                      srcSet={`${photo.thumbnailUrl} 320w, ${photo.displayUrl} 1254w`}
                      sizes="(max-width: 760px) 30vw, (max-width: 1280px) 15vw, 190px"
                      width={320}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      alt=""
                    />
                  </span>
                  <span className="story-location">
                    <span aria-hidden="true">0{index + 1}</span>
                    {name}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <dl className="story-steps">
          <div>
            <dt>Drop a pin</dt>
            <dd>
              Search for a city or mark it on the map. Add a visit each time you
              return.
            </dd>
          </div>
          <div>
            <dt>Fill your album</dt>
            <dd>
              Choose a cover photo for each place. Open its postcard to see
              every visit in one gallery.
            </dd>
          </div>
          <div>
            <dt>Send a link</dt>
            <dd>
              Publish your globe when you’re ready to share it. You can make it
              private again at any time.
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="home-embed"
        id="embed-example"
        aria-labelledby="home-embed-heading"
      >
        <div className="landing-width home-embed-content">
          <div className="home-embed-copy">
            <h2 id="home-embed-heading">
              Your globe, <em>on your site.</em>
            </h2>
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
            <LandingEmbed
              title={`${demoGlobe.displayName} — embedded travel globe`}
            />
          </figure>
        </div>
      </section>
      <section className="landing-end landing-width">
        <h2>
          Where did it <em>begin?</em>
        </h2>
        <Button asChild size="lg" className="landing-primary">
          <Link href={globeHref}>
            {viewer ? "Back to your globe" : "Start your album"}{" "}
            <ArrowUpRight />
          </Link>
        </Button>
      </section>
    </main>
  );
}
