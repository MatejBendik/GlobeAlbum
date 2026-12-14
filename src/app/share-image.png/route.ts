import { photoUrl, storageConfigured } from "@/lib/storage";
import { demoGlobe, demoPhotoKey } from "@/lib/demo";
import { renderShareImage } from "@/lib/share-image";

export const dynamic = "force-static";

export async function GET() {
  return renderShareImage({
    title: "A world of little moments.",
    subtitle: "Your travels and photos on a globe of your own.",
    label: "GLOBEALBUM.COM",
    style: demoGlobe.style,
    places: demoGlobe.places,
    photos: storageConfigured()
      ? await Promise.all(
          demoGlobe.places.slice(0, 3).map(async ({ id, name }) => ({
            url: await photoUrl(demoPhotoKey(id, "thumbnail.webp")),
            place: name,
          })),
        )
      : [],
  });
}
