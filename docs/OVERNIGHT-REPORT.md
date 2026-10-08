# Overnight report

> **Historical report.** For current status see [`docs/STATUS.md`](STATUS.md).

You asked me to finish the frontend and the backend, connect them, and test sign-in, accounts and moderation. You also asked me to add realistic preview content without "demo" labels, build an iPhone app mock and make a marketing video. I made the decisions myself. This page lists what was done, what wasn't, and what needs you.

## Quick start

```bash
docker compose up -d postgres     # needs Docker Desktop running
pnpm dev                          # website :3001 · backend :4000 · Studio :3002
```

| What | Where |
|---|---|
| Website | http://localhost:3001 |
| PSF Studio (accounts, writing, review, moderation, admin) | http://localhost:3002 |
| iPhone app preview | http://localhost:3001/app-preview |
| Launch film | `videos/psf-launch/renders/psf-launch.mp4` |
| Test logins for every role | `backend/dev-accounts.local.md` — git-ignored and readable only by you; passwords are random |

## ✅ Done

### Website (frontend)

- **Navigation** cut from 8 items to 5: Latest · Topics · Atlas · Trackers · Research.
  - Every menu opens a full-width panel on hover, click or keyboard.
  - The Topics panel shows all four topics side by side, each with its sections and article counts.
- **Defence** now includes **Cyber & Information** as a domain.
- **Atlas:**
  - The flat map was replaced by a **3D globe** you can drag to rotate, scroll to zoom and double-click to dive into. It spins slowly when idle.
  - Buttons fly the globe to six regions.
  - **17 flashpoints** are drawn as true circles on the sphere and rated Active conflict, High tension or Watch.
  - Clicking a flashpoint opens its timeline and "why it matters for Pakistan", and draws links to related PSF stories.
  - Statuses are read from the database, so editors update them in the Studio.
- **Research section**, redesigned from a written plan (`docs/research-hub-plan.md`):
  - **Hub:** search, current-issue cover, featured paper, browse by area, series, open calls.
  - **Library:** filters and sort, saved in the URL so results can be shared.
  - **Paper reader:**
    - contents with reading progress
    - text-size control
    - key findings up front
    - citations in APA, Chicago, Harvard, BibTeX or RIS, copied or downloaded
    - versions and corrections
    - related research
  - **Other pages:** calls for papers, author guidelines (the six-stage review process), scholars directory with profiles, and "My library" with BibTeX/RIS export.
- **Signed-in state** shows in the header ("My account"). Every article has a **"Report a problem"** form that feeds the moderation queue.
- **Moderation reaches the site instantly:** hiding or deleting a post removes it from the website at once, through cache revalidation.
- **"Demo" labels removed** everywhere. Preview people use invented institutions (no real universities), and fictional ORCID iDs were removed.
- **Production build:** passes with 0 errors.

### Backend

- **PostgreSQL 17**, in one database with two database roles:
  - the API's role can only read and write rows, never change the schema
  - the audit log is append-only: the database itself refuses UPDATE and DELETE on it (tested)
- **Accounts:**
  - sign-up, sign-in and sign-out
  - email verification
  - forgotten-password and reset
  - change password, which signs out every other device
  - two-factor sign-in with an authenticator app, including a QR code
  - list of signed-in devices with sign-out
- **Security measures:**
  - argon2id password hashing and common-password checks
  - 256-bit session tokens stored only as hashes, in HttpOnly SameSite cookies
  - short sessions for staff
  - origin checks against cross-site request forgery
  - rate limits and progressive account lockout (tested)
  - 2FA secrets encrypted at rest
  - least-privilege database role
  - full audit trail
- **Roles:** reader, contributor, reviewer, editor, moderator, admin and super admin.
  - Permissions are checked on every endpoint.
  - Staff can never act on an account of equal or higher rank (tested).
  - Super admin can only be granted from the command line.
- **Editorial workflow:** submit → editor desk check → invite reviewers → double-blind review → request revisions → resubmit (each version is kept) → recommend → final approval by a moderator or admin (never the handling editor) → publish as a website article.
  - Reviewers never see the author, and authors never see reviewers (tested).
- **Moderation:**
  - posts can be hidden while under review, restored, archived or deleted; super admins can permanently erase Studio-created posts
  - metadata can be edited
  - reader reports go to a queue
  - contributor and reviewer applications can be approved or declined
  - accounts can be suspended (for a set number of days), banned, reactivated, signed out everywhere or deleted (anonymised if the person has authored work)
  - the audit log is browsable
