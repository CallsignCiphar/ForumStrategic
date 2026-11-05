# PSF Platform: Backend Schema

Pakistan Strategic Forum | forumstrategic.com

| Item | Value |
| --- | --- |
| Document | Complete backend data schema (v2, after the November 2026 review round) |
| Version | 2.0 |
| Date | 2 Nov 2026 |
| Prepared by | Sadiq, Project Management Lead |
| Audience | Backend developers validating and updating the existing backend |
| Stack assumed | PostgreSQL + Prisma ORM, Next.js route handlers / server actions, Cloudflare R2, Resend |
| Companion docs | `docs/USER-FLOWS.md` (features and user flows), `docs/CHANGES-REVIEW-2026-11.md` (what changed and why) |

> How to use this document: compare each model below with the current backend. Every item marked **NEW** or **CHANGED** is something the current backend is expected not to have yet. Section 14 lists them all in one place as a migration checklist.

---

## Contents

1. Conventions that apply to every table
2. Platform settings and feature flags (research module switch)
3. Identity, roles and access (RBAC)
4. Applications and sign-up
5. Taxonomy
6. Content: articles, reports, research, newsroom
7. Research review (two reviewers)
8. Gallery
9. Engagement, sharing and media
10. Featured slots and ads
11. Inbox, email and notifications
12. CMS: pages, navigation, section images, collaborators
13. ID cards, activity logs, exports and analytics
14. Migration checklist (everything new or changed)
15. Indicative API surface for the new features

---

## 1. Conventions that apply to every table

| Rule | Detail |
| --- | --- |
| Primary keys | `id String @id @default(cuid())` unless stated |
| Timestamps | `createdAt`, `updatedAt` on every table, stored UTC (`timestamptz`), shown in PKT (Asia/Karachi) |
| **Soft delete (CHANGED)** | Every user-generated record carries `deletedAt DateTime?` and `deletedById String?`. Soft-deleted rows are hidden from the public site and from owners, visible to admins under a Deleted tab, and restorable |
| **Hard delete (NEW rule)** | Admins with `*.hard_delete` permission can permanently delete content, photos, campaigns and pages. **Users can never be hard deleted** (only soft deleted). A hard delete writes an `ActivityLog` row (with a JSON snapshot of the title and owner) before the row is removed; files are removed from R2 |
| **Active flag (NEW)** | Content and photos carry `isActive Boolean @default(true)`. Inactive items are hidden from the public site but keep their status. Reactivation by an owner sets `status = PENDING_REACTIVATION` and needs admin approval; reactivation by an admin is immediate |
| Audit | Every state-changing write records an `ActivityLog` row (section 13) |
| IP capture | Every public form submission, sign-up, sign-in and content submission stores `ip`, `ipCountry`, `ipCity`, `userAgent` |
| Files | Stored in R2; database keeps `FileAsset` rows. Private files (ID cards, manuscripts before publication, ethics letters) live in the private bucket and are served via 10-minute signed URLs |

### Shared enums

```prisma
enum ContentStatus {
  DRAFT
  IN_REVIEW
  CHANGES_REQUESTED
  SCHEDULED
  PUBLISHED
  PENDING_REACTIVATION   // NEW: owner reactivated an inactive item; waits for admin approval
  UNPUBLISHED
  REJECTED
  REMOVED_BAN
}

enum ActorType { USER VISITOR SYSTEM }
```

`deletedAt` and `isActive` are separate from `status`, so a published item can be inactive (hidden) and still remember it was published.

---

## 2. Platform settings and feature flags

### 2.1 `Setting` (CHANGED)

Key/value store for everything admins configure. Values are JSON.

```prisma
model Setting {
  key         String   @id                 // e.g. "modules.research.enabled"
  value       Json
  locked      Boolean  @default(false)     // NEW: locked settings cannot be changed from the UI
  updatedById String?
  updatedAt   DateTime @updatedAt
}
```

Required keys:

| Key | Type | Default | Notes |
| --- | --- | --- | --- |
| `modules.research.enabled` | boolean | `false` at launch | **NEW.** Master switch for the research module (see 2.2) |
| `general.orgName` | string | Pakistan Strategic Forum | **Locked** |
| `general.domain` | string | forumstrategic.com | **Locked** |
| `general.timezone` | string | Asia/Karachi | **Locked** |
| `general.dateFormat` | string | `16 Oct 2026` | **Locked** |
| `email.senderName`, `email.senderAddress` | string | PSF / no-reply@forumstrategic.com | **Locked** (email cannot be changed from the UI) |
| `security.trustedDeviceDays` | int (0, 1 or 2) | 2 | **NEW.** Days a device that passed 2FA can skip the code |
| `security.require2faStaff`, `security.require2faReviewers` | boolean | true | |
| `security.newDeviceAlert` | boolean | true | **NEW** |
| `gallery.monthlyUploadLimit` | int | 10 | **NEW** (replaces the daily limit). Adjustable 1 to 200 |
| `gallery.maxFileMb` | int | 10 | **Locked** |
| `maintenance.enabled` | boolean | false | Changing it needs Super Admin + password + fresh TOTP (section 3.6) |
| `cms.cookieBanner` | boolean | true | |

### 2.2 Research module switch (NEW)

When `modules.research.enabled = false` the backend must:

