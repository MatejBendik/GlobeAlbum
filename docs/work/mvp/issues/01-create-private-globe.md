# 01: Create a private globe after managed sign-in

Type: task
Status: ready-for-agent
Execution: email flow, Google linking, returning sign-in and fresh Google registration verified

## What to build

Create a private globe after managed sign-in, as a complete end-to-end user behavior.

## Blocked by

None

## Acceptance criteria

- [x] Open Google registration persists a session; unauthorized users cannot read the editor.
- [x] Email/password signup, current-user read, sign-out and returning sign-in work through actual managed Neon Auth.
- [x] Onboarding creates exactly one private globe with a unique immutable slug and editable display name.
- [x] Missing credentials produce actionable setup guidance, never a fake authenticated identity.

## Validation evidence

Updated 2026-11-06. User explicitly added email/password and selected managed
Neon Auth. A real disposable identity registered through the browser form;
`/api/auth/get-session` returned that user, reload restored the session,
wrong credentials showed an appropriate error and returning sign-in restored
the private globe persisted in Neon. Google-specific results were added in the later comments below.
Local browser tests use an isolated Auth contract fake, separately from this
real-service smoke. See `npm run verify:neon -- --confirm` (requires running app).

See [verification and release gates](../../../validation.md). Unchecked criteria remain pending, even when their code exists.

## Comments

Approved in discovery; implementation explicitly authorized.

2026-11-06 form refinement: the display name generates a normalized, read-only
address preview, with collision suffixes including retired slugs. The database
still enforces uniqueness atomically. Cold-load browser coverage ensures typing
starts only once the preview logic is ready; failed checks can be retried.

2026-11-06 settings refinement: profile editing now lives at `/settings`, linked
from the account menu. Desktop/mobile browser tests verify saved display names
against PostgreSQL and after reload, immutable read-only URLs, private email,
legacy-route redirection, and signed-out/not-onboarded access guards.

2026-11-06 owned Google OAuth: the user's web client is configured in the existing
Neon branch; credentials remain ignored locally. Actual Google consent used the
owned client and returned `account_not_linked` for the existing email identity.
Explicit linking is now offered in authenticated Profile settings. Automated
desktop/mobile cases verify callback/error behavior and unauthorized linking
denial. Subsequent real ID-token linking, sign-out, protected-route denial,
returning Google sign-in and reload passed in Dia. Read-only SQL confirms the
same user/globe/slug, 1 place and 3 photos; providers are credential and Google.
The redirect linking route reproduced the upstream `state_mismatch` defect; the
app uses the supported ID-token method without disabling safety checks. At that
checkpoint a new Google identity's first registration was still unverified; the
subsequent result below completes that check. See [Google setup](../../../google-oauth.md).

2026-11-06 deletion/re-registration fix: after the owner deleted their previous
account, the old managed identity remained fenced and caused a silent login loop.
Automatic cleanup removed that confirmed-deleted identity through the supported
branch API. A real Google-only registration created a different identity, reached
onboarding and survived reload; SQL confirmed zero globes for the new ID. No old
content was restored. This supersedes the earlier fresh-registration caveat.

2026-11-10 landing copy refinement: signed-out visitors see consistent
`Create your globe` and `Explore an example` action labels in the header and
hero. The hero places `Free to use` beside the creation action. Desktop and
mobile browser checks verified the links and signed-in navigation. A 320 px
viewport check confirmed that the creation link and theme toggle both fit.

2026-11-11 beta feedback refinement: the H1 now explains trips and photos on
an owner's globe, with `A world of little moments.` as supporting copy. Both
signed-out creation links say `Create your free globe`; signed-in visitors retain
`Open your globe`. The mobile globe sits between the introduction and actions.
The existing Mark / Keep / Share steps immediately follow the hero in a centered
80rem container. This supersedes the previous separate `Free to use` caption.

