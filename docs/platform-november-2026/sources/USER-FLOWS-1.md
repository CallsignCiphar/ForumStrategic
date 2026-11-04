# PSF Platform: Features and User Flows

Pakistan Strategic Forum | forumstrategic.com

| Item | Value |
| --- | --- |
| Document | Feature list and user flows for the entire platform (v2, after the November 2026 review round) |
| Version | 2.0 |
| Date | 2 Nov 2026 |
| Prepared by | Sadiq, Project Management Lead |
| Purpose | Validate the existing backend against every feature and flow, then build what is missing |
| Companion docs | `docs/BACKEND-SCHEMA.md` (data model), `docs/CHANGES-REVIEW-2026-11.md` (what changed) |
| Live front end | psf-prototype on Vercel (every screen below is clickable; `/prototype` lists them all) |

Conventions: times in PKT (Asia/Karachi). "Admin" means any role with the permission named. A red star marks a required field; fields without a star are optional and never block a form.

---

## 1. Who uses the platform

| Actor | How they get an account | What they do |
| --- | --- | --- |
| Visitor | No account | Read, search, share, use Global Watch, send contact / correction / advertising / copyright forms |
| Article Writer | Self sign-up, approved by admin | Write articles and reports |
| Research Writer | Self sign-up (only while the research module is on), approved | Submit research papers |
| Photographer | Self sign-up, approved | Upload photographs to the gallery |
| Reviewer (academic) / Reviewer (PSF) | Invited by admin | Review research papers as Reviewer 1 / Reviewer 2 |
| Expert | Invited by admin | Write articles and reports with an Expert badge |
| Editor / Admin / custom roles | Invited by admin | Moderate content, run the site |
| Super Admin | Seeded | Everything, including roles, settings, modules, maintenance and logs |

A user can hold several roles. What each person sees in the portal and admin depends on their permissions (RBAC).

---

## 2. Platform-wide behaviour

### 2.1 Research module switch

- Admin > Settings > Modules > Research module: **Switch off / Switch on** (also on Admin > Research).
- **Off** (planned for launch): research pages return 404; the Research menu, footer links, home research section, research text on About and the guide, the researcher sign-up option, search results, author research tabs, Global Watch research items, My Research and Reviews in the portal all disappear. Data is kept. Admin research screens stay, labelled "(off)".
- **On**: everything comes back immediately.
- Every toggle is recorded in the activity log.

### 2.2 Three-dot actions on every listing

Every list in the portal and admin has a three-dot (more) menu on each row:

| Action | Who | Result |
| --- | --- | --- |
| View | Owner, admin | Opens the item |
| Edit | Owner (draft, changes requested, live-with-approval), admin | Opens the editor |
| Deactivate | Owner (live items), admin | Hidden from the public site; nothing lost; row shows "Inactive" |
| Reactivate | Owner | Goes back to the **approval queue**; published again only after admin approval |
| Reactivate | Admin | Live again immediately |
| Delete | Owner, admin | **Soft delete**: moves to Deleted, removed from the site, kept in the database, restorable by an admin |
| Delete permanently | Admin only | **Hard delete** after typing DELETE; logged. **Never available for user accounts** |
| Restore | Admin (Deleted tab) | Back to its previous state |

Applies to articles, reports, research papers, photos, newsroom posts, campaigns, CMS pages and users (users: soft delete only).

### 2.3 Sharing and preview cards

- Share bar: WhatsApp, X, Facebook, Copy link, and the phone's share sheet on mobile. (LinkedIn and Telegram removed.)
- Pasting any PSF link (article, report, research, news post, photo, author, photographer, guide) into WhatsApp, X, Facebook, iMessage and similar shows a **preview card**: image, title, description, PSF branding. Photos use the photo itself; other pages use a generated 1200 x 630 card.

### 2.4 Dropdowns and required fields

- Every dropdown shows a chevron so it reads as a dropdown.
- Required fields show a red star; optional fields show no star and can be left empty.

### 2.5 CMS-managed images

Every hero and banner that shows the green texture can take a real photo uploaded in Admin > CMS > Section images. Each upload row names the page, the section and the recommended size. No file-size limit in the CMS. If no image is uploaded, the green texture stays.

---

## 3. Public website

### 3.1 Header