| Area | Behaviour |
| --- | --- |
| Public routes | `/research/**`, `/policies/peer-review` return **404** |
| Public APIs | Search, home, topic, author, Global Watch and sitemap queries exclude `type = RESEARCH` |
| Sign-up | `track = RESEARCH` is rejected (`404` / `FEATURE_DISABLED`) |
| Sign-in | Users whose only role is Research Writer or Reviewer can sign in to Account and Profile only |
| Portal APIs | `/api/portal/research/**` and `/api/portal/reviews/**` return 404 |
| Admin | Admin research screens stay available (data is kept), labelled "Research (off)" |
| Data | Nothing is deleted. Turning the module on restores everything |
| Caching | Toggling revalidates every public page (`revalidateTag("site")`) and the sitemap |

The front end reads this flag on every request (prototype: cookie `psf_research`; production: `GET /api/settings/public` cached for 60 s).

### 2.3 `Integration` (NEW)

```prisma
model Integration {
  id           String   @id @default(cuid())
  kind         IntegrationKind  @unique
  config       Json              // non-secret fields (channel ID, measurement ID, zone ID, list ID, provider)
  secretCipher Bytes?            // AES-GCM encrypted secrets (API keys, tokens); never returned to the client
  connected    Boolean  @default(false)
  lastTestedAt DateTime?
  lastError    String?
  updatedById  String?
  updatedAt    DateTime @updatedAt
}
enum IntegrationKind { YOUTUBE GOOGLE_ANALYTICS CLOUDFLARE NEWSLETTER }
```

| Kind | Config fields | Secret fields | Used by |
| --- | --- | --- | --- |
| YOUTUBE | `channelId` | `apiKey` | Videos page, home Videos (sync every 6 h) |
| GOOGLE_ANALYTICS | `measurementId` | none | Loaded only after analytics consent |
| CLOUDFLARE | `zoneId`, `turnstileSiteKey` | `apiToken`, `turnstileSecret` | Cache purge, Turnstile, firewall |
| NEWSLETTER | `provider` (Mailchimp, Brevo, other), `listId` | `apiKey` | Newsletter sign-up |

---

## 3. Identity, roles and access (RBAC)

### 3.1 `User` (CHANGED)

```prisma
model User {
  id              String     @id @default(cuid())
  email           String     @unique            // lower-case; only an admin can change it (NEW rule)
  emailVerifiedAt DateTime?
  passwordHash    String                         // argon2id
  status          UserStatus @default(APPLICATION_DRAFT)
  firstName       String
  lastName        String
  username        String     @unique
  lastActiveAt    DateTime?
  deletedAt       DateTime?                      // soft delete only; users are never hard deleted
  deletedById     String?
  deleteReason    String?
  profile         UserProfile?
  roles           UserRole[]
  sessions        Session[]
  trustedDevices  TrustedDevice[]                // NEW
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt
}

enum UserStatus { PENDING_SIGNUP APPLICATION_DRAFT PENDING RETURNED INVITED ACTIVE DEACTIVATED BANNED PERMANENTLY_REJECTED WITHDRAWN }
```

Rules:
- **Users cannot change their own email.** `PATCH /api/me/email` is removed. Admin endpoint `POST /api/admin/users/:id/email` changes it, emails old and new addresses, logs the change with a reason.
- **Users cannot delete their account.** They can deactivate it (`status = DEACTIVATED`). Only admins can soft delete (`deletedAt`), never hard delete.

### 3.2 `UserProfile` (CHANGED)

```prisma
model UserProfile {
  userId          String  @id
  displayName     String?
  title           String?          // Ms, Mr, Dr, Prof
  designation     String?          // CHANGED: optional for writers and photographers; required for researchers
  affiliationType Affiliation?     // NEW: INDEPENDENT or INSTITUTION (writers)
  institution     String?          // required when affiliationType = INSTITUTION, and always for researchers
  department      String?
  programme       String?
  shortBio        String?          // 160
  fullBio         String?          // 1500
  expertise       String[]         // topic/subtopic ids, 1 to 5
  avatarId        String?          // FileAsset, optional everywhere
  coverId         String?          // NEW: profile cover photo, 1600 x 400 (4:1), optional
  showEmail       Boolean @default(false)
  links           ProfileLink[]    // NEW: replaces separate orcid/scholar/linkedin/x columns
}
enum Affiliation { INDEPENDENT INSTITUTION }

model ProfileLink {                 // NEW
  id       String @id @default(cuid())
  userId   String
  platform LinkPlatform
  url      String
  order    Int
}
enum LinkPlatform { GOOGLE_SCHOLAR LINKEDIN X INSTAGRAM FACEBOOK YOUTUBE OTHER }
```

Removed: `orcid` (ORCID is no longer collected anywhere), `city` for photographers.

### 3.3 Roles and permissions

```prisma
model Role {
  id          String  @id @default(cuid())
  name        String  @unique
  description String?
  system      Boolean @default(false)
  colour      String?
  permissions RolePermission[]
  users       UserRole[]
}
model Permission { key String @id  group String  description String }
model RolePermission { roleId String  permissionKey String  @@id([roleId, permissionKey]) }
model UserRole { userId String  roleId String  grantedById String?  grantedAt DateTime @default(now())  @@id([userId, roleId]) }
```

System roles: Super Admin, Admin, Editor, Article Writer, Research Writer, **Reviewer (academic)**, **Reviewer (PSF)**, Expert, Photographer.

Permission changes in this round:

