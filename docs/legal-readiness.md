# Privacy and terms for the public beta

Reviewed on 2026-11-07. The owner confirmed Matej Bendík as the individual
operator in Slovakia and the public portfolio mailbox for privacy and support.

The application serves `/privacy` and `/terms` without a sign-in requirement.
The footer links to both and to the content reporting instructions. The
sign-in and registration screens surface the terms and privacy notice before
either registration route. The footer's portfolio link carries a static
source, medium and campaign. The application does not collect link clicks.

The notices describe the managed account, public globe fields, media
processing, optional third-party requests, cookies and theme storage,
deletion and the data rights contact. The Google avatar comes from the
existing verified session and identifies the signed-in account in its own
menu, settings and studio. The browser fetches the avatar without a referrer.
GlobeAlbum does not write the avatar URL into its application user record or
include it in an anonymous public globe response. Since 2026-11-08, Settings
offers an explicit choice to save a processed copy of the Google photo. An
in-product disclosure explains public visibility and links to the updated
notice. The selected photo, whether imported or uploaded, appears beside the
owner's name while the globe is published and can be removed in Settings.

The [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)
was verified on 2026-11-08 for the disclosure and consent before this additional use.

Before opening the public beta, the operator should review the following with
a Slovak privacy professional as needed for the intended audience and service.

- Verify processor terms and applicable transfer safeguards for the actual
  Vercel, Neon and Cloudflare accounts. Confirm the backup, request log and
  support retention criteria and the handling of data access and portability
  requests. Assess and record the necessity and retention of the deletion
  fence and retired usernames, which currently have no configured expiry.
- Review whether the service falls under the DSA or Slovak provider disclosure
  rules, including any required public contact or address, notice intake,
  acknowledgments and moderation decisions. The current reporting channel
  opens a structured email. It does not have an automated intake or appeals
  system. Confirm terms presentation and language for the target audience.
- Verify Google brand and audience on the owned domain, using the public
  privacy and terms URLs and the [OAuth setup](google-oauth.md).

Primary sources verified on 2026-11-07:

- [GDPR, especially Articles 5, 6, 12–14, 15–21, 28 and 44–49](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [Slovak data protection authority and data subject rights](https://dataprotection.gov.sk/sk/dotknute-osoby/prava-dotknutych-osob-slovensko/)
- [Slovak Electronic Communications Act, Section 109](https://www.slov-lex.sk/ezbierky/pravne-predpisy/SK/ZZ/2021/452)
- [Slovak Electronic Commerce Act, Sections 2 and 4](https://www.slov-lex.sk/ezbierky/pravne-predpisy/SK/ZZ/2004/22/)
- [Digital Services Act, especially Articles 11–17](https://eur-lex.europa.eu/eli/reg/2022/2065/oj)
- [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)
- [Vercel DPA](https://vercel.com/legal/dpa), [Neon platform terms](https://neon.com/platform-terms) and [Cloudflare DPA](https://www.cloudflare.com/cloudflare-customer-dpa/)

## Detailed map requests

Reviewed on 2026-12-30. Viewing a Grayscale or Classic globe uses OpenFreeMap
through the browser, including on embedded globes. The requested tile coordinates
reveal the viewed area. The provider operates independently and uses Cloudflare
and Hetzner. Review the [provider policy](https://openfreemap.org/privacy/)
and [research notes](research/detailed-globe.md) before beta. The privacy notice
describes the request. No account data or album media is sent to the tile service.