| Element | Behaviour |
| --- | --- |
| Top strip | Global Watch link with location count (no live dot), scrolling hotspot ticker, text size control (A-, A, A+), social icons, Advertise |
| Smart header | Condenses after you scroll, slides away while you read down, comes back as soon as you scroll up; shows an underline on the current section |
| Navigation | Topics, Reports, Research (if on), Global Watch, Gallery, Newsroom (no live dot), About. Clicking a label opens its page (for example Topics opens `/topics`); hovering or the chevron opens the dropdown |
| About dropdown | About us, How to write for us, Editorial policy, Contact, Advertise |
| Search | Icon or `/` or Ctrl K opens the search modal |
| Buttons | Sign in, Write for us |
| Mobile | Menu drawer with each section's dropdown plus "Go to [section]" |

### 3.2 Search modal

1. Open with the search button, `/` or Ctrl K.
2. Type at least two characters; results appear as you type (articles, reports, research if on, newsroom, gallery).
3. Optional section chips narrow results. Arrow keys move, Enter opens, Esc closes.
4. "See all results" opens `/search`. No trending or suggested searches.

### 3.3 Home page (top to bottom)

1. Hero: lead story plus Newsroom panel.
2. Topic quick-access strip (topics and subtopics).
3. Top stories (featured slot).
4. Ad slot.
5. About us: PSF story since 2012, motto, four pillars (plain-language analysis, OSINT and Global Watch, a family of Pakistanis, strictly apolitical), stats; image from CMS.
6. Latest coverage plus Just published.
7. Global Watch band ("Where we are reporting right now").
8. **The photographers' arena** (gallery).
9. Explore by topic: latest coverage per desk, no repeated subtopic chips.
10. Reports.
11. Research (only if the module is on).
12. Ad slot.
13. **Videos from our YouTube channel** (four latest, Subscribe button).
14. **Our collaborators**: logos and names, each linked (CMS).
15. Follow us on X, Facebook, Instagram, YouTube.
16. Write for us / Publish research (or Share photographs when research is off).
17. Footer: five link columns (CMS), social icons, **centred** "© 2019 to [year] Pakistan Strategic Forum".

Removed: Readers' picks / Most read, Our contributors, From the archive.

### 3.4 About us

Hero (story headline, founded 2012), Who we are (a family of Pakistanis at home and abroad; plain-language approach; challenging taboos), focus chips, What we do (Analysis, Reports, Research if on, Newsroom, Global Watch, Gallery), Our desks (from Taxonomy), Our journey timeline (CMS list: 2012 Facebook, 2015 to 2017 Instagram, 2020 X, YouTube, 2026 relaunch), How we work (independent individuals, four checks) with the **Our motto** card (apolitical statement), Our collaborators, FAQs (CMS).

Removed: "Based in Islamabad" line, Independence and funding card, People / editors and contributors grid.

### 3.5 How to write for us (`/write-for-psf`, NEW)

Who can contribute (writers, researchers if on, photographers), the eight steps from application to publication, submission checklist, house style, what editors look for, formats and lengths, FAQs, Start your application. Replaces Publish With Us (301).

### 3.6 Newsroom

Filters: search, region, country, topic, type, breaking only, and a **calendar date range** (All time, Today, Last 7 days, Last 30 days, Last 12 months, or custom from/to). Posts are kept forever. Post page has the share bar and preview card.

### 3.7 Topics

Topics page, topic page and subtopic page. Clicking "Topics" in the nav goes to the Topics page; the dropdown still lists every topic and subtopic. New topics created in admin appear everywhere automatically.

### 3.8 Reports

Hub, category pages and report pages. Categories come from Taxonomy. **Annual Outlook removed everywhere.**

### 3.9 Research (only while the module is on)

Hub, all research, paper page, submit a paper, how peer review works. Review model: **two reviewers, Reviewer 1 academic (professor) and Reviewer 2 PSF**, not double-blind.

### 3.10 Gallery and photographers

Gallery listing with categories, photo page (location, views, tags, share), photographer profile with **cover photo** (set by the photographer in the portal).

### 3.11 Videos

Pulled from the PSF YouTube channel, newest first, pinned on top. **No filters.**

### 3.12 Contact, corrections, advertise

| Page | Flow |
| --- | --- |
| Contact | Help cards, contact form, reply-by-email note. No office address |
| Corrections | How it works, **form only** (public corrections log removed) |
| Advertise | Hero (no infographic), audience including the people of Pakistan, placements, policies (no weapons-sales line), process, FAQs. Form: first name*, last name*, work email*, phone*, company*, website, industry*, message*, agree to Terms and Privacy* (both linked) |

All four go to Admin > Inbox with the submitter's IP.

### 3.13 ID card verification (`/verify`)

