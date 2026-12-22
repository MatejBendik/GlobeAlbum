# 03: Explore saved places on the globe

Type: task
Status: ready-for-agent
Execution: implemented; physical-device performance outstanding

## What to build

Explore saved places on the globe, as a complete end-to-end user behavior.

## Blocked by

02

## Acceptance criteria

- [x] Saved places render on a theme-aware dotted globe with camera interaction.
- [x] A complete keyboard-accessible list remains usable without WebGL.
- [ ] Reduced motion and mobile interaction are covered.

## Validation evidence

Updated 2026-11-05. Desktop/mobile Chromium renders the actual dotted WebGL globe and bounded postcards. A disabled-WebGL test retains searchable places and galleries. Reduced-motion handling is implemented; physical Safari/GPU/performance verification remains a release gate.

See [verification and release gates](../../../validation.md). Unchecked criteria remain pending, even when their code exists.

## Comments

Approved in discovery; implementation explicitly authorized.

2026-11-06 postcard refinement: 130px frames replace the original 65px frames,
with increased projected spacing and hover/focus enlargement. A stable button
contains the animated visual frame. Photos render above dot hit targets, while
keyboard-focused dots can still be reached above the photo layer. The complete
place list remains the dense-collection fallback.

2026-11-06 user refinement: use the entire workspace for the centered globe;
move the complete list into a floating right panel, closed initially and opened
automatically without WebGL. Add persisted light/dark mode with an actual white
light-mode material. Desktop/mobile interaction, Escape/focus handling, public
land-dot loading and portrait framing are verified. Physical devices remain gated.

Since the refinement on 2026-11-07, postcards with two or more ready photos show
layered paper behind a single cover thumbnail. The starting and reset camera
positions prioritize the selected place, then the first cover-bearing place,
then the first saved place. Single-place globes start still and reset pauses
rotation. The [browser verification](../../../validation.md) covers a public
Tokyo globe, drag/reset, layered postcards and gallery access.

The later 2026-11-07 update restores automatic rotation after the opening view
centers even a single place. The owner style panel previews Dotted, Atlas and
Orbit and saves the selected preset for visitors. Browser coverage verifies the
opening rotation, reset, persistence after reload and the public style across
the visitor's light and dark modes. See [verification](../../../validation.md).

Minimal and Classic show Natural Earth country names on the globe. Minimal
uses grayscale outlines, and Classic adds colored land and country tooltips.
The browser style scenario covers both presets and verifies that the saved
choice reaches the public globe.

On 2026-11-07, Playwright reproduced the open picker after a mobile tap and
verified the fix with touch on mobile and keyboard and pointer on desktop.
Selection closes the picker and restores focus to its trigger, including when
reselecting the active style. The test still covers persistence after reload
and public rendering. The fix uses the native
[`details.open` property](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element)
(verified 2026-11-07).

On 2026-11-08, the landing preview gained the same three style presets using
local [React state](https://react.dev/reference/react/useState) and labeled
[toggle buttons](https://www.w3.org/WAI/ARIA/apg/patterns/button/). Its portfolio
link uses [`target="_blank"` with `noopener`](https://html.spec.whatwg.org/multipage/links.html#link-type-noopener)
and keeps the referral parameters. Sources verified 2026-11-08.
Playwright verified style changes by keyboard and touch, country labels in
Minimal, the default style on the example route, and direct access to the
landing postcard gallery in desktop and mobile Chromium. The shared footer
test checks the portfolio target, opener isolation and referral source.

On 2026-11-08, the mobile style controls were stretched into one row of three
equal [grid columns](https://www.w3.org/TR/css-grid-1/#track-sizing), with the
existing side gutters. Playwright verified equal widths, a shared row and
working selection at a 320 px viewport. Source verified 2026-11-08.

2026-11-15 demo feedback: the anonymous demo header now offers a primary
`Create your globe` action to `/sign-in` instead of `Back home`. It reuses the
landing CTA's responsive styling so its text remains visible on mobile.
Signed-in visitors get `My globe` to `/studio`; the brand still links home.

The production build passed. A Chromium smoke inspection opened the Paris
gallery, closed it with Escape and followed the creation action to sign-in at
1440, 390 and 320 px widths. The action and its text were visible at each size,
and the document/header width matched the viewport without horizontal overflow.
Six existing desktop/mobile Playwright scenarios passed for account navigation,
gallery close/camera preservation and landing indexing. The React checklist
found no new state, effects, data requests or accessibility concerns in this
link-only change. Physical-device verification remains separate.

2026-12-01 workspace redesign. The chart and panel use the landing page palette.
Place rows use a single native button with a dedicated thumbnail, place,
country, and photo count. Search accepts a city or country, and the place list
stays available without WebGL. Anonymous visitors see the creation label at
narrow widths. The shape of the floating right panel draws from the shadcn
`sidebar-04` and `sidebar-14` blocks. The actual rows and search field adapt
shadcn Item and Input Group. Sources verified 2026-12-01.

- [shadcn/ui sidebar blocks](https://ui.shadcn.com/blocks/sidebar)
- [shadcn/ui Item](https://ui.shadcn.com/docs/components/radix/item)
- [shadcn/ui Input Group](https://ui.shadcn.com/docs/components/radix/input-group)
- [shadcn/ui theming](https://ui.shadcn.com/docs/theming)

Desktop and mobile Chromium checks exercised the public globe, search,
keyboard gallery access, and restoration of focus to the Places trigger.
A 320px verification used the actual viewport width to check for overflow.
At 667 × 375px, the whole panel scrolls so the first and last rows are
reachable. Mobile checks used Chromium emulation.

2026-12-14 — Replaced the six landscape covers with generated traveler
photos. The existing storage Worker wrote and returned all twelve WebP
variants under `photos/demo-v1-{place}/{thumbnail,display}.webp` in private
R2. Both the signed reads and local demo responses matched the source WebP
bytes. Unknown places and original filenames returned 404. Local Chromium
loaded the landing preview, demo globe, Paris gallery and demo embed.
The local share card rendered three new thumbnails.

2026-12-22 — [Performance measurements](../../../performance.md) compare local
production builds with the same demo photos. Verified all twelve public demo
variants against the existing R2-backed API. The new static paths are versioned.
The previous URLs still work. Private gallery reads retain short-lived grants
and no-store delivery. Hosted latency and real mobile GPU behavior remain unverified.
