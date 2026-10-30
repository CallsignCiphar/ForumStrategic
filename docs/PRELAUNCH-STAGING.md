# PSF pre-launch and staging plan — 30 October 2026

Owner scope: use `staging.forumstrategic.com` for a separate test system; show Coming soon on the purchased public domain until an intentional launch. Keep indexing and automatic deployment disabled. This plan does not enable paid services or move test data into production.

Owner subsequently approved the scoped controller change by instructing the agent to use professional, secure best practice. This permits only the described fixed-resource/custom-host guard change, not automatic releases or new production-control access.

## Intended setup

- Reuse isolated Coolify environment8, its PostgreSQL `psf_staging`, independent secrets, public archive copies, scanner, private email catcher and existing testing access gate. No production accounts, manuscripts, cards, sessions, identity files or outboxes are copied.
- Production keeps environment5, its current database, article/media volumes, accounts, passwords and MFA. Change production authentication to the already-supported host-only `__Host-` cookies. Revoke legacy sessions before binding any test application below the production parent domain. This causes one new sign-in; it does not reset passwords or MFA.
- Add only the `staging` A record to the existing VPS. Retain Namecheap BasicDNS, all other host/email records, and TLS. Configure the existing staging website's canonical origin and matching private app origins; do not attach the production database or production mail/Turnstile secrets.
- Add an owner-only, MFA/permission/version/CSRF/audit-protected Launch setting. Production can show a healthy HTTP200 Coming soon homepage while staff tools, valid account links, public card verification, policy documents and signed mail feedback continue to work. Published content endpoints, direct article routes and public signup stay closed during this mode. Staging stays open behind its testing access gate.
- Launch is a saved application setting, not a DNS change. Opening the website does not enable indexing, swap databases, merge code or deploy a different revision. Do not invent a launch date or countdown.

## Future release and recovery options

The ordinary path remains feature branch → six actual CI jobs → isolated staging and browser acceptance → exact-source production promotion. Promote code/images, never the staging database. No automatic promotion is enabled by this task.

Coolify can redeploy a retained prior image. Retain a known-good source revision, compatible image/configuration and encrypted data checkpoint before a release. Code rollback does not undo database migrations, uploads or third-party changes; use additive compatible migrations. A retained image rollback needs startup/health time. An already-running warm spare and proxy route switch could shorten this interval but consume extra VPS memory and require single-active workers. That is an optional later change, not an implemented instant switch.

Existing Coolify application deployments/history/health/logs remain the operations dashboard. Launch control belongs to the protected PSF Settings screen. Neither an unprivileged CI runner nor a read-only observatory receives production-control credentials or a Docker socket.

## Acceptance required before completion

1. Six substantive current-source push/PR CI jobs pass on runner21 before every main/staging merge; expected-head guard remains unchanged.
2. Test custom same-parent staging is rejected while production has parent-domain authentication cookies. Verify production cookie isolation and old-session invalidation before DNS routing.
3. Test Coming soon/open transitions, CSRF, anonymous/non-owner/MFA denial, stale versions, audit records, deep links, feeds, API content, signup, existing reset/invitation links, policy pages and ID-card verification. Do not send real mail during tests.
4. Desktop and 375px browser screenshots demonstrate clean typography, focus, contrast, layout and working controls; verify disabled indexing.
5. Deploy in existing API → Portal/CMS → website order; preserve production data/files/credentials and test environment isolation. Verify valid staging TLS, private access gate, correct origin links and noindex. Save timestamped evidence without tokens, personal data or private account details.

Implementation, local verification, CI acceptance and live configuration are tracked separately in H35. This document is a plan until the evidence says otherwise.

Public taxonomy and location directories remain readable because review/editorial tools use them; this does not grant access to private records. Privacy/contact and other current rights-request links remain available during pre-launch.

## Owner-supplied launch film

The main Coming soon homepage displays the supplied ten-second portrait film in full, without cropping. The original MP4 bytes are versioned under `frontend/public/brand/`; `prelaunch-film-verification-2026-10-30.json` records provenance and scoped local checks. A same-origin poster, text alternative and accessible bottom playback control preserve access when motion is reduced or playback fails. No video embed, tracking or new storage is added. Launch title/message fields describe the page; they do not rewrite text inside the film.

The current pre-launch-aware four-image recovery archive is retained separately from the older full-site images. The latter predate Coming soon support and require an independent public gate before code rollback. These image archives do not constitute an instant warm spare or an offsite data backup.