| Permission | Change |
| --- | --- |
| `roles.view`, `roles.manage` | **Super Admin only.** No other role may hold them (enforced server-side) |
| `articles.hard_delete`, `reports.hard_delete`, `research.hard_delete`, `gallery.hard_delete`, `newsroom.hard_delete`, `ads.hard_delete`, `cms.hard_delete` | **NEW** |
| `*.deactivate` (articles, reports, research, gallery, newsroom, ads, cms pages) | **NEW** |
| `users.change_email` | **NEW** (admins) |
| `users.soft_delete` | **NEW**. There is no `users.hard_delete` |
| `settings.modules` | **NEW**. Toggle research module (Super Admin by default) |
| `settings.maintenance` | Super Admin only, plus re-authentication |
| `logs.view`, `logs.export` | Unchanged (Super Admin by default) |

### 3.4 Sessions and trusted devices (NEW)

```prisma
model Session {
  id         String   @id @default(cuid())
  userId     String
  ip         String
  userAgent  String
  createdAt  DateTime @default(now())
  lastSeenAt DateTime
  expiresAt  DateTime
  revokedAt  DateTime?
}

model TrustedDevice {               // NEW
  id            String   @id @default(cuid())
  userId        String
  deviceHash    String             // hash of a random device cookie + user agent family
  label         String             // "Chrome on Windows"
  ip            String
  trustedUntil  DateTime           // now + security.trustedDeviceDays
  createdAt     DateTime @default(now())
  revokedAt     DateTime?
  @@index([userId, deviceHash])
}
```

Rule: an admin signing in on a device with a valid `TrustedDevice` row skips the TOTP step until `trustedUntil`. A new device always needs TOTP and triggers the new-device email.

### 3.5 Two-factor

`TwoFactor { userId, secretCipher, enabledAt, backupCodes BackupCode[] }`, unchanged.

### 3.6 Re-authentication for sensitive actions (NEW)

`POST /api/admin/reauth { password, totp }` returns a 5-minute `reauthToken`. Required for: maintenance mode on/off, hard deletes of more than one item, changing `security.*` settings.

---

## 4. Applications and sign-up

### 4.1 Tracks

```prisma
enum Track { ARTICLE RESEARCH PHOTOGRAPHER }   // RESEARCH accepted only while the research module is on
```

### 4.2 `PendingSignup` (unchanged): email, passwordHash, step-1 payload, OTP hash, expiry 24 h.

### 4.3 `Application` (CHANGED)

```prisma
model Application {
  id              String   @id @default(cuid())
  ref             String   @unique          // APP-2026-0318
  userId          String
  track           Track
  status          ApplicationStatus @default(PENDING)
  attempt         Int      @default(1)

  // Step 1 (all tracks)
  expertise       String[]                  // writers and researchers
  affiliationType Affiliation?              // NEW, writers
  institution     String?                   // writers: required if INSTITUTION; researchers: required
  designation     String?                   // writers/photographers optional; researchers required

  // Step 3: article writer
  aboutYou        String?                   // required, 100 to 1500
  publicationLinks String[]                 // optional, up to 3
  socialProfile   String?                   // optional
  // writingSample REMOVED

  // Step 3: research writer
  department      String?
  programme       String?                   // required
  graduationStatus GraduationStatus?        // required
  graduationYear  Int?                      // see rules below
  rollNumber      String?                   // see rules below
  idCardFileId    String?                   // CHANGED: required for researchers
  profileLinks    String[]                  // Google Scholar, LinkedIn or profile URL, up to 3
  researchInterests String?                 // required
  whyJoin         String?                   // required
  previousPublications String?
  // orcid REMOVED

  // Step 3: photographer
  socialLinks     Json?                     // [{platform, url}], at least 1, up to 4
  declarations    Json?                     // NEW: the four transparency declarations with timestamps

  // Context
  ip              String
  ipCountry       String?
  userAgent       String
  submittedAt     DateTime @default(now())
  decidedAt       DateTime?
  decidedById     String?
  decisionNote    String?
  infoRequests    ApplicationInfoRequest[]
}

enum ApplicationStatus { PENDING INFO_REQUESTED RETURNED APPROVED REJECTED PERMANENTLY_REJECTED WITHDRAWN }
enum GraduationStatus { ENROLLED GRADUATED NOT_APPLICABLE }

model ApplicationInfoRequest {
  id            String   @id @default(cuid())
  applicationId String
  message       String
  askedById     String
  askedAt       DateTime @default(now())
  reply         String?
  replyFileId   String?
  repliedAt     DateTime?
}
```

Graduation validation (server-side):

| `graduationStatus` | `graduationYear` | `rollNumber` |
| --- | --- | --- |
| ENROLLED | Required, current year or later (stored as expected year) | Required |
| GRADUATED | Required, current year or earlier | Optional |
| NOT_APPLICABLE | Must be null | Must be null |

Photographer `declarations` JSON:

```json
{ "ownWork": "2026-11-02T10:12:00Z", "noSensitiveContent": "...", "licenceToPublish": "...", "contributorAgreement": "..." }
```

### 4.4 Required-field rule (platform-wide)

The API validation schema is the source of truth for "required". The front end shows a red star only on fields the API requires and never blocks on optional ones. Keep both in step (export the Zod schemas to the front end).

---

## 5. Taxonomy

### 5.1 `Category` (CHANGED)