Scanning a card's QR code shows Verified or Not active, the card ID, the designation (active cards only) and the check time. Not indexed by search engines.

### 3.14 Retired pages

`/where-we-are` redirects to `/contact`; `/publish-with-us` redirects to `/write-for-psf`.

---

## 4. Sign-up, sign-in and applications

### 4.1 Choose how to contribute

1. Visitor selects **Write for us**.
2. One card, "Contribute to Pakistan Strategic Forum", lists all options.
3. Selecting it opens **"What would you like to do?"**: Write articles and reports / Publish research (if on) / Share photographs.
4. Choosing one opens step 1 for that track.

### 4.2 Step 1: Account (all tracks share name, email, password)

| Field | Article writer | Research writer | Photographer |
| --- | --- | --- | --- |
| First name, last name, email, password, confirm | Required | Required | Required |
| Areas of expertise (1 to 5) | Required | Required | Not asked |
| Affiliation (Independent / Associated with an institution) | Required | Not asked | Not asked |
| Institution / University | Required only if associated | **Required** | Not asked |
| Designation | Optional | **Required** | Not asked |
| Profile picture (400 x 400, max 2 MB) | Optional | Optional | Optional |
| City | | | **Removed** |
| Terms, Privacy, Contributor Agreement | Required | Required | Required |

### 4.3 Step 2: Verify email

6-digit code, 10-minute expiry, resend after 60 s. The account exists only after verification.

### 4.4 Step 3: About you

**Article writer**: Tell us about yourself and your writing* (100 to 1500), Link to a previous publication (optional, up to 3), Social or professional profile (optional). Writing sample **removed**.

**Research writer**: Institution* and Designation* (locked from step 1), Department (optional), Programme / degree*, Graduation status*:

| Status | Then asks |
| --- | --- |
| Currently enrolled | Expected graduation year*, Registration / roll number* |
| Graduated | Graduation year*, Registration / roll number (optional) |
| Not applicable (faculty / professional) | Nothing more |

Then Student or institutional ID card* (**required**), Google Scholar / LinkedIn / profile links (optional, up to 3), Research interests*, Why do you want to register*, Previous publications (optional). ORCID **removed**.

**Photographer**: Social links (at least one, up to four) and the **transparency declarations***: own work and rights; no operational details, restricted sites or personnel in sensitive roles; licence to publish with the frame and name and allow personal downloads; Contributor Agreement.

### 4.5 Step 4: Submitted

"Application submitted. Thank you for submitting your application. Our team will review it, and an email will be sent to you once the decision is made." Timeline: Application submitted (reference), Under review ("Your application is with our team"), Decision. Buttons stacked: **View application status**, Back to home. (No "3 to 5 working days".)

### 4.6 Application status

| State | What the applicant sees and does |
| --- | --- |
| Under review | Timeline; "Your application is under review" |
| More info requested | Admin's message; reply with text and optional file |
| Approved | Sign in button |
| Rejected | Reason; when they can reapply |

### 4.7 Sign-in and two-factor

Email and password; staff and reviewers must use two-factor. On a device that has passed two-factor, admins are not asked again for the trusted-device window (1 or 2 days, set in Settings). New devices always need a code and trigger an email.

---

## 5. Contributor portal

### 5.1 Navigation (by permission)

Overview, My Articles, My Reports, My Research (if on), My Contributions (photos), Reviews (reviewers, if on), Notifications, Profile, Account.

### 5.2 Overview

KPIs, reads chart, top content, research pipeline (if on), action needed, recent activity, reader geography.

### 5.3 My Articles / My Reports

Tabs: All, Drafts, Pending review, Changes requested, Scheduled, Live, **Inactive**, Rejected, **Deleted**. Search, filters, sort. Each row: three-dot menu (2.2).

### 5.4 Write an article

| Area | Fields |
| --- | --- |
| Main | Title*, Standfirst*, body (rich text, min 400 words), Key takeaways (optional), Sources and references (optional) |
| Classification | Content label* (Analysis, Explainer, Opinion, Commentary, Interview, Investigation, Profile, Book review, News analysis, Case study, Event report, OSINT brief, Fact check, Q&A), Topic*, Subtopic*, Tags (optional) |
| Location | Region*, Country*, City*, up to 4 more |
| Images | Card image* (1200 x 800, 3:2, max 5 MB), Cover image* (1920 x 1080, 16:9, max 5 MB), Cover caption*, **Alt text*** , Credit (optional) |
| Authors | Add co-authors by name: added straight away, emailed; remove also emails. No invite or accept |
| SEO and sharing (optional) | SEO title and meta description filled from title and standfirst, editable; live search preview and share-card preview |
| Declarations | Original work*, Contributor Agreement*. Conflict of interest **removed** |
| Note to editors | Optional |