Validation: 55 unit tests, TypeScript and the production build passed. Eight
focused desktop/mobile browser cases passed for preview styles, postcard galleries,
account navigation and theme continuity. Responsive browser inspection covered
320, 390, 768, 1440 and 2560px widths, light/dark appearances at 390 and 1440px,
no horizontal overflow or page errors, and fully visible header creation/theme
controls at 320px. The 2560px check measured a centered 1280px hero; the mobile
checks placed the canvas above the fold and before the primary action. These
are local Chromium checks; browser cases use isolated Auth/storage fakes and
responsive screenshots also cover the local production build. They are not
physical-device validation or new cloud-integration evidence. Screenshots stay ignored under
`.local/verification/`.

2026-11-11 follow-up feedback supersedes the earlier landing composition:
the separate `Some places become part of you` section and its original vertical
steps are restored. The desktop globe has a larger stage again, while mobile
keeps the compact preview above the main action. Landing-only footer styling
reduces its height and keeps it at the end of the document with no blank region
below it; shared footer content and other routes retain their existing layout.

The H1 now states `One personal globe for your travels, ready to share.`
Supporting copy explains keeping photos together and sharing a link. The primary
action is `Create your globe`, with an explicit sign-in hint. The secondary
example action lives beside the preview, names the existing `The long way home`
example, and states that no sign-up is needed. No customer quotes, plan limits,
or allowance numbers were invented. Source TODOs retain the need for approved
free-plan details and permissioned customer proof before those claims are added.

Validation: eight focused desktop/mobile Chromium cases passed for preview
styles, postcard galleries, signed-in/out actions and theme continuity. Responsive
inspection covered 320, 390, 768, 1440 and 2560px, including light/dark appearances;
the globe is visible before scrolling on mobile, content stays within 1280px,
and no horizontal overflow or page errors were observed. Existing layout coverage
also checks the larger desktop stage, compact footer and document-bottom alignment.
TypeScript, production build and Prettier passed. Evidence is local browser
verification with isolated Auth/storage fakes, not physical-device or cloud
integration validation. The linked roast could not be retrieved by the web tool;
implementation follows the review text supplied in the user's request.

2026-11-12 user-requested copy refinement: the signed-out creation action now
shows `Private until you publish. Sign in to create your globe.` immediately
below the primary button. This surfaces the existing private-by-default behavior
without making a privacy claim about a returning owner's already-published globe.
Validation: Prettier and TypeScript checks passed; no publication behavior changed.

2026-11-30 landing redesign: the user selected a light travel magazine direction.
The new landing includes editorial copy and a photograph from the example
album. It keeps Dotted, Minimal, and Classic, live postcard galleries, theme and
account controls, and the existing creation and example destinations. Visitors
can now start or pause rotation and reset the example camera. A list of six
places opens the same galleries when WebGL is unavailable.

Local verification on Node 24.21.0 passed 56 Vitest tests, 20 focused desktop and
mobile Playwright cases, and the production build. Chromium rendering was
checked at widths of 320, 390, 768, 1440, and 2560px, with light and dark captures
at 390 and 1440px. Manual checks exercised keyboard rotation controls and the
no-WebGL gallery path. Six focused Playwright cases were rerun after restoring
focus to the opening postcard when the gallery closes. Mobile verification used
Chromium emulation.

2026-11-30 follow-up: the user confirmed that GlobeAlbum is free to use and
asked to make this clear before registration. The landing introduction now
states this in bold. Local Chromium checks confirmed the message appears
before scrolling at 320, 390, and 1440px, and the creation link leads to sign-in.

2026-12-01 profile redesign. A profile identity strip shows publication state
and an open-profile link when published. Section links lead to photo, profile
details, and account controls. The desktop and mobile Chromium runs verified
name updates, stable addresses, avatar publication and revocation, and the
profile layout in both themes.

2026-12-01 settings loading fix. When an account lookup was held open, the
shared fallback put the footer 630px from the top of a 900px viewport. Settings
now streams a route-specific skeleton in the same full-height shell as the
profile form. The browser regression holds the local Auth response, checks the
footer position while the skeleton is present, then releases the response and
verifies that the correct account details render. All eight focused desktop and
mobile Chromium settings cases passed. Trace captures checked the skeleton on
both viewports. The fallback contains no account data. The [Next.js loading file convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
was verified 2026-12-01.
