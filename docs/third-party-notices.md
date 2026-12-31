# Third-party content and licenses

Recorded 2026-11-05.

- The globe renderer uses `react-globe.gl`/`globe.gl` and Three.js (MIT).
  Keep dependency license notices when distributing their code.
- React, Next.js, Tailwind, Radix primitives and the other installed packages
  retain their respective upstream licenses in their packages. No proprietary
  AlignUI source or second UI registry was copied into this application.
- `public/land-dots.json` contains sampled land points derived from Natural Earth
  public-domain country geometry. Source: https://www.naturalearthdata.com/about/terms-of-use/
  Atlas and World Map use a compact export of country outlines from the same
  public-domain dataset. It keeps geometry and label anchors rounded to three
  decimal places, along with short names, country codes and label ranks.
  Source verified 2026-11-07.
  [Natural Earth v5.1.2 country geometry](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson).
- GeoNames data requires attribution under CC BY. The place form links to
  GeoNames. Persisted provider identifiers remain separate from internal IDs.
  Source: https://www.geonames.org/export/
- As of 2026-12-14 the example album uses AI-generated travel snapshots of
  fictional people stored in Cloudflare R2. They are separate from user albums.
- Committed tiny PNG/HEIC fixtures are synthetic and contain no personal content.

The visual design and UI source are original to this project. Clerk and AlignUI
were aesthetic references, not bundled products or claimed affiliations.

Added 2026-11-06: Sharp 0.35.5 (Apache-2.0), `heic-decode` 2.1.0 (ISC), and
its libheif-js WASM dependency (LGPL-3.0) run on the Node.js server for photo
processing. Preserve their packaged license notices and upstream source links;
the decoder is not shipped to browser clients. Sources:
https://sharp.pixelplumbing.com/,
https://github.com/catdad-experiments/heic-decode,
https://github.com/catdad-experiments/libheif-js.

Added 2026-11-06: Leaflet 1.9.4 (BSD-2-Clause) and React Leaflet 5.0.0 (MIT)
power the manual location picker. Standard OpenStreetMap tiles retain visible
© OpenStreetMap contributors attribution. Browsers fetch only the visible map,
retain normal caching/Referer behavior, and offer no bulk/offline downloads.
Automated tests stub all tile requests. Community tile availability has no SLA;
review capacity/provider choice before public growth. No paid map service was
created. Sources checked 2026-11-06:
https://leafletjs.com/reference.html,
https://react-leaflet.js.org/docs/start-installation/,
https://operations.osmfoundation.org/policies/tiles/.

Added 2026-11-06: React DayPicker 9.14.0 and Radix Popover 1.3.1 (MIT) provide
the optional visit calendar. Its composition follows the shadcn Date Picker
pattern, adapted to this app's existing Radix components and semantic colors;
no Base UI or second token system is installed. References checked 2026-11-06:
https://ui.shadcn.com/docs/components/base/date-picker,
https://ui.shadcn.com/docs/components/radix/calendar,
https://daypicker.dev/v9/docs/styling,
https://daypicker.dev/v9/docs/navigation.

Added 2026-11-30. The landing display face is a self-hosted Latin WOFF2 of
Bricolage Grotesque. Its SIL Open Font License 1.1 is included beside the font.
The landing photo reuses the Cinque Terre photograph from the example album.
Primary sources verified 2026-11-30.

- [Bricolage Grotesque upstream repository](https://github.com/ateliertriay/bricolage)
- [Google Fonts distribution and license](https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque)
- [Next.js local font documentation](https://nextjs.org/docs/app/getting-started/fonts#local-fonts)

## Detailed maps

MapLibre GL JS is distributed under BSD-3-Clause. See the [bundled license and dependency notices](../public/maplibre-license.txt).
Grayscale and Classic globes use [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Attribution is available inside the map.