Flow: Save draft (autosave) → **Preview** (desktop / mobile, opens over the whole page) → Submit for review → Submitted screen → editor decision (approve, changes requested, reject) by email and in-app.

### 5.5 Write a report

As the article, plus category*, event date*, city*, venue (optional), partners (optional), Report PDF* (max 20 MB), card and cover images with sizes, co-authors by name, SEO and sharing, key takeaways and sources (optional). Version history opens over the page.

### 5.6 Submit research (only while on)

1. **Manuscript details**: paper type*, title*, abstract* (150 to 300 words), keywords*, research category*, topic*.
2. **Authors and files**: you, co-authors by name (added and emailed, up to 6), manuscript* (DOCX or PDF, **max 10 MB**), supplementary files (optional, each max 10 MB), cover letter (optional).
3. **Declarations and submit**: original and not under review elsewhere*, all authors approved*, conflict of interest*, funding (optional), **Does the research involve human participants?*** (Yes reveals **Ethics approval letter*** upload, max 10 MB), agreements*. Review summary, then submit.

### 5.7 My Research and revisions

Tabs with stages; three-dot menu. Paper page shows the stage tracker, decision letter, reviewer comments labelled **Reviewer 1 (academic)** and **Reviewer 2 (PSF)**, and the revision form:

- Response to reviewers* (text).
- Revised manuscript (optional, max 10 MB).
- Supporting documents (optional, each max 10 MB).
- Note to editor (optional).

### 5.8 Reviews (reviewers, only while on)

- Cards: Invitations, In progress, Completed, Declined (counts update live). Search by title or ID.
- Each paper: **Read full paper** (side panel with abstract, sections, manuscript and supplementary downloads), Accept, Decline (reason, optional suggested reviewer, undo), Write review, View my review.
- No "due soon" badges.

### 5.9 My Contributions (photographers)

Grid of photos with status, views, downloads; three-dot menu (view, edit, deactivate, delete). Upload page shows "x of [monthly limit] uploads used this month" and the 10 MB cap.

### 5.10 Profile

Profile picture, **cover photo** (1600 x 400, 4:1), title, display name*, designation, institution, short bio*, full bio, expertise, **one merged list of social and professional links** (Google Scholar, LinkedIn, X, Instagram, Facebook, YouTube, other; up to 6), show email toggle. ORCID removed. Live preview card.

### 5.11 Account

| Section | Behaviour |
| --- | --- |
| Email | Shown, **not changeable by the user** ("Managed by admin", contact link) |
| Password | Change with current password |
| Two-factor | Set up, backup codes |
| Active sessions | List and sign out |
| Email notifications | Per category |
| Roles | Current roles, apply for another role |
| Deactivate account | User can deactivate; **cannot permanently delete** |

---

## 6. Admin

### 6.1 Overview and analytics

Action centre, traffic, geography, content KPIs, top content, recent submissions (unchanged).

### 6.2 Users

- **Search** by name, email, username or ID; filters by role, status, joined.
- Tabs include Deactivated, Banned, **Deleted**.
- Row three-dot menu: View, Edit, Edit roles, **Change email**, Reset two-factor, Deactivate / Reactivate, Delete (**soft only**).
- User page: Edit roles, Reset 2FA, **Change email** (reason, both addresses emailed), Deactivate, Ban, **Delete account** (soft).
- **Export to Excel**: every user matching the current filters with all listed details; bulk export of selected rows.

### 6.3 Applications

Review, approve, request more info, reject, reject permanently (unchanged), with researcher ID card viewer and photographer declarations.

### 6.4 Roles and permissions

**Super Admin only.** Create, duplicate, edit and delete custom roles; permissions as grouped checkboxes.

### 6.5 Articles, reports, research, gallery, newsroom

- Tabs include Inactive and Deleted. Three-dot menu with Deactivate, Delete (soft), **Delete permanently**, Restore, Feature on a page, Copy link.
- Reactivation requests from owners appear in Pending review.
- Research: module toggle at the top; assign Reviewer 1 (academic) and Reviewer 2 (PSF); decisions.
- Gallery: **Uploads per photographer per month** (default 10, adjustable) and **Maximum size per photo: 10 MB (fixed)**.

### 6.6 Featured and Top Stories

