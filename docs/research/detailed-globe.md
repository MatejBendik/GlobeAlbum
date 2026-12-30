# Detailed globe: OpenFreeMap public vector tiles with MapLibre GL JS

Verified: 2026-12-30. Primary-source research note for OpenFreeMap public vector
tiles with MapLibre GL JS globe projection.

## Product role and alternatives

GlobeAlbum currently renders its Dotted, Minimal, and Classic globes with
`react-globe.gl` / Three.js over bundled Natural Earth 1:110m country geometry
(`public/land-dots.json`, `public/atlas-countries.geojson`) and uses Leaflet
with OpenStreetMap raster tiles only in the manual location picker. Those
bundled globe assets carry no roads, sub-national borders, towns, or villages
when zoomed in.

OpenFreeMap (`tiles.openfreemap.org`) supplies public vector tiles
for a detailed MapLibre GL JS (`maplibre-gl`) layer that adds regional
boundaries, cities, towns, villages, water, and roads on zoom.

| Option                          | Fit for a detailed GlobeAlbum globe                                            | Primary trade-off                                                              |
| ------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| OpenFreeMap public instance     | Free, commercial-use-allowed OpenMapTiles vector tiles, no API key or account  | No SLA, third-party browser requests, possible discontinuation without notice  |
| OpenFreeMap Custom / self-host  | Same stack (Ubuntu 24.04 + nginx + weekly Btrfs/MBTiles/PMTiles planet builds) | Dedicated server/hosting cost or paid custom contract, plus operations burden  |
| Current `react-globe.gl` assets | Zero external tile requests, already implemented for Dotted/Minimal/Classic    | Country-level 1:110m detail only; cannot show towns, villages, or street grids |

## Verified facts

### Endpoints, styles, and MapLibre globe setup

- Public TileJSON endpoint: `https://tiles.openfreemap.org/planet` (and
  `https://tiles.openfreemap.org/planet/latest`), serving TileJSON 3.0.0 for an
  unmodified OpenMapTiles v3.16.0 vector schema with `minzoom: 0`,
  `maxzoom: 14`, and Web Mercator bounds `[-180.0, -85.05113, 180.0, 85.05113]`.
  On 2026-12-30, `/planet` pointed to
  `https://tiles.openfreemap.org/planet/20261227_080001_pt/{z}/{x}/{y}.pbf`.
  Sources: `https://tiles.openfreemap.org/planet`,
  `https://openfreemap.org/quick_start/`,
  `https://github.com/hyperknot/openfreemap`.
- Five hosted styles returned HTTP 200 on 2026-12-30: `positron` (55 layers),
  `bright` (119 layers), `liberty` (111 layers), `dark` (47 layers), and
  `fiord` (48 layers) at `https://tiles.openfreemap.org/styles/{name}`.
  `/styles/3d` returned HTTP 404. Sources:
  `https://openfreemap.org/quick_start/`,
  `https://github.com/hyperknot/openfreemap-styles`, live style responses.
- All five hosted styles omit a root `projection` property (so MapLibre
  defaults to `"mercator"`). Each style references both `openmaptiles` (vector
  tiles from `/planet`) and `ne2_shaded` (Natural Earth raster tiles from
  `/natural_earth/ne2sr/{z}/{x}/{y}.png`, `maxzoom: 6`), plus hosted sprites
  (`/sprites/ofm_f384/ofm`) and fonts (`/fonts/{fontstack}/{range}.pbf`).
  Enabling globe view requires setting `projection: { type: "globe" }` (or
  `"vertical-perspective"`) in a self-hosted/modified style JSON or via MapLibre
  at runtime. Sources: live style JSONs,
  `https://maplibre.org/maplibre-style-spec/projection/`.
- Custom styles must be hosted by the integrating app (Maputnik is linked for
  editing). Source: `https://openfreemap.org/quick_start/`.
