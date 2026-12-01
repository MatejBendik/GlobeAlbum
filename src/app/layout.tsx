import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { shareMetadata } from "@/lib/share-metadata";

export const dynamic = "force-dynamic";
const displayFont = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  weight: "400 800",
  variable: "--album-display",
  display: "swap",
});

const title = "Travel Map with Photos & Visited Places | GlobeAlbum";
const description =
  "Create an interactive travel map with your photos. Mark places you've visited on a personal 3D globe and share your travel memories with a link.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN ?? "https://globealbum.com"),
  title: {
    default: title,
    template: "%s · GlobeAlbum",
  },
  description,
  ...shareMetadata({
    title,
    description,
    path: "/",
    imageUrl: "/share-image.png",
    imageAlt: "An interactive travel map with photo postcards on a 3D globe",
  }),
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={displayFont.variable}>{children}</body>
    </html>
  );
}
