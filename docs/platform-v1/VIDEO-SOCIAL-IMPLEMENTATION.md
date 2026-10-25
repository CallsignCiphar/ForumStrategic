# M08 video and social implementation

FRD7.14,7.15,12.16,25; no official account or follower count is invented. Channel configuration remains owner supplied.

- Six-hour durable YouTube metadata synchronization; paginated uploads/playlists, authenticated API key only on server, bounded time/requests, single-worker lock, atomic success snapshot and safe failure state. Restrict video ownership to the configured channel. Remove missing/private videos from discovery and expire unrefreshed provider metadata.
- CMS read/edit access, separate cms.publish for public pin/hide/reorder; current permission/MFA/CSRF checks, version conflicts, role-lock recheck, audit diff. Social configuration requires navigation.manage and allowlisted HTTPS platform URLs.
- Videos gallery and home section; playlist filters,12-item load-more, click-to-open accessible lightbox, no third-party player before click and current video consent. Thumbnails use the guarded first-party API proxy.
- Official channel cards feed directory/footer/utility. Optional X/Instagram post URLs require configured matching accounts. Embeds mount only near viewport after social consent, with a five-second follow-card fallback. Withdrawal unmounts provider content.
- No private identity data is sent to providers, no generic remote fetch or raw embed HTML. Keep all integration keys out of public API/logs.

Acceptance: real public/administrative URL guards, sync fixtures for pagination/failure/removal/ownership/duplicate runs, fresh permission revocation, conflict/CSRF/MFA checks, consent/unmount/timeout, desktop375/320/keyboard, archive checksum, all app typechecks and fresh builds. Actual provider activation and complete Figma frame comparison remain release gates.

Primary API references consulted: [playlist items](https://developers.google.com/youtube/data/reference/rest/v3/playlistItems/list), [videos](https://developers.google.com/youtube/data/reference/rest/v3/videos/list), [developer policies](https://developers.google.com/youtube/terms/developer-policies).

Provider metadata is refreshed or purged within30days; the public feed stops showing unrefreshed rows after29days. Independent staff hide/pin choices are retained separately so a long provider outage cannot silently republish a hidden video after resync. Made-for-kids or unclassified videos open on YouTube, without an embedded PSF player. The API key is sent only in the Google request header. Browser thumbnails use a guarded first-party proxy and are not cached publicly.

Social icon sources: Simple Icons(develop,CC0) for X/Facebook/Instagram/YouTube/Telegram/WhatsApp; Lucide0.468.0(ISC) LinkedIn icon. Provider trademarks remain their owners' property. Local SVG files contain only paths/basic shapes, no scripts or external references.

Player integration uses the [official IFrame API](https://developers.google.com/youtube/iframe_api_reference) after Video consent. Playback reports only on PLAYING, once per open lightbox, and only when Analytics is separately permitted. Caption display is requested when available; the player is at least200px tall. Closing or withdrawing Video consent destroys the player. The API script may remain loaded without a player after consent withdrawal. Provider errors/timeouts show an external watch link. A public Google documentation sample verified actual playback/captions and0→1 analytics events; replay and rejected Analytics do not add events. Both new public routes are registered in the analytics page allowlist.