- MapLibre GL JS (BSD-3-Clause; `package.json` currently pins `5.24.2`, while
  upstream `main` is `6.23.1`) supports globe projection over standard Web
  Mercator vector tiles. Upstream v6 ships ESM-only (`maplibre-gl.mjs` and
  `maplibre-gl-worker.mjs`) with a bundler-side `setWorkerUrl()` setup and
  documents `worker-src 'self'` (or `blob:` for cross-origin CDN loading) and
  `img-src data: blob: 'self'` (plus `connect-src` for tile/style hosts if a
  restrictive CSP is added); v5 uses a separate CSP build if strict CSP is
  enforced without `blob:` workers. GlobeAlbum's `next.config.ts` currently sets
  only `frame-ancestors` in CSP and
  `Referrer-Policy: strict-origin-when-cross-origin`. Sources:
  `https://github.com/maplibre/maplibre-gl-js/blob/main/package.json`,
  `https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md`.

### Licensing, terms, and attribution

- **OpenFreeMap project code**: MIT License. **MapLibre GL JS**: BSD 3-Clause.
  Sources: `https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md`,
  `https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt`.
- **Map data**: OpenStreetMap (ODbL; `https://www.openstreetmap.org/copyright`),
  supplemented in tile generation by Natural Earth (public domain) and Wikidata.
  **Schema**: unmodified OpenMapTiles (code BSD 3-Clause, design CC BY 4.0).
  Sources: `https://github.com/hyperknot/openfreemap/blob/main/README.md`,
  `https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md`.
- **Styles and assets**: Bright, Liberty, Positron, Dark, and Fiord are forked
  OpenMapTiles/Maputnik styles (code BSD 3-Clause, design CC BY 4.0; Positron
  is also derived from CartoDB Basemaps, CC BY 3.0). Fonts use Noto Sans
  (SIL OFL 1.1); Maki POI icons are CC0 1.0 Universal. Source:
  `https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md`,
  `https://github.com/hyperknot/openfreemap-styles`.
- **Commercial use and eligibility**: Commercial use on the public instance is
  explicitly allowed (`Is commercial usage allowed? Yes.`). Integrators must be
  at least 18 years old; end users viewing embedded maps may be any age.
  Sources: `https://openfreemap.org/`, `https://openfreemap.org/tos/` (updated
  2026-12-19).
- **Attribution**: Required by the OpenMapTiles and OpenStreetMap licenses; the
  OpenFreeMap credit is optional ("nice if you do"). The `/planet` TileJSON
  contains:
  `<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>`.
  MapLibre's default `AttributionControl` reads and displays source
  attributions automatically; disabling or replacing it requires preserving
  visible attribution manually (as do static exports, print, or video). Sources:
  `https://openfreemap.org/`, `https://tiles.openfreemap.org/planet`,
  `https://github.com/maplibre/maplibre-gl-js/blob/main/src/ui/control/attribution_control.ts`.
- **Service terms and SLA**: Operated by Hyperknot Software Kft. (Hungary)
  under Hungarian law (courts of Budapest). Provided "as-is" and "as available"
  with no warranties, no SLA, and no personalized support; OpenFreeMap may
  discontinue the public instance at any time without notice (announcements
  posted to `https://openfreemap.org/blog/` when possible). Automated bulk data
  collection is prohibited; offline downloads are allowed up to 3,000 tiles and
  50 MB per user-initiated download at <= 4 parallel requests (browsers'
  automatic `Referer` suffices for web apps). Sources:
  `https://openfreemap.org/tos/`, `https://openfreemap.org/`.

### Privacy and data protection

- **No accounts, cookies, or tracking**: The public tile service uses no API
  keys, user database, cookies, or user/device tracking. Source:
  `https://openfreemap.org/privacy/` (updated 2026-12-30).
- **Request flow and infrastructure**: Visitor browsers connect directly to
  `tiles.openfreemap.org`, sending IP address, requested URL (map area being
  viewed, not user GPS location), timestamp, `User-Agent`, and `Referer`.
  Requests are delivered through Cloudflare CDN (OpenFreeMap's processor under
  Cloudflare's DPA and EU Standard Contractual Clauses; Cloudflare may process
  requests in any country where it has a data center) to origin servers hosted
  by Hetzner Online GmbH in Germany and Finland. Source:
  `https://openfreemap.org/privacy/`.
