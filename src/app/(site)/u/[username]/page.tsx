import { navigationViewer } from "@/lib/navigation-viewer";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import { globeDto } from "@/lib/domain";
import { Workspace } from "@/components/workspace";
import type { Metadata } from "next";
import {
  readPublishedGlobe,
  publicGlobePreview,
} from "@/lib/public-globe-preview";
import { globeShareImagePath, shareMetadata } from "@/lib/share-metadata";

// Scoped to this render. The image route still rechecks publication after rendering.
const publishedGlobe = cache(readPublishedGlobe);

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const globe = await publishedGlobe(username);
  if (!globe) return { openGraph: null, twitter: null };

  const preview = publicGlobePreview(globe);
  const description = "Explore this personal travel globe on GlobeAlbum.";
  return {
    title: preview.displayName,
    description,
    ...shareMetadata({
      title: `${preview.displayName} · GlobeAlbum`,
      description,
      path: `/u/${encodeURIComponent(username)}`,
      imageUrl: globeShareImagePath(username, preview.revision),
      imageAlt: `Travel globe and places shared by ${preview.displayName}`,
    }),
  };
}

export default async function PublicGlobePage({ params }: Props) {
  const { username } = await params;
  const record = await publishedGlobe(username);
  if (!record) notFound();
  const [globe, viewer] = await Promise.all([
    globeDto(record, false),
    navigationViewer(),
  ]);
  return (
    <Suspense>
      <Workspace globe={globe} viewer={viewer} />
    </Suspense>
  );
}