- **The scraper is untouched.** The archive stays in `articles/`. New scraped posts appear automatically and can be moderated.

### Studio

Every page now runs on real data:
- dashboard with live counts
- my submissions, the submission editor and the revision flow
- reviewer queue and review form
- editor pipeline board and decision page
- final approval
- content moderation, reports and applications
- users and roles, plus each user's detail page
- audit log
- Atlas flashpoint editor
- account and security

**Tested in the browser:**
- sign-up → email confirmation
- moderator hides an article → it disappears from the site → restored
- editor invites a reviewer and sends to review
- revision cycle with versioning
- reviewer accepts an invitation

### Preview content

The seed creates:
- 30 accounts across every role, including one suspended and one banned
- 14 submissions in every stage, with reviews
- 3 published Studio articles
- 6 applications and 5 reports
- 40 newsletter sign-ups
- 17 flashpoints

All people and institutions are invented. Body text is careful, general analysis with no invented statistics.

### iPhone app preview

At `/app-preview`, an interactive app inside an iPhone frame:
- **Today:** lead story, flashpoint chips, live trackers, latest articles
- **Atlas:** globe card, severity filter, flashpoint detail with Follow
- **Research:** papers with key findings and save-offline
- **You:** what you follow, what you've saved, alert switches
- **Article reader:** pulls the real article text from the API

It uses the same data and API as the website.

### Launch film (about 92 seconds, 1920×1080)

- **Script** (`videos/psf-launch/SCRIPT.md`). The hook is "Every day, the world moves… Pakistan needs to understand — not just what happened, but why it matters." It then moves through reading, the Atlas, research, publishing and peer review, trust, the mobile app, who it's for, and the call to action.
- **Built from real screens** of the website, the signed-in Studio and the app.
- **Sound:** narration in a local voice, a locally composed music bed and 14 sound effects.
- **Checks:** passed with 0 errors, and all text passed WCAG AA contrast.

## ⚠️ Not done, or partial

- **Trackers, the knowledge base and OSINT reports** are still static files, not editable in the Studio yet. Standalone news posts written directly by editors, outside the submission workflow, aren't built either.
- **Reader "saved" library:** the backend endpoint exists (`/v1/me/saved`), but the website still saves in the browser only.
- **No automated test suite yet.** Everything was tested by hand with curl and in the browser.
- **Lighthouse** scores weren't re-run after the redesigns.
- **The app is an HTML prototype**, not a native iOS/Android build.
- **Film audio:** the voice comes from a free local engine and the music was generated locally. Both are clean but not studio quality.

## 🤝 Needs you

1. **Email delivery** (Resend, SES or SMTP). Messages are queued in the `email_outbox` table; in development they're printed in the backend log. Verification, reset, review invitations and decisions all depend on it.
2. **Domain, hosting, TLS and a managed Postgres with backups.** Set real secrets in production and `ALLOW_INDEXING=true` only on the final domain.
   - In production, put the API behind a proxy that sets `X-Forwarded-For`; rate limits read it.
3. **Your first real super admin:** `pnpm --dir backend db:create-admin you@domain "Your Name"`. Then turn on two-factor sign-in.
4. **Approve or replace the preview content and flashpoint statuses.** People, papers, the 3 Studio articles and the institutions are fictional and **must be replaced before public launch**. Flashpoint statuses are based on knowledge up to early 2026; editors should review them.
5. **Better voice and music for the film:** `npx hyperframes auth login` (HeyGen) or a human voice-over. I can re-render in minutes.
6. **Crossref (DOIs) and ORCID sign-in** for PSF Research.

## Decisions I made for you

| Decision | Why |
|---|---|
| PostgreSQL rather than MongoDB | The data is relational and needs integrity |
| One database with two roles | Simpler backups, migrations and transactions; the split that matters is privilege |
| The scraped archive stays as files, with editorial state in the database | Keeps the scraper's pipeline untouched |
| Signing in happens in the Studio, for every role including readers | One account system |
| The film is 16:9 | Your saved default was 9:16, but desktop screens would be unreadable in vertical |

### Side effect

The video tool recorded 16:9 and YouTube as your new default preferences. Your saved default had been 9:16 vertical for Instagram Reels; the next video will start from 16:9 unless you change it.

### Software I installed

- PostgreSQL 17, in Docker
- Python 3.11 with the Kokoro voice engine, at `~/.cache/psf-tts-venv`
- FFmpeg from npm (`ffmpeg-static`), linked in `~/.local/bin`

Disk space on this Mac is low (about 3 GB free).