- **Logging and retention**: Origin access logs (`shared_lib/assets/nginx/nginx.conf`
  and Privacy Policy) record time, status, response size, `Referer`, and
  `User-Agent`, with **no IP addresses and no URLs**. Error logs may contain IP
  address and URL; security incident logs may temporarily record IPs. Access
  and error logs are deleted after 7 days; security incident logs after at most
  30 days; logs are not backed up. Sources: `https://openfreemap.org/privacy/`,
  `https://github.com/hyperknot/openfreemap/blob/main/shared_lib/assets/nginx/nginx.conf`.
- **GDPR controller status**: For third-party websites and apps using
  `tiles.openfreemap.org`, Hyperknot Software Kft. states it acts as an
  **independent controller** and offers **no Art. 28 GDPR Data Processing
  Agreement** for the public service. Source:
  `https://openfreemap.org/privacy/`.
- **GlobeAlbum privacy impact**: Unlike the current bundled globe geometry,
  loading OpenFreeMap tiles on public profiles or `/embed/:username` exposes
  visitor requests to Cloudflare and Hetzner. Under GlobeAlbum's existing
  `Referrer-Policy: strict-origin-when-cross-origin`, browsers send only the
  origin cross-origin (not `/u/{username}`), though tile coordinates reflect
  viewed areas. GlobeAlbum's `/privacy` notice and `docs/legal-readiness.md`
  would need to disclose this third-party tile service before shipping.

### Caching, infrastructure, and update cadence

- **Origin architecture**: Dedicated Ubuntu 24.04 servers running nginx directly
  over mounted Btrfs partition images (300 million hard-linked static gzipped
  tile files, ~450 B average file size), proxied through Cloudflare. Full-planet
  builds run weekly via Planetiler (observed build/upload wall time ~15h 19m;
  Sunday build, Tuesday publication). Public full-planet downloads (Btrfs,
  MBTiles, PMTiles) are mirrored on Cloudflare R2 (`btrfs.openfreemap.com`).
  Sources: `https://github.com/hyperknot/openfreemap/blob/main/README.md`,
  `https://github.com/hyperknot/openfreemap/blob/main/docs/tilegen_release_cadence.md`.
- **Origin and CDN caching rules** (verified in
  `linux_host/linux_host_lib/nginx_config_gen.py`,
  `linux_host/nginx_templates/common.conf`,
  `linux_host/nginx_templates/static_blocks.conf`, and live HTTP responses on
  2026-12-30; all send `Access-Control-Allow-Origin: *`, `Cache-Control: public`,
  `X-Robots-Tag: noindex, nofollow`, and returned `CF-Cache-Status: HIT`):
  - `/planet` and `/planet/latest` TileJSON (and fallback wildcard TileJSON):
    `expires 1h`.
  - Versioned TileJSON (`/planet/{version}`): `expires 1w`.
  - Versioned tiles (`/planet/{version}/{z}/{x}/{y}.pbf`) and `@empty_tile`
    (HTTP 200 empty body): `expires 10y`.
  - Wildcard/latest tiles (`/planet/latest/{z}/{x}/{y}.pbf` or non-existing
    versions falling back to active version): `expires 1d`. Origin notes that
    falling back unknown versions to the active release can produce mixed tile
    versions in shared caches.
  - Styles (`/styles/{name}`): `expires 1d`.
  - Fonts (`/fonts/...`): `expires 1w`.
  - Sprites (`/sprites/...`) and Natural Earth rasters (`/natural_earth/...`):
    `expires 10y`.
  - `robots.txt` allows crawlers on `/planet` and `/styles/` (for attribution
    discovery) while disallowing `/*.pbf`, `/fonts/`, `/sprites/`, and
    `/natural_earth/`.

### Zoom levels and town / settlement detail