```prisma
model Category {
  id            String       @id @default(cuid())
  type          CategoryType
  parentId      String?                     // subtopic -> topic
  name          String
  slug          String
  description   String?                     // REQUIRED for TOPIC (max 280)
  heroImageId   String?                     // REQUIRED for TOPIC (2400 x 1000)
  iconId        String?                     // REQUIRED for TOPIC and SUBTOPIC (96 x 96)
  order         Int          @default(0)
  active        Boolean      @default(true)
  showInNav     Boolean      @default(true)
  showOnHome    Boolean      @default(true) // quick-access strip and Explore by topic
  seoTitle      String?
  seoDescription String?
  @@unique([type, parentId, slug])
}
enum CategoryType { TOPIC SUBTOPIC REPORT_CATEGORY RESEARCH_CATEGORY GALLERY_CATEGORY CONTENT_LABEL }
```

Rules:
- A topic is published to the site only when `description`, `heroImageId` and `iconId` are set. Creating one automatically adds it to the Topics menu, Topics page, home strip, footer, editor dropdowns, filters and featured slots.
- `CONTENT_LABEL` (**NEW** as a managed list) seeds: Analysis, Explainer, Opinion, Commentary, Interview, Investigation, Profile, Book review, News analysis, Case study, Event report, OSINT brief, Fact check, Q&A.
- `REPORT_CATEGORY` seeds: Special Reports, Conference, Policy brief, Roundtable, Seminar. **"Annual Outlook" is removed** (migrate existing items to Special Reports).

### 5.2 `Tag`, `Region`, `Country`, `City`: unchanged.

---

## 6. Content

### 6.1 `ContentItem` (CHANGED)

```prisma
model ContentItem {
  id             String        @id @default(cuid())
  ref            String        @unique      // ART-2026-00123, RPT-..., RES-..., NEW-...
  type           ContentType
  status         ContentStatus @default(DRAFT)
  isActive       Boolean       @default(true)    // NEW
  deactivatedAt  DateTime?                       // NEW
  deactivatedById String?                        // NEW
  deletedAt      DateTime?
  deletedById    String?
  title          String
  standfirst     String
  slug           String
  body           Json                            // TipTap JSON
  labelId        String?                         // CONTENT_LABEL category
  topicId        String
  subtopicId     String?
  keyTakeaways   String[]                        // CHANGED: optional (0 to 5)
  sources        Json?                           // CHANGED: optional
  cardImageId    String                          // 1200 x 800 (3:2), required
  coverImageId   String                          // 1920 x 1080 (16:9), required
  coverCaption   String
  coverCredit    String?                         // CHANGED: optional
  coverAlt       String                          // CHANGED: required
  cardAlt        String                          // required
  seoTitle       String?                         // CHANGED: optional, defaults to title
  seoDescription String?                         // CHANGED: optional, defaults to standfirst
  shareImageId   String?                         // optional override for the generated share card
  noteToEditors  String?
  declaredOriginalAt DateTime?
  // conflictOfInterest REMOVED for articles and reports (kept for research, see 6.3)
  publishedAt    DateTime?
  scheduledFor   DateTime?
  submittedIp    String?
  submittedUserAgent String?
  createdById    String
  authors        ContentAuthor[]
  locations      ContentLocation[]
  tags           ContentTag[]
  versions       ContentVersion[]
  readCount      Int           @default(0)
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
}
enum ContentType { ARTICLE REPORT RESEARCH NEWS }
```

### 6.2 Co-authors (CHANGED: no invite step)

```prisma
model ContentAuthor {
  contentId   String
  userId      String
  order       Int
  isLead      Boolean  @default(false)
  addedById   String
  addedAt     DateTime @default(now())
  notifiedAt  DateTime?            // email sent at the moment of adding
  @@id([contentId, userId])
}
```

`ContentAuthor.status` (invited / accepted / declined) and the co-author invitation flow are **removed**. Adding a co-author (an approved contributor, found by name) adds them immediately and sends an informational email. Removing one also emails them. Limit: 4 for articles and reports, 6 for research.

### 6.3 Type-specific details

```prisma
model ReportDetails {
  contentId      String @id
  categoryId     String              // REPORT_CATEGORY
  pdfFileId      String              // up to 20 MB
  pages          Int?
  eventDate      DateTime?
  eventCity      String?
  venue          String?             // optional
  partners       String?             // optional
  reportNumber   String?             // assigned at publication
}

model ResearchDetails {               // CHANGED
  contentId          String @id
  paperType          PaperType
  categoryId         String           // RESEARCH_CATEGORY
  abstract           String
  keywords           String[]
  manuscriptFileId   String           // CHANGED: max 10 MB, no anonymisation requirement
  // titlePageFileId REMOVED (review is no longer double-blind)
  supplementaryIds   String[]         // each max 10 MB, up to 5
  coverLetter        String?
  fundingStatement   String?
  conflictOfInterest String?
  humanParticipants  Boolean @default(false)   // NEW
  ethicsLetterFileId String?                   // NEW: required when humanParticipants = true (max 10 MB, private)
  round              Int     @default(1)
  doi                String?
  volume             String?
  issue              String?
}
enum PaperType { ORIGINAL_RESEARCH REVIEW_ARTICLE POLICY_PAPER CASE_STUDY }

model NewsDetails { contentId String @id  type String  breaking Boolean  pinned Boolean  expiresAt DateTime?  sourceName String?  sourceUrl String? }
```