Slots: Homepage hero, Top Stories, Latest coverage, Home reports, Home research (hidden while off), Gallery featured photo, Topic pages (one per topic, also feeds the mega menu). Editor's picks **removed**.

### 6.7 Taxonomy

Tabs: Topics, **Content labels**, Report categories, Research categories (if on), Gallery categories, Tags. A topic needs name*, slug*, description* (up to 280), hero image* (2400 x 1000), icon* (96 x 96) and subtopics with icons; toggles for main navigation and home page. Once saved it appears everywhere automatically.

### 6.8 Ad management

Campaigns with three-dot menu. Targeting: **All topics** or **Choose topics** (topic includes its subtopics; individual subtopics selectable).

### 6.9 Inbox

All public form submissions with **IP address**, location and source page. Search by name, email, subject or IP. Reply by email (sent from editors@ in the standard template; the conversation continues in email). Assign and status. "Log as a correction" **removed**.

### 6.10 ID cards

Create card: **Card ID*** and **Designation*** only. A unique verification link and QR are generated immediately. Row actions: copy link, download QR, open verification page, Deactivate / Reactivate. No delete, no holder name.

### 6.11 CMS

| Area | What admins do |
| --- | --- |
| Pages | List with three-dot menu; **New page** as a **Policy page** (one formatted text with table of contents) or a **Section page** (blocks: hero, rich text, image and text, cards, timeline, FAQs, collaborators, call to action). Show in header / footer toggles |
| Header navigation | Rename, change link, show / hide, reorder, add, delete; dropdowns fill from Taxonomy; header button label and link |
| Footer navigation | Same, per column; copyright line |
| Section images | One row per hero / banner: page, section, recommended size; upload or replace, any file size |
| Collaborators | Logo, name, link, show / hide, reorder, add, delete |
| Social links, media library, global settings | As before |

### 6.12 Activity logs

Every action since day one, kept forever. **Search everything** (user, action, target, IP), **searchable user filter**, role, module, **calendar date range**. **Export to Excel** of the current filtered list with full details.

### 6.13 Settings (Super Admin)

| Section | Content |
| --- | --- |
| Modules | Research module switch |
| General | **Locked**: organisation name, domain, time zone, date format, language |
| Security | Two-factor requirements, **remember a trusted device (every sign-in / 1 day / 2 days)**, new-device email, Turnstile, session and lockout values |
| Email | **Locked** sender details, link to preview the standard template. No template editing |
| Content and workflow | Read counting, review targets |
| Gallery | Monthly upload limit, fixed 10 MB cap |
| Integrations | YouTube (channel ID, API key), Google Analytics (measurement ID), Cloudflare (zone ID, API token, Turnstile keys), Newsletter provider (provider, API key, list ID). Connect, save and test, disconnect |
| Maintenance | **Super Admin only**; turning it on or off asks for the admin password and a fresh two-factor code every time |

---

## 7. Notifications and email

All emails use one standard template (`emails/psf-general.html`, preview `/email/template.html`): PSF header, eyebrow, heading, greeting, body, optional code, details table and button, footer with links and copyright.

Main triggers: OTP, application received / info requested / approved / rejected, invite, password reset, security notices (new device, email changed by admin), submission received, decision (approved, changes requested, rejected), co-author added / removed, review invitation and reminders, revisions requested, research decision, reactivation request (admins), inbox reply, export ready.

---

## 8. State summaries

| Object | States |
| --- | --- |
| Article / report | Draft → In review → Changes requested ↔ In review → Scheduled → Published; Published + Inactive; Inactive → Pending reactivation (owner) → Published; Rejected; Deleted (soft) → Restored or permanently deleted (admin) |
| Research | Draft → Submitted → Screening → With reviewers (R1 academic + R2 PSF) → Revisions requested ↔ Resubmitted → Awaiting final approval → Published; Rejected; Withdrawn; Inactive; Deleted |
| Photo | In review → Changes requested / Live / Rejected; Live + Inactive; Deleted |
| Application | Pending → Info requested ↔ Pending → Approved / Rejected / Permanently rejected; Withdrawn |
| User | Pending sign-up → Application draft → Pending → Active; Deactivated ↔ Active; Banned; Deleted (soft, never hard) |
| ID card | Active ↔ Inactive (never deleted) |

---

## 9. Pakistan compliance (pending your approval)

Proposed compliance measures are listed in `docs/CHANGES-REVIEW-2026-11.md`, section 6. None of them are built yet; they will be added only after you approve them.