- **Tile schema zoom coverage** (live `/planet` TileJSON, 16 vector layers,
  all `maxzoom: 14`; MapLibre overzooms past z14 on the client):
  - `z0–14`: `water`, `water_name`, `landcover`, `boundary`, `place`
  - `z3–14`: `waterway`
  - `z4–14`: `landuse`, `park`, `transportation`
  - `z6–14`: `transportation_name`
  - `z7–14`: `mountain_peak`
  - `z8–14`: `aerodrome_label`
  - `z10–14`: `aeroway`
  - `z11–14`: `poi`
  - `z13–14`: `building`
  - `z14`: `housenumber`
- **Settlement visibility in tiles** (verified in Planetiler's OpenMapTiles
  `Place.java`, which OpenFreeMap uses unmodified):
  - `continent`: z0–3.
  - `country` (with `iso_a2`, Natural Earth `rank` 1–6): `minzoom = rank - 1`
    (z0–5).
  - `state` / `province` (filtered via Natural Earth states): `minzoom = 2` in
    tiles.
  - `city`, `town`, `village`, and smaller places (`OsmCityPoint`):
    - Major places (`city`/`town`/`village`) matched to Natural Earth populated
      places receive a `rank`: `rank == 1` enters at **z2**; `rank <= 8` enters
      at **`max(3, rank - 1)`** (z3–z7).
    - Unranked `city` and **`town`**: **`minzoom = 7`** in tiles.
    - Unranked **`village`**: **`minzoom = 8`** in tiles.
    - `hamlet` and `suburb`: **`minzoom = 11`** in tiles.
    - `quarter`, `neighbourhood`, `isolated_dwelling`: **`minzoom = 14`** in
      tiles.
    - Unranked settlement density is thinned on a 128 px label grid up to z12
      (limits: 4 per cell <=z8, 8 at z9, 12 at z10, 14 at <=z12), sorted by
      rank, class (`city` > `town` > `village` > ...), population descending,
      and shorter name.
  - Source:
    `https://github.com/openmaptiles/planetiler-openmaptiles/blob/main/src/main/java/org/openmaptiles/layers/Place.java`,
    `https://github.com/openmaptiles/openmaptiles/blob/master/layers/place/place.yaml`.
- **Settlement visibility in OpenFreeMap hosted styles** (verified in live style
  JSONs on 2026-12-30):
  - `positron`, `bright`, `liberty`: `label_country_1/2` (up to z9),
    `label_country_3` (z2–9), `label_city` & `label_city_capital` (z3+),
    `label_state` (z5–8), **`label_town` (z6+)** (unranked towns appear at z7+
    when tile data begins), `label_other` (z8+), **`label_village` (z9+)**.
  - `dark`, `fiord`: rely on tile `minzoom` with `maxzoom` cutoffs
    (`place_country_major` <=6, `place_country_minor` <=8, `place_state` <=12,
    `place_city_large` <=12, `place_city` <=14, `place_town` <=15,
    `place_village` <=14, `place_suburb` <=15, `place_other` <=14).
  - **Label language**: The `place` layer exposes 88 fields including `name`,
    `name_en`, `name:en`, `name:latin`, `name:nonlatin`, and localized `name:*`
    tags. Hosted styles render `name:latin + "\n" + name:nonlatin` when
    non-Latin exists, otherwise `coalesce(name_en, name)`. A custom style can
    enforce English-first labels (`coalesce(name:en, name_en, name)`) if needed.

### Performance and technical limitations

- **Observed wire sizes (live gzipped checks, 2026-12-30)**:
  - `/planet` TileJSON: 1.8 KB; `positron` style: 3.6 KB; `liberty` style:
    5.4 KB.
  - Sample tiles: `0/0/0.pbf` = 49.0 KB; `6/35/22.pbf` (Central Europe) =
    225.1 KB (407.2 KB uncompressed); `10/571/352.pbf` = 76.2 KB;
    `14/9145/5636.pbf` = 35.2 KB.
  - `ne2_shaded` raster `0/0/0.png`: 183.7 KB.
  - These are single-request observations, not a full GlobeAlbum viewport budget
    or mobile FPS benchmark.