File-size rule: every research upload (manuscript, supplementary, ethics letter, revision files) is capped at **10 MB** server-side.

### 6.4 `ContentVersion`, `EditorialComment`, `Correction`, `UpdateRequest`: unchanged.

---

## 7. Research review (CHANGED: two reviewers, not double-blind)

```prisma
model ReviewAssignment {
  id           String   @id @default(cuid())
  contentId    String
  reviewerId   String
  slot         ReviewerSlot         // NEW: R1_ACADEMIC or R2_PSF
  round        Int
  status       AssignmentStatus @default(INVITED)
  invitedAt    DateTime @default(now())
  respondedAt  DateTime?
  declineReason String?
  suggestedReviewer String?
  submittedAt  DateTime?
  recommendation Recommendation?
  scores       Json?
  commentsToAuthor String?
  confidentialToEditor String?
  annotatedFileId String?
  @@unique([contentId, round, slot])
}
enum ReviewerSlot { R1_ACADEMIC R2_PSF }
enum AssignmentStatus { INVITED ACCEPTED DECLINED SUBMITTED CANCELLED }
enum Recommendation { ACCEPT MINOR_REVISIONS MAJOR_REVISIONS REJECT }
```

Rules:
- Every paper gets exactly two reviewers per round: **Reviewer 1 = academic** (professor or senior researcher, role "Reviewer (academic)") and **Reviewer 2 = PSF** (role "Reviewer (PSF)").
- Not double-blind: reviewers can see the author's name and institution. Authors see comments labelled "Reviewer 1 (academic)" and "Reviewer 2 (PSF)", **never reviewer names**.
- The "due soon" flag is removed from the reviewer view. Due dates stay in the data for admin reminders.

### 7.1 Revisions (CHANGED)

```prisma
model RevisionSubmission {
  id               String   @id @default(cuid())
  contentId        String
  round            Int
  responseText     String          // NEW: required written response to reviewers
  manuscriptFileId String?         // CHANGED: optional
  supportingFileIds String[]       // optional, each max 10 MB
  noteToEditor     String?
  submittedAt      DateTime @default(now())
}
```

---

## 8. Gallery

```prisma
model Photo {
  id            String   @id @default(cuid())
  ref           String   @unique          // GAL-2026-00231
  photographerId String
  categoryId    String                    // GALLERY_CATEGORY
  title         String
  slug          String   @unique
  location      String?
  takenAt       DateTime?
  tags          String[]
  originalFileId String                   // max 10 MB (locked)
  publishedFileId String?                 // framed 2048 px
  width         Int
  height        Int
  alt           String
  metaTitle     String?
  metaDescription String?
  status        ContentStatus @default(IN_REVIEW)
  isActive      Boolean  @default(true)   // NEW
  deletedAt     DateTime?
  views         Int      @default(0)      // kept on the public page
  downloads     Int      @default(0)
  declarations  Json                      // the transparency declarations, per upload
  submittedIp   String
  createdAt     DateTime @default(now())
}

model UploadQuota {                       // NEW: monthly limit
  userId    String
  month     String                        // "2026-11" (PKT)
  used      Int      @default(0)
  @@id([userId, month])
}
```

Upload check: reject when `UploadQuota.used >= setting gallery.monthlyUploadLimit` for the current PKT month, or when the file exceeds 10 MB. Soft-deleted photos still count toward the month they were uploaded.

---

## 9. Engagement, sharing and media

### 9.1 Share cards (CHANGED)

No new tables. Requirements:
- Every shareable page (article, report, research, newsroom post, photo, author, photographer, guide) outputs `og:title`, `og:description`, `og:image` (absolute URL, 1200 x 630, under 300 KB), `og:type`, `og:url`, `twitter:card = summary_large_image`.
- `og:image` is the generated card `GET /og?title=&label=&meta=` (edge function), or the photo itself for gallery items, or `shareImageId` when set.
- Share targets: **WhatsApp, X, Facebook, copy link, native share sheet** on mobile. **LinkedIn and Telegram removed.**
- Outbound share links append `utm_source=<target>&utm_medium=share`.

### 9.2 `Video` (CHANGED)

```prisma
model Video { id String @id  youtubeId String @unique  title String  description String?  publishedAt DateTime  duration String  thumbnailUrl String  pinned Boolean @default(false)  hidden Boolean @default(false) }
```

Video categories/filters are removed from the public page; the list is newest first with pinned videos on top.

### 9.3 `FileAsset`

```prisma
model FileAsset { id String @id  bucket Bucket  key String  mime String  bytes Int  width Int?  height Int?  alt String?  credit String?  uploadedById String  createdAt DateTime @default(now()) }
enum Bucket { PUBLIC PRIVATE }
```

---

## 10. Featured slots and ads

### 10.1 Featured (CHANGED)

`FeaturedSlot` and `FeaturedPlacement` unchanged in shape. Slot registry after this round:

| Slot key | Positions | Notes |
| --- | --- | --- |
| `home_hero_lead` | 1 | |
| `home_top_stories` | 4 | |
| `home_latest_featured` | 4 | |
| `home_reports_featured` | 1 | |
| `home_research_featured` | 3 | Hidden while research is off |
| `gallery_featured_photo` | 1 | **NEW**: gallery page and home photographers' arena |
| `topic_featured:<topic>` | 1 | Also feeds the Topics mega menu |
| `subtopic_featured:<subtopic>` | 1 | |
| `reports_hub_featured` | 1 | |
| ~~`editors_picks`~~ | | **REMOVED** |
| ~~`home_most_read`~~ | | **REMOVED** (home "Most read" section removed) |

