# GlobeAlbum documentation

Phase: implementation, authorized after approval of the MVP and 11 tickets.
Beta remains gated by the checks in [validation](validation.md).
Resume interrupted work from the [implementation checkpoint](work/mvp/progress.md).

- [Product specification](work/mvp/spec.md): audience, value, scenarios and exact scope.
- [Architecture](architecture.md): boundaries, data model, photo flow and privacy.
- [Setup and operations](setup.md): credentials, local PostgreSQL, Cloudflare and release steps.
- [Neon setup changes](neon-setup.md): project link, skills/MCP installation, auth amendment and real-service evidence.
- [Google OAuth setup](google-oauth.md): owned Google client, private credentials,
  managed callback, explicit linking and real-service verification limits.
- [Legal release notes](legal-readiness.md): public notices, data handling
  evidence and operator tasks before public beta.
- [Verification](validation.md): observed results, R2-only processing repair and outstanding release gates.
- [Search indexing](seo.md): public crawl metadata, landing-page indexing and profile exclusions.
- [Stack rationale](research/stack.md), [globe/geography](research/globe-and-geography.md), [cost model](research/costs.md).
- [Delivery tickets](work/mvp/issues/): acceptance evidence, separate from triage readiness.
- [Glossary](../GLOSSARY.md), [decisions](adr/), [discovery history](discovery.md) and [third-party notices](third-party-notices.md).

Agent conventions: [local tracker](agents/issue-tracker.md), [domain documentation](agents/domain.md),
[triage vocabulary](agents/triage-labels.md), [evidence rules](research/README.md).

- [Detailed globe](research/detailed-globe.md) covers regional vector tiles and third-party requests.
- [Interactive embeds](work/globe-embed/spec.md): approved feature and delivery tickets.
- [Embed research](research/embedding.md): iframe, framing, privacy and performance evidence.