- **MapLibre GL JS globe mechanics and constraints** (verified in
  `developer-guides/globe.md` and `maplibre-style-spec/projection/`):
  - **Mercator transition**: `projection: { type: "globe" }` automatically
    smooth-transitions to flat Web Mercator around **zoom 12**;
    `vertical-perspective` stays spherical at all zooms (using per-tile float64
    origins from z10+ to avoid float32 ~2.5 m planet-scale precision limits).
  - **Subdivision overhead**: MapLibre subdivides `earcut` polygons and lines
    (up to granularity 128 for fill layers) during tile loading so horizons and
    borders curve without gaps, increasing CPU/GPU cost versus flat Mercator.
  - **Raster tile overhead on globe**: Raster layers (including OpenFreeMap's
    default `ne2_shaded` source up to z6) require higher subdivision granularity
    and a two-pass stencil draw on a globe to avoid seams.
  - **Polar edge artifacts**: Because Web Mercator tiles stop at ±85.05113°,
    MapLibre stretches pole-adjacent tile edges into a triangle fan toward the
    poles (visible especially around Antarctica; documented as expected).
  - **Camera and interaction caveats**: Globe projection does not support
    constraining the map center (`maxBounds`); the camera cannot pan directly
    across the poles (rotates around); `setLocationAtPoint` may occasionally
    fail to find a valid solution; programmatic `flyTo`/`easeTo` combining a
    latitude change with a relative zoom delta must compensate for MapLibre's
    latitude-dependent planet scaling.
  - **GPU compatibility**: MapLibre notes mobile driver bugs with
    `glDepthRange`/horizon clipping (mitigated via face culling and fragment
    discard) and replaced `atan`/`sin`/`cos` latitude math with rational
    Weierstrass identities after Mali GPU precision issues (`#7419`). Real
    device testing remains necessary.
- **OpenFreeMap scope limitations (by design)**:
  - OpenFreeMap does **not** provide geocoding/search (keep GeoNames), routing,
    static image rendering (OG/link preview cards cannot rely on an OpenFreeMap
    static API), raster/satellite tiles, terrain/elevation DEMs, or custom tile
    hosting. Source: `https://github.com/hyperknot/openfreemap/blob/main/README.md`.
- **Operational and content-blocker risks**:
  - Public instance runs on 2 `linux_host` origins behind Cloudflare with no
    SLA and donation/sponsorship funding.
  - OpenFreeMap's `nginx_config_gen.py` documents that EasyPrivacy had a filter
    blocking `||tiles.openfreemap.org/planet` (`easylist/easylist#26522`), for
    which OpenFreeMap serves `backup_planet` aliases and a `backup_mode`
    switch. Content blockers can therefore break public tile loading for some
    visitors, making graceful fallback mandatory.
  - OpenFreeMap's README lists a possible future migration to the Shortbread
    schema / VersaTiles; any custom GlobeAlbum style coupled to OpenMapTiles
    layer/field names would require maintenance if the public schema changes.

## Recommendations and integration notes

- **Use versioned tiles automatically via `/planet` (not hardcoded timestamps or
  `/planet/latest/{z}/{x}/{y}.pbf`)**: Pointing a custom MapLibre style's
  `openmaptiles` vector source at `url: "https://tiles.openfreemap.org/planet"`
  lets the 1-hour TileJSON direct clients to immutable 10-year-cached weekly
  tile URLs while cleanly picking up weekly OSM updates without mixed-version
  wildcard tiles.
- **Self-host a tailored GlobeAlbum style JSON**: Hosting a compact style JSON
  in GlobeAlbum lets the app set `"projection": { "type": "globe" }`, match
  GlobeAlbum's light and dark themes, omit `ne2_shaded` raster tiles if shaded
  relief is not needed (avoiding extra raster transfer and two-pass globe
  raster drawing), tune town/village/POI clutter so travel postcards stay
  legible, and use English-first label expressions.
- **Keep dynamic loading and existing fallbacks**: Dynamically import
  `maplibre-gl` only when a detailed globe style is active so Dotted, Minimal,
  and Classic globes avoid downloading the MapLibre bundle and worker. Retain
  GlobeAlbum's accessible place list, reduced-motion handling, and WebGL/tile
  error fallback (including when content blockers or public-instance outages
  block `tiles.openfreemap.org`).