### 10.2 Ads (CHANGED)

```prisma
model CampaignPlacement {
  id          String   @id @default(cuid())
  campaignId  String
  slotKey     String
  startsAt    DateTime
  endsAt      DateTime
  topicScope  TopicScope @default(ALL)   // NEW
  topicIds    String[]                    // NEW: topics or subtopics when topicScope = CHOSEN
  status      PlacementStatus
  isActive    Boolean  @default(true)
  deletedAt   DateTime?
}
enum TopicScope { ALL CHOSEN }
```

Choosing a topic includes all its subtopics. Ad serving on topic and article pages filters by `topicScope`.

### 10.3 Advertising enquiry (CHANGED, stored as `InboxMessage` source ADVERTISE)

Fields: firstName, lastName, workEmail, phone, company, industry (free text), message are **required**; website **optional**. Removed: campaign start, duration, placements of interest, media-kit request.

---

## 11. Inbox, email and notifications

### 11.1 `InboxMessage` (CHANGED)

```prisma
model InboxMessage {
  id          String   @id @default(cuid())
  ref         String   @unique         // CON-2026-0210, COR-..., ADV-..., CPY-...
  source      InboxSource
  fromName    String
  fromEmail   String
  subject     String
  fields      Json                     // everything submitted, exactly as entered
  pageUrl     String
  ip          String                   // NEW: shown to admins
  ipCountry   String?
  ipCity      String?
  userAgent   String
  status      InboxStatus @default(NEW)
  assignedToId String?
  receivedAt  DateTime @default(now())
  replies     InboxReply[]
  notes       InboxNote[]
}
enum InboxSource { CONTACT CORRECTION ADVERTISE COPYRIGHT }
enum InboxStatus { NEW OPEN REPLIED CLOSED SPAM }

model InboxReply {
  id        String   @id @default(cuid())
  messageId String
  body      String
  sentById  String
  sentAt    DateTime @default(now())
  emailMessageId String?               // provider id; conversation continues in email
}
```

Removed: the "log as a correction" shortcut on inbox replies (corrections are added manually on the content item).

### 11.2 Email template (CHANGED)

- One standard template for every email: `emails/psf-general.html` (variables documented in the file). Preview: `/email/template.html`.
- **Email template editing is removed from Settings.** `EmailTemplate` rows keep only `key`, `subject`, `preheader`, `eyebrow`, `heading`, `bodyHtml`, `ctaLabel`, managed in code.
- Sender: no-reply@forumstrategic.com (locked). Inbox replies: editors@forumstrategic.com.

### 11.3 Email triggers changed in this round

| Trigger | Change |
| --- | --- |
| Co-author added / removed | **NEW** informational email (replaces co-author invitation and accept/decline) |
| Admin changed your email | **NEW**, sent to old and new address |
| Sign-in from a new device | **NEW** for staff |
| Reactivation request (owner reactivated an item) | **NEW** admin notification |
| Application received | Copy: "Thank you for submitting your application. Our team will review it and an email will be sent once the decision is made." No "3 to 5 days" |

### 11.4 `Notification`, `NotificationPreference`, `EmailLog`: unchanged.

---

## 12. CMS

### 12.1 `CmsPage` (CHANGED)

```prisma
model CmsPage {
  id          String   @id @default(cuid())
  title       String
  path        String   @unique             // "/about", "/policies/privacy", "/write-for-psf"
  template    PageTemplate
  status      PageStatus @default(DRAFT)
  isActive    Boolean  @default(true)
  showInHeader Boolean @default(false)     // NEW
  showInFooter Boolean @default(false)     // NEW
  seoTitle    String?
  seoDescription String?
  lastPublishedAt DateTime?
  sections    CmsSection[]
  revisions   CmsRevision[]
  deletedAt   DateTime?
}
enum PageTemplate { ABOUT POLICY SECTIONS FORM LANDING }
enum PageStatus { DRAFT PUBLISHED }

model CmsSection {
  id       String @id @default(cuid())
  pageId   String
  type     BlockType
  order    Int
  data     Json                            // typed per block (heading, text, items[], imageId...)
}
enum BlockType { HERO RICH_TEXT IMAGE_TEXT CARDS TIMELINE FAQS COLLABORATORS CTA }
```

- **POLICY** pages: one rich-text body; table of contents from headings; "Last updated" = `lastPublishedAt`.
- **SECTIONS** pages: built from blocks; admins can add, reorder and remove blocks.
- Retired pages: `/where-we-are` (301 to `/contact`), `/publish-with-us` (301 to `/write-for-psf`). Keep a `Redirect` table.

### 12.2 Navigation (NEW structure)

```prisma
model NavItem {
  id        String  @id @default(cuid())
  location  NavLocation                  // HEADER, HEADER_ABOUT_DROPDOWN, FOOTER
  column    String?                      // footer column title
  label     String
  href      String
  order     Int
  visible   Boolean @default(true)
  module    String?                      // "research": hidden while that module is off
  autoSource String?                     // "topics" | "report_categories" | "gallery_categories": children generated from taxonomy
}
enum NavLocation { HEADER HEADER_ABOUT_DROPDOWN FOOTER UTILITY }
```

