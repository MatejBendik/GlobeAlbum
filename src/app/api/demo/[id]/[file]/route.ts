import { demoGlobe, demoPhotoKey } from "@/lib/demo";
import { photoUrl } from "@/lib/storage";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  const { id, file } = await params;
  if (
    !demoGlobe.places.some((place) => place.id === id) ||
    (file !== "thumbnail.webp" && file !== "display.webp")
  ) {
    return new Response(null, { status: 404 });
  }

  try {
    const response = await fetch(await photoUrl(demoPhotoKey(id, file)), {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok || !response.body)
      return new Response(null, { status: 502 });

    // Only the fictional example album can be cached publicly.
    return new Response(response.body, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
