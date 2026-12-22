# Globe and photo performance

Measured locally on 2026-12-22 against commit `fdb865c`. These results describe
the tested code paths. They are not production percentiles or a Neon latency
estimate.

## Landing page

Next production builds ran side by side, with Node 24.21.0, headless Chromium
and software WebGL at 1440 × 900 with reduced motion. The script alternates
which build runs first, opens a fresh browser context for each visit and
discards one warm-up per build. Values are medians of seven visits per build.

| Metric                                               |  Baseline | Optimized | Change |
| ---------------------------------------------------- | --------: | --------: | -----: |
| Canvas and first front-facing postcard with a source | 1000.7 ms |  953.7 ms |  −4.7% |
| Same postcard decoded, from navigation               | 1254.9 ms |  969.9 ms | −22.7% |
| Thumbnail resource duration                          |  129.6 ms |    1.7 ms | −98.7% |
| First contentful paint                               |     36 ms |     36 ms |   0.0% |
| Document time to first byte                          |    5.5 ms |    5.7 ms |  +3.6% |
| Same-origin encoded JS bytes completed by decode     |    850068 |    773592 |  −9.0% |

The canvas metric is a DOM milestone, not a measure of every WebGL layer
finishing or the time until a click is handled. The thumbnail request is part
of the decode time. Small absolute differences such as 0.2 ms in document
latency can be sensitive to local scheduling. The baseline demo endpoint
fetched through the configured remote Worker and private R2 on each local
request. The optimized demo used a local static file. A hosted CDN hit on the
old route could already bypass R2. The thumbnail result applies only to the
fictional demo, not user uploads.

To repeat, build the baseline and current checkout separately with the same
environment. Start them with `npm start -- --port 3212` and
`npm start -- --port 3211`, respectively. Run
`node scripts/benchmark-globe.mjs 3212 3211` from the current checkout.

## PostgreSQL reads

The fixture has five places with one visit and ten ready photos each.
Measurements include Prisma, local PostgreSQL, DTO construction and signing
media links with a test secret. They exclude authentication, real image
downloads and network latency to Neon. A profile includes both the page and
share metadata. The baseline runs the two independent reads concurrently.
The optimized version derives both from one snapshot. The gallery is anonymous.

| Operation                  | Baseline | Optimized | Change | SQL statements |
| -------------------------- | -------: | --------: | -----: | -------------: |
| Profile and share metadata | 1.694 ms |  1.337 ms | −21.1% |          8 → 1 |
| Gallery for one place      | 1.313 ms |  0.741 ms | −43.6% |          4 → 1 |

Medians use 51 samples per revision after five warm-ups per checkout.
For standalone measurements, copy the same `scripts/benchmark-reads.ts` into
each checkout and run `node --conditions=react-server --import tsx scripts/benchmark-reads.ts`
with a migrated local test database and no concurrent tests. It creates a
temporary account in the loopback test database and removes it on completion.
The regression tests in `tests/globe-gallery-reads.test.ts` count SQL statements
and check authorization, ordering, cover selection and visit privacy.

## Delivery boundaries

- All twelve demo WebP files matched their existing R2-backed demo responses
  byte for byte. Use a new versioned directory if their content changes.
  The old API URLs remain valid. No user photos belong in the static directory.
- The landing page delays its second WebGL viewer until near the viewport.
  The first viewer reuses the WebGL context created during capability detection.
  An experimental instanced geometry version delayed the first marker in
  paired runs and was discarded.
- Gallery images use private no-store responses. At most three full-size
  images are kept mounted in the open gallery after navigation settles.
  Closing the gallery releases them. The Worker still verifies each grant.
- The profile render shares data only for its current request. The share-image
  route independently checks publication again after drawing. No migration,
  cloud configuration change or manual deployment was required for local tests.