Seed (header): Topics (auto), Reports (auto), Research (module=research), Global Watch, Gallery (auto), Newsroom, About (dropdown: About us, How to write for us, Editorial policy, Contact, Advertise). Videos: hidden by default.

### 12.3 Section images (NEW)

```prisma
model CmsSectionImage {
  key       String  @id                  // "about.hero", "home.about", "newsroom.hero"...
  page      String                       // "About us"
  section   String                       // "Page hero"
  size      String                       // "2400 x 1200 px"
  ratio     String                       // "2:1"
  imageId   String?                      // null = PSF green texture fallback
  alt       String?
  updatedById String?
  updatedAt DateTime @updatedAt
}
```

Seed keys are listed in `lib/cms.ts`. **No upload size limit on CMS images** (other upload fields keep their limits).

### 12.4 Collaborators (NEW)

```prisma
model Collaborator {
  id        String  @id @default(cuid())
  name      String
  logoId    String                       // SVG or PNG, 480 x 160 (3:1), transparent
  url       String
  order     Int
  visible   Boolean @default(true)
}
```

Shown on the home page and the About page: logos and names only, each linked.

### 12.5 Site content (NEW keys in `CmsSection` for the About page)

PSF story (founded 2012), journey timeline items, focus areas, motto ("Knowledge in service of the nation"), apolitical statement, FAQs. Seeded from `lib/site-content.ts`.

---

## 13. ID cards, activity logs, exports and analytics

### 13.1 `IdCard` (CHANGED)

```prisma
model IdCard {
  id          String   @id @default(cuid())
  cardId      String   @unique             // printed on the card, up to 40 chars
  designation String                       // up to 80 chars
  // holder name, photo, role, expiry REMOVED: the card carries only card ID and designation
  token       String   @unique             // 24 random URL-safe chars, used in /verify/<token>
  active      Boolean  @default(true)
  scans       Int      @default(0)
  lastScannedAt DateTime?
  createdById String
  createdAt   DateTime @default(now())
  // no delete: activate / deactivate only
}
```

Verify page shows: status (Verified / Not active), card ID, designation (active cards only), check time. `noindex, nofollow`.

### 13.2 `ActivityLog` (CHANGED)

```prisma
model ActivityLog {
  id          BigInt   @id @default(autoincrement())   // LOG-0001248
  occurredAt  DateTime @default(now())
  actorId     String?
  actorType   ActorType
  actorName   String                       // NEW: denormalised for fast search and export
  actorRoles  String[]
  action      String                       // "article.deactivated", "settings.modules.research.off"...
  module      String                       // first segment of action
  targetType  String?
  targetId    String?
  targetLabel String?
  url         String?
  method      String?
  ip          String
  country     String?
  city        String?
  userAgent   String
  result      String                       // success / failed
  metadata    Json?                        // before/after diff, reason
  @@index([occurredAt])
  @@index([actorId, occurredAt])
  @@index([module, occurredAt])
}
```

Rules:
- **Kept from day one, no retention purge** (CHANGED from 24 months). Partition by month for performance.
- Search: one query string matched against actorName, action, targetLabel, ip, url (`pg_trgm` index on a generated `search_text` column).
- Filters: user (searchable typeahead over all users), role, module, result, **date range (from/to, PKT)**.
- Export: **Excel (.xlsx)** of every row matching the current filters, all columns.

New actions to log: `content.deactivated`, `content.reactivation_requested`, `content.reactivated`, `content.soft_deleted`, `content.restored`, `content.hard_deleted`, `photo.*` equivalents, `user.soft_deleted`, `user.email_changed`, `settings.module_toggled`, `settings.maintenance_toggled`, `integration.saved`, `integration.disconnected`, `cms.nav_changed`, `cms.section_image_changed`, `collaborator.*`, `id_card.created`, `id_card.activated`, `id_card.deactivated`, `export.users`, `export.logs`, `auth.trusted_device_used`.

### 13.3 Exports (NEW)

```prisma
model ExportJob {
  id          String   @id @default(cuid())
  kind        ExportKind
  filters     Json
  requestedById String
  status      String                      // queued, running, ready, failed
  fileId      String?                     // .xlsx in the private bucket, link valid 24 h
  rowCount    Int?
  createdAt   DateTime @default(now())
}
enum ExportKind { USERS ACTIVITY_LOGS CONTENT ANALYTICS }
```

Users export includes every listed column (name, email, username, roles, status, joined, last active, items, signup country, deleted flag) for the current filters.

### 13.4 Analytics (`Event`, `ReadEvent`, daily aggregates): unchanged.

---

## 14. Migration checklist (everything new or changed)

