import Link from "next/link";
import { Globe } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="GlobeAlbum home">
      <span className="brand-symbol">
        <Globe size={22} strokeWidth={1.4} />
      </span>
      GlobeAlbum
    </Link>
  );
}
