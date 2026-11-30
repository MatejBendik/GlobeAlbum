# 04: Portfolio preview, accessibility and rendering lifecycle

Type: task
Status: ready-for-agent
Execution: implemented; locally verified

## Dependencies

[03](03-share-modal.md).

## User-visible outcome

Portfolio preview, accessibility and rendering lifecycle.

## Acceptance criteria

- [x] Desktop/mobile preview embeds the real viewer on an example website.
- [x] Theme and shape match copied HTML and do not change the application theme.
- [x] Offscreen/hidden renderers pause; modal close releases preview; WebGL fallback stays usable.

## Validation evidence

Verified 2026-11-12. All 56 unit/integration cases, production build and
TypeScript pass. Browser coverage includes all 75 applicable scenarios across
the complete run and focused repairs/reruns; one existing mobile hover case
is intentionally skipped. Offscreen WebGL drawing/resumption, second-site
embedding, clipboard fallback, swipe, camera and DTO privacy have local evidence.
The complete initial run's failures and the unreproduced mobile navigation
timeout remain documented. No deployed cloud or physical-device claim is made.
See [verification evidence](../verification.md).

2026-11-30 landing example: the public travel-journal sample loads a titled,
lazy iframe at `/embed/demo?theme=light`. The built-in example route uses the
same viewer, so postcards open their galleries inside the frame and the
attribution link opens the full example. The landing frame preserves its
aspect ratio before loading.

The new anonymous Playwright flow passed on desktop and mobile Chromium. It
opened and closed an embedded photo gallery and checked the attribution
destination. Keyboard checks verified that Escape restores focus to the
postcard that opened the gallery. The existing copied-HTML second-origin and owner preview tests
passed on both projects. A manual browser check with WebGL disabled opened an
example gallery from the iframe's place list. The [HTML standard for iframes](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#the-iframe-element)
was verified on 2026-11-30.