| # | Area | Change | Type |
| --- | --- | --- | --- |
| 1 | Settings | `modules.research.enabled` + backend gating on every research route and query | NEW |
| 2 | Settings | `locked` column; general and email settings locked | CHANGED |
| 3 | Settings | `security.trustedDeviceDays`, `TrustedDevice` table, skip TOTP on trusted devices | NEW |
| 4 | Settings | `Integration` table: YouTube, Google Analytics, Cloudflare, newsletter | NEW |
| 5 | Settings | Maintenance toggle requires Super Admin + password + TOTP (`/api/admin/reauth`) | CHANGED |
| 6 | All content | `isActive`, `deactivatedAt`, `PENDING_REACTIVATION` status, owner reactivation needs approval | NEW |
| 7 | All content | Hard delete for admins (except users), with log snapshot | NEW |
| 8 | Users | Self email change removed; admin email change endpoint | CHANGED |
| 9 | Users | Self account deletion removed (deactivate only); admin soft delete only | CHANGED |
| 10 | Users | `ProfileLink` table replaces ORCID/Scholar/LinkedIn/X columns; `coverId` | NEW |
| 11 | Sign-up | `affiliationType`; designation optional for writers; institution + designation required for researchers | CHANGED |
| 12 | Sign-up | Writer `writingSample` removed; photographer `city` removed; researcher `orcid` removed | REMOVED |
| 13 | Sign-up | Researcher ID card required; graduation rules | CHANGED |
| 14 | Sign-up | Photographer transparency declarations stored | NEW |
| 15 | Sign-up | Research track rejected while module is off | NEW |
| 16 | Taxonomy | Topic requires description, hero, icon; `CONTENT_LABEL` list; Annual Outlook removed | CHANGED |
| 17 | Content | Key takeaways, sources, cover credit, SEO fields optional; alt text required | CHANGED |
| 18 | Content | Conflict of interest removed from articles and reports | REMOVED |
| 19 | Content | Co-author invite/accept removed; add-and-notify | CHANGED |
| 20 | Research | Two reviewer slots (academic, PSF); not double-blind; title page removed | CHANGED |
| 21 | Research | 10 MB cap on all research files; human participants + ethics letter | NEW |
| 22 | Research | Revision: required text response, optional files | CHANGED |
| 23 | Gallery | Monthly upload quota (default 10), 10 MB locked | CHANGED |
| 24 | Share | OG/Twitter meta on every shareable page; `/og` image; LinkedIn and Telegram removed | CHANGED |
| 25 | Featured | Editor's picks and Most read removed; gallery featured slot added | CHANGED |
| 26 | Ads | Topic targeting on placements; enquiry form fields changed | CHANGED |
| 27 | Inbox | IP stored and shown; email replies; "log as correction" removed | CHANGED |
| 28 | Email | Single standard template; template editing removed | CHANGED |
| 29 | CMS | Page templates POLICY / SECTIONS, header/footer flags, `NavItem`, `CmsSectionImage`, `Collaborator`, no CMS upload size limit | NEW |
| 30 | CMS | Where We Are and Publish With Us retired with 301s | REMOVED |
| 31 | ID cards | Card ID + designation only; no name; activate/deactivate | CHANGED |
| 32 | Logs | Kept forever; searchable user filter; date range; Excel export | CHANGED |
| 33 | Exports | `ExportJob` for users and logs (.xlsx) | NEW |
| 34 | Newsroom | Public calendar date filter (`from`, `to` query params) | NEW |
| 35 | Videos | Public filters removed | REMOVED |
| 36 | Corrections | Public corrections log removed (form only) | REMOVED |
| 37 | RBAC | Roles and permissions: Super Admin only | CHANGED |

---

## 15. Indicative API surface for the new features

| Method and path | Purpose |
| --- | --- |
| `GET /api/settings/public` | Public feature flags (`research`), cached 60 s |
| `PATCH /api/admin/settings/modules` | Toggle research module (`settings.modules`) |
| `POST /api/admin/reauth` | Password + TOTP, returns 5-minute token |
| `PATCH /api/admin/settings/maintenance` | Needs reauth token, Super Admin |
| `PUT /api/admin/integrations/:kind` / `POST .../test` / `DELETE` | Integrations |
| `POST /api/:type/:id/deactivate`, `/reactivate` | Owner or admin; owner reactivation sets `PENDING_REACTIVATION` |
| `DELETE /api/:type/:id` | Soft delete (owner or admin) |
| `DELETE /api/admin/:type/:id?hard=true` | Hard delete (admin, never `users`) |
| `POST /api/admin/:type/:id/restore` | Restore soft-deleted item |
| `POST /api/admin/users/:id/email` | Admin email change |
| `POST /api/content/:id/authors` / `DELETE .../authors/:userId` | Add / remove co-author (emails sent) |
| `POST /api/research/:id/revisions` | Text response + optional files |
| `GET /api/reviews` / `POST /api/reviews/:id/accept` / `decline` / `GET /api/reviews/:id/paper` | Reviewer board |
| `GET /api/newsroom?from=&to=&region=&country=&topic=&type=&breaking=` | Newsroom with dates |
| `GET /og?title=&label=&meta=` | Share card image (edge) |
| `GET/PUT /api/admin/cms/nav` | Header, About dropdown, footer |
| `GET/PUT /api/admin/cms/section-images/:key` | Section images |
| `GET/POST/PATCH/DELETE /api/admin/collaborators` | Collaborators |
| `POST /api/admin/cms/pages` `{ template: "POLICY" or "SECTIONS" }` | Create page |
| `POST /api/admin/id-cards` / `PATCH .../:id { active }` | ID cards |
| `GET /api/admin/logs?q=&user=&role=&module=&from=&to=` / `POST /api/admin/exports { kind, filters }` | Logs, search, Excel export |
| `GET /api/admin/users?q=&...` / `POST /api/admin/exports { kind: "USERS" }` | User search and export |
| `PATCH /api/admin/settings/gallery { monthlyUploadLimit }` | Gallery quota |
