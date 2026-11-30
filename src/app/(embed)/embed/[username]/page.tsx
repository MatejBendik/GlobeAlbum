import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readGlobe } from "@/lib/domain";
import { EmbedViewer } from "@/components/embed-viewer";
import { ThemeProvider } from "@/components/theme-provider";
import { demoGlobe } from "@/lib/demo";
import { DEMO_EMBED_USERNAME } from "@/lib/embed";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Embedded globe",
  openGraph: null,
  twitter: null,
  robots: { index: false, follow: false },
};

export default async function EmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const { username } = await params;
  const theme = (await searchParams).theme === "dark" ? "dark" : "light";
  const demo = username === DEMO_EMBED_USERNAME;
  const globe = demo ? demoGlobe : await readGlobe({ username });
  if (!globe) notFound();
  return (
    <ThemeProvider forcedTheme={theme}>
      <EmbedViewer globe={globe} demo={demo} />
    </ThemeProvider>
  );
}