- **Keep privacy and legal notices aligned before release**: Add OpenFreeMap
  (Cloudflare + Hetzner, independent controller, no DPA) to `/privacy`,
  `docs/legal-readiness.md`, and `docs/third-party-notices.md` (along with
  MapLibre GL JS BSD-3-Clause, OpenMapTiles CC BY 4.0 / BSD-3-Clause, OSM ODbL,
  Noto Sans OFL 1.1, and any forked style licenses). Preserve visible
  attribution on desktop, mobile, and `/embed/:username`.
- **Plan an exit path**: Because OpenFreeMap publishes weekly Btrfs, MBTiles,
  and PMTiles full-planet builds and is fully MIT open-source (plus offers
  OpenFreeMap Custom), GlobeAlbum can swap the TileJSON URL to self-hosted or
  contracted infrastructure later without changing MapLibre client code.

## Open questions and verification limits

- **Scope**: The user requested deeper zoom in Minimal and Classic. The
  implementation extends these modes wherever the shared globe appears,
  including embeds. Dotted retains its existing renderer. Review the
  no-SLA tile dependency before public beta.
- **Unverified runtime behavior**: Bundle size, memory usage, frame rate with
  GlobeAlbum's HTML photo postcards and pins (including back-of-globe horizon
  culling and click handling), and physical iOS Safari / Android Chrome behavior
  are not verified by this research note and must be measured separately.
- **Current EasyPrivacy filter status**: Verified only via OpenFreeMap's source
  comment referencing `easylist/easylist#26522`; whether EasyPrivacy currently
  blocks `tiles.openfreemap.org/planet` in active browser extensions was not
  tested.

## Primary sources (verified 2026-12-30)

- OpenFreeMap home and FAQ: https://openfreemap.org/
- OpenFreeMap Quick Start: https://openfreemap.org/quick_start/
- OpenFreeMap Terms of Service (updated 2026-12-19): https://openfreemap.org/tos/
- OpenFreeMap Privacy Policy (updated 2026-12-30): https://openfreemap.org/privacy/
- OpenFreeMap repository, architecture, and FAQ: https://github.com/hyperknot/openfreemap/blob/main/README.md
- OpenFreeMap third-party licenses: https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md
- OpenFreeMap nginx cache and routing rules: https://github.com/hyperknot/openfreemap/blob/main/linux_host/linux_host_lib/nginx_config_gen.py
- OpenFreeMap nginx static blocks and `robots.txt`: https://github.com/hyperknot/openfreemap/blob/main/linux_host/nginx_templates/static_blocks.conf
- OpenFreeMap nginx access log configuration: https://github.com/hyperknot/openfreemap/blob/main/shared_lib/assets/nginx/nginx.conf
- OpenFreeMap release cadence: https://github.com/hyperknot/openfreemap/blob/main/docs/tilegen_release_cadence.md
- OpenFreeMap styles repository: https://github.com/hyperknot/openfreemap-styles
- Live OpenFreeMap Planet TileJSON and styles: https://tiles.openfreemap.org/planet and https://tiles.openfreemap.org/styles/{positron,bright,liberty,dark,fiord}
- OpenMapTiles `place` schema: https://github.com/openmaptiles/openmaptiles/blob/master/layers/place/place.yaml
- Planetiler OpenMapTiles `place` zoom/rank logic: https://github.com/openmaptiles/planetiler-openmaptiles/blob/main/src/main/java/org/openmaptiles/layers/Place.java
- MapLibre GL JS globe projection guide: https://github.com/maplibre/maplibre-gl-js/blob/main/developer-guides/globe.md
- MapLibre GL JS v5-to-v6 migration and CSP guide: https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md
- MapLibre GL JS package and license: https://github.com/maplibre/maplibre-gl-js/blob/main/package.json and https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt
- MapLibre GL JS AttributionControl: https://github.com/maplibre/maplibre-gl-js/blob/main/src/ui/control/attribution_control.ts
- MapLibre Style Specification projection: https://maplibre.org/maplibre-style-spec/projection/
- OpenStreetMap copyright and ODbL: https://www.openstreetmap.org/copyright
