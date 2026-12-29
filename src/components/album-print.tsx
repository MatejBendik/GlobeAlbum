import { demoGallery, demoGlobe } from "@/lib/demo";
import { countryName } from "@/lib/countries";

export function AlbumPrint({
  placeId,
}: {
  placeId: "venice" | "kyoto" | "cinque-terre";
}) {
  const place = demoGlobe.places.find(({ id }) => id === placeId)!;
  const photo = demoGallery(placeId).photos[0];
  return (
    <figure className="album-print">
      <img src={photo.displayUrl} alt="" />
      <figcaption>
        {place.name}, <em>{countryName(place.country)}</em>
      </figcaption>
    </figure>
  );
}
