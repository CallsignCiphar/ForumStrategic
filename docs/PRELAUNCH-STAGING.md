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

## Historical owner-supplied launch film — superseded31October2026

At the30October checkpoint, the main Coming soon homepage displayed the supplied ten-second portrait film in full, without cropping. The original MP4 bytes are versioned under `frontend/public/brand/`; `prelaunch-film-verification-2026-10-30.json` records provenance and scoped local checks. A same-origin poster, text alternative and accessible bottom playback control preserve access when motion is reduced or playback fails. No video embed, tracking or new storage is added. Launch title/message fields describe the page; they do not rewrite text inside the film.

The current pre-launch-aware four-image recovery archive is retained separately from the older full-site images. The latter predate Coming soon support and require an independent public gate before code rollback. These image archives do not constitute an instant warm spare or an offsite data backup.

30 October runtime checkpoint: the supplied film and essential policy/image fixes are live on main `2b698044`; isolated staging `52a71612` has the same application file tree. The full test system is now at [staging.forumstrategic.com](https://staging.forumstrategic.com), protected by the existing testing gate and independent app accounts. Namecheap DNS, normal valid TLS, custom canonicals, real staging Turnstile/Siteverify and full environment isolation are verified. The old TLS staging website alias stays protected for compatibility; API/Portal/CMS retain their isolated TLS hosts. The ignored `deploy/staging-access.local.md` contains test access; do not use production credentials on staging. Its independent staff account still needs reviewer MFA enrollment.

`prelaunch-film-rollout-2026-10-30.json` records source, data, recovery, HTTP and responsive checks. The custom host passes the full public-archive/media/legacy crawl. Both new-host12-audit sets are retained: Home initially missed the2.5s median LCP limit at2.607s; the complete fresh confirmation missed Global Watch at2.929s. Accessibility100, zero CLS, console/individual SEO and payload checks pass, but this does not turn either failed performance gate into a pass. These failed observations are retained; the separately recorded31October current-source12-audit gate now passes. No performance-related owner login or DNS input is needed. Older original-host performance acceptance remains dated evidence.

## Current HTML announcement —31October2026

Main `07aeb9a` serves the owner-supplied HTML announcement as scoped native JSX/CSS, original local artwork and existing self-hosted fonts. Staging `9f38031` has the identical application tree and keeps the full platform open behind its existing private testing gate. The saved production Launch mode stays **Coming soon**. Headline/introduction settings now affect the visible text. Existing policy/staff/account/QR access, data, session/provider settings, noindex and disabled automation remain intact.

The obsolete player and public MP4/poster are removed from active source; Git and the retained prior images preserve recovery. Animation supports real pause/resume, reduced-motion/save-data preferences and background-tab suspension; no storage, tracking or external font/media provider is added. Five viewport layouts and actual production keyboard/pause/asset checks pass. Native OS/physical-device acceptance is not inferred.

`prelaunch-html-rollout-2026-10-31.json` records both six-job source CI events, exact-main CI, four-app native deployment IDs, the current custom-host12-audit pass,421 article/page/redirect and885-asset crawl, final production checks and encrypted scratch-restored data/configuration preservation. Earlier failed custom-host audits remain historical evidence. Full business/legal/provider/device/offsite launch approval is separate. Indexing stays off. The retained-image path needs startup/health time; there is no running warm spare.

## Review, promote and open

1. Test changes on a `Yaseen/*` branch, run six actual source-matched CI jobs, use the unchanged expected-head merge guard, and deploy that source to isolated staging. Review the complete applicable flows and clear performance/release gates.
2. Promote the accepted code through a PR to `main` with fresh exact-source push/PR CI and the merge guard, then deploy API → Portal → CMS → website. Verify data preservation, health and current images. Never copy the staging database or its test accounts, drafts, uploads or outbox into production.
3. After deliberate owner approval, use production Super Admin **Settings → Launch** to open the already-deployed platform. The control requires MFA/permission/CSRF/current version/reason and writes the existing append-only audit. It changes new requests; people on an already-open page need to reload. It does not deploy code, enable indexing or schedule a launch date.
4. Keep indexing disabled until the owner explicitly authorizes it separately. Re-closing the Launch control is a visibility change. Restoring a prior retained image is a code rollback requiring startup/health time and schema compatibility; there is no running warm spare or instant route switch. Do not restore a database to roll back an ordinary UI release.
