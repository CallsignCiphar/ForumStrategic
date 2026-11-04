# PSF backend architecture

## Decisions at a glance

| Question | Decision | Why |
|---|---|---|
| Database | **PostgreSQL 17** | PSF's data is relational (see below), so it needs integrity and transactions. Postgres also gives JSONB for flexible content and built-in full-text search. |
| How many databases | **One database** (`psf`), with two DB roles | One source of truth keeps backups, migrations and transactions simple. The split that matters is privilege: `psf_owner` runs migrations and `psf_app` (used by the API) can only read and write rows, never alter tables. |
| Not chosen: MongoDB | — | Relations, transactions and constraints would have to be rebuilt by hand. That is a bad trade for a moderated workflow where integrity matters. |
| Later additions | Redis (rate limits, cache) and S3-compatible object storage (uploads, PDFs) | Not needed at current scale. The code isolates both so they can be swapped in. |
| ORM / migrations | **Drizzle ORM** + SQL migrations | Typed queries, readable SQL and no heavy runtime. |
| API | The existing **Next.js backend app** (`/v1/*`) | One API for the website, the Portal and a future mobile app. |
| Auth | Own implementation, no third-party auth service (details below) | Keeps user data in-house and the security model visible. |

### Why PSF's data is relational

Users have roles. Submissions have versions, reviewers and decisions. Posts have authors, topics and moderation states. Every action needs an audit trail.

## How the parts talk

```
 Browser ──► frontend (3001) ──/api/* rewrite──►┐
 Browser ──► portal   (3002) ──/api/* rewrite──►├──► backend API (4000) ──► PostgreSQL (5433)
 Mobile app (later) ──────── Bearer token ─────►┘
```

- Both web apps proxy `/api/*` to the backend. Cookies are therefore first-party: no third-party cookies and no permissive CORS.
- A mobile app would send the same session token as `Authorization: Bearer`.

## Security model

- **Passwords**
  - Hashed with argon2id (memory-hard).
  - Minimum 10 characters; common passwords rejected.
  - The email is never revealed on login failure.
- **Sessions**
  - 256-bit random token, stored only as a SHA-256 hash.
  - Cookie is `HttpOnly; Secure (in production); SameSite=Lax`, with `__Host-` prefix in production.
  - Expiry is 30 days for readers and 12 hours for staff, with idle timeout.
  - All sessions are revoked on password change, role change or suspension.
- **CSRF**: requests that change state must carry an allow-listed `Origin`, plus `SameSite`.
- **Brute force**
  - Login, signup and reset are rate-limited per IP and per account.
  - Accounts lock progressively after failures.
- **Authorization**
  - Every endpoint checks a permission (not a role name) on the server.
  - Staff can never act on an account of equal or higher rank.
  - Reviewers see manuscripts anonymised.
- **Audit log**: every staff action is recorded with who, what, target, before/after, IP and time. The log is append-only, and the app DB role cannot update or delete it.
- **Content**: rich text is sanitised on write. Uploads (later) are type-checked and stored outside the web root.
- **Data minimisation**: the IP is kept only in the audit log and sessions. Public profiles are opt-in.
- **Two-factor (TOTP)**: available to all users and required for admin and super-admin when enforcement is switched on.
- **Secrets**: kept in `.env`, never committed. Production needs real `SESSION_SECRET`, DB passwords and TLS.

## Roles and what they control

| Role | Can do |
|---|---|
| **Reader** | Account, saved library, newsletter, report content |
| **Contributor** | Submit and revise papers and articles, see decisions and (anonymised) reviews |
| **Reviewer** | Accept or decline invitations, review anonymised manuscripts, recommend |
| **Editor** | See the whole pipeline, desk-reject, invite reviewers, request revisions, recommend for publication, write and edit posts, manage trackers and the Atlas |
| **Moderator** | Final approval and publishing, put any post under review (hidden) or restore it, soft-delete, handle reports, suspend readers and contributors, approve contributor and reviewer applications |
| **Admin** | Everything above, plus manage users and assign roles up to moderator, ban users, view the audit log |
| **Super admin** | Everything, plus manage admins, permanently delete, and security settings |

### Submission lifecycle

| Stage | Who acts |
|---|---|
| `draft` | Contributor |
| `submitted` | — |
| `desk_review` | Editor |
| `in_review` | Reviewers |
| `revisions_requested` | Contributor resubmits |
| `awaiting_approval` | Editor recommends; moderator or admin approves |
| `approved` → `published` | — |

A submission can also be `rejected` or `withdrawn`.

### Post states

| State | Meaning |
|---|---|
| `draft` | Not public |
| `in_review` | Not public |
| `published` | Public |
| `under_review` | Hidden from the public pending moderation |
| `archived` | — |
| `deleted` | Soft delete; only a super admin can purge |

## What still needs the owner (external services)

- **Email delivery**: verification, password reset and review invitations. Messages are written to an `email_outbox` table now. In development the links are printed in the server log. Connect Resend, SES or SMTP later.
- **Production**: domain and DNS, TLS, hosting, a managed Postgres with backups.
- **DOIs and Google Scholar**: Crossref registration.
- **Object storage**: S3 or R2 for uploads.

November staff XLSX jobs (local, staging release pending): request adapters call the unchanged current-permission directory/log projections, encrypt a bounded snapshot, and enqueue admin_export_jobs. The admin_exports worker checks the original requesting session and exact current permission/security revision before fixed-OOXML generation and final commit. Private same-account downloads repeat those checks; files are encrypted in the database under the existing export pattern, never the public media service. Ready files expire after24h; worker cleanup removes expired context and90-day request metadata. CSV compatibility for other tables is retained. See docs/platform-november-2026/EXPORT-CONTRACT.md and actual API/migration/native receipts.
