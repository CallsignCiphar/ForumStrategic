# PSF Platform: Developer Change Review (November 2026)

Pakistan Strategic Forum | forumstrategic.com

| Item | Value |
| --- | --- |
| Document | What changed in the front end, why, and what the backend must do for each change |
| Review round | Sadiq's page-by-page review, 2 Nov 2026 |
| Commit | `16142e7` on `main` (CallsignCiphar/psf-prototype), plus the docs commit that follows it |
| Scope of code | **Front end only.** The backend is updated separately using `docs/BACKEND-SCHEMA.md` and `docs/USER-FLOWS.md` |
| Size | 130 files changed (about 2,300 lines added, 900 removed) |

How to read this: section 1 is the architecture you need to know before touching the code; section 2 lists every change by area with the files involved and the backend work it needs; section 3 is test evidence; sections 4 to 6 are placeholders, open questions and the compliance proposal (not built, waiting for approval).

---

## 1. New front-end building blocks

| Piece | File(s) | What it does | Backend hook |
| --- | --- | --- | --- |
| Feature flags | `lib/features.ts`, `lib/features.server.ts`, `components/FeaturesProvider.tsx` | `getFeatures()` (server) and `useFeatures()` / `<ResearchOnly>` (client). `requireResearch()` returns 404 while research is off | Replace the cookie `psf_research` with `GET /api/settings/public` (`modules.research.enabled`), cached 60 s |
| Research route gates | `app/(public)/research/layout.tsx`, `app/portal/research/layout.tsx`, `app/portal/reviews/layout.tsx`, `components/auth/trackGuard.ts` | Whole route groups 404 while off | Mirror the same gate in every research API |
| Share metadata | `lib/seo.ts` (`shareMeta`, `SITE_URL`), `app/og/route.tsx` | Open Graph + Twitter tags on every shareable page; 1200 x 630 generated card at `/og?title=&label=&meta=` (edge runtime) | Set `NEXT_PUBLIC_SITE_URL=https://forumstrategic.com` in production; feed real titles/descriptions from the API |
| CMS section images | `lib/cms.ts`, `components/page.tsx` (`PageHero cmsKey`) | Registry of every hero/banner with page, section, size and current image; `PageHero` swaps the green texture for the image | `CmsSectionImage` table, `GET /api/cms/section-images` |
| Site content | `lib/site-content.ts`, `components/Collaborators.tsx` | PSF story, journey timeline, motto, focus areas, collaborators | `CmsSection` data for About, `Collaborator` table |
| Row actions | `components/dash/RowActions.tsx` | Three-dot menu: view, edit, deactivate / reactivate (owner reactivation goes to approval), soft delete, admin hard delete (type DELETE), restore. Renders in a portal so tables never clip it | `POST .../deactivate`, `/reactivate`, `DELETE` (soft), `DELETE ?hard=true` (admin, never users), `POST .../restore` |
| Dialog portal | `components/dash/interactive.tsx` | Every `Dialog` now renders into `document.body`; submit events stop propagating | Fixes the article / report **preview bug** and the version history layout |
| Date range filter | `components/filters.tsx` (`DateRange`, `inRange`), `DataList dates` prop | Presets + custom from/to | Newsroom and logs APIs accept `from`, `to` (ISO, PKT) |
| Settings controls | `components/dash/SettingsControls.tsx` | Research module toggle, locked values, number and choice settings, integration cards, maintenance control (password + TOTP) | Settings, Integration and reauth endpoints |
| Topic targeting | `components/dash/TopicTargeting.tsx` | All topics or chosen topics / subtopics | `CampaignPlacement.topicScope`, `topicIds` |
| Reviews board | `components/dash/ReviewsBoard.tsx` | Stateful reviewer list: accept, decline (reason, undo), read full paper panel, write review | `GET /api/reviews`, accept / decline, paper endpoint |
| Join chooser | `components/auth/JoinChooser.tsx` | Single card that opens the account-type chooser | None |
| Global dropdown chevron | `app/globals.css` (last rule) | Every `select` gets a chevron and right padding | None |

Conventions kept: Tailwind v4 tokens in `app/globals.css`, Lucide icons, sample data in `lib/data.ts` and `components/dash/data.ts` standing in for API responses, `?state=` query params to preview states.

---

## 2. Changes by area

Each row: what Sadiq asked for, what the front end now does, files, and backend action.

### 2.1 Global

| Request | Front end now | Files | Backend |
| --- | --- | --- | --- |
| Switch off research for launch, with an admin button | Settings > Modules and Admin > Research toggle; hides pages, nav, home, About, footer, sign-up track, search, author tabs, Global Watch items, portal sections | features files, `Header.tsx`, `Footer.tsx`, `page.tsx` (home), `about/page.tsx`, `JoinChooser.tsx`, `SearchOverlay.tsx`, `SearchResults.tsx`, `AuthorWorks.tsx`, `ArticleGrid.tsx`, `GlobalWatch.tsx`, `Shell.tsx`, `portal/page.tsx` | Setting + gating on every research query (schema 2.2). Default **off** at launch; prototype defaults on so reviewers can see research |
| Share links must show a card, not a bare link | `shareMeta()` on article, report, research, newsroom, photographer, author and guide pages; gallery pages already used the photo | `lib/seo.ts`, `app/og/route.tsx`, `[slug]` pages | Real SITE_URL; OG image under 300 KB (generated card is about 60 KB) |
| Remove Telegram and LinkedIn sharing | Share bar: WhatsApp, X, Facebook, copy link, native share on mobile; real share URLs with UTM | `components/ShareBar.tsx` | `share_click` analytics event unchanged |
| Required fields only show a star | Stars only on required fields; optional fields say "Optional." and never block | many form files, `Editor.tsx` `Counted` | Keep API validation identical to the front end |
| Dropdown arrow everywhere | Global CSS rule | `globals.css` | None |
| Three-dot actions on every listing | `RowActions` on portal articles, reports, research, contributions; admin content, gallery, research, newsroom, ads, users (soft only), CMS pages | `RowActions.tsx`, `MyList.tsx`, `AdminContent.tsx`, admin pages | Lifecycle endpoints; `isActive`, `deletedAt`, `PENDING_REACTIVATION` |
| CMS photos for every green-texture section | `cmsKey` on page heroes, home About image, About story image; seeded with gallery photos to show the effect | `lib/cms.ts`, `components/page.tsx`, admin CMS | `CmsSectionImage`; **no size limit** on CMS uploads |

### 2.2 Header, navigation and search

| Request | Front end now | Files |
| --- | --- | --- |
| Remove the green indicator in the top strip | Removed (globe icon only) | `Header.tsx` |
| Make the header smarter | Condenses on scroll, hides while scrolling down, returns on scroll up or focus, active-section underline, `/` shortcut, wider search button with hint | `Header.tsx` |
| Topics label should open the Topics page | Every label is a link; hover or chevron opens the dropdown; mobile drawer adds "Go to [section]" | `Header.tsx` |
| Remove Newsroom indicator | Removed in nav, mobile menu and Newsroom page eyebrow | `lib/nav.ts`, `Header.tsx`, `newsroom/page.tsx` |
| About dropdown: remove Publish With Us and Where We Are, keep Contact, add a writing guide | About us, How to write for us, Editorial policy, Contact, Advertise | `lib/nav.ts` |
| Simplify search, remove trending | Rewritten modal: results after 2 characters, section chips, keyboard navigation, gallery results | `SearchOverlay.tsx` |

### 2.3 Home page

| Request | Front end now |
| --- | --- |
| About section with PSF history | Story since 2012, apolitical line, four pillars, motto, focus chips, CMS image, stats (founded, articles, YouTube 40k, locations) |
| Keep "Where we are reporting right now" | Kept; live dot removed; **fixed** unreadable band (SVG gradient id collision in `Cover`, `components/ui.tsx`) |
| Gallery title | "The photographers' arena" (`HomeGallery.tsx`) |
| Explore by topic repeats things | Explorer no longer repeats topic counts, blurb or subtopic chips (already in the strip) and skips the hero and top stories (`TopicExplorer.tsx`) |
| Remove reader picks, keep videos from YouTube | Most read removed; Videos section full width "From our YouTube channel" with Subscribe |
| Replace Our contributors with Our collaborators | Logos and names only, each linked, managed in CMS (`Collaborators.tsx`) |
| Remove From the archive | Removed |
| Copyright in the middle | Footer bottom bar centred, end year automatic (`Footer.tsx`) |

### 2.4 About and guide

| Request | Front end now |
| --- | --- |
| History from 2012, no "based in Islamabad" | New hero copy, Who we are, focus areas, journey (2012 Facebook, 2015 to 2017 Instagram, 2020 X, YouTube, 2026 relaunch) |
| Think-tank services | What we do: Analysis, Reports, Research (if on), Newsroom, Global Watch, Gallery |
| Group of independent individuals, motto | How we work intro + Our motto card ("Knowledge in service of the nation", apolitical statement) |
| Remove Independence and funding | Removed |
| Remove People / editors and contributors | Replaced by Our collaborators |
| Remove Where We Are page | Deleted; 301 to `/contact` (`next.config.ts`); Contact no longer shows an office address |
| A guidance page on how to write for PSF | New `/write-for-psf` (moved from Publish With Us, which now 301s here) |

### 2.5 Other public pages

| Page | Change | Files |
| --- | --- | --- |
| Newsroom | Calendar date-range filter (presets and custom) | `NewsroomList.tsx`, `filters.tsx` |
| Reports | Annual Outlook removed everywhere (category, nav, data, admin taxonomy); report renamed "The South Asia security environment 2027" | `lib/data.ts`, `lib/nav.ts`, `reports/page.tsx`, `Taxonomy.tsx` |
| Research | Double-blind wording replaced by two reviewers (academic + PSF) across public, portal and policy | research pages, `policies/[slug]`, portal pages |
| Gallery / photographers | Photographer cover photo (falls back to their latest photo); city removed | `photographers/[slug]/page.tsx`, `lib/gallery.ts` |
| Authors | Cover photo support | `authors/[slug]/page.tsx` |
| Videos | Filters removed | `VideoBrowser.tsx`, `videos/page.tsx` |
| Corrections | Corrections log removed; form only | `corrections/page.tsx` |
| Advertise | Infographic removed from hero; audience adds the people of Pakistan; weapons-sales line removed; form fields as requested; Terms and Privacy linked; FAQs extended | `advertise/page.tsx` |
| Verify | Card ID and designation only; noindex | `verify/page.tsx` |

### 2.6 Sign-up

| Request | Front end now | Files |
| --- | --- | --- |
| Three cards look odd; one card then ask | One card; chooser modal (writer, researcher if on, photographer); `?choose=1` opens it | `join/page.tsx`, `JoinChooser.tsx` |
| Writer: independent or institution; designation optional | `AffiliationFields`: institution required only when associated | `widgets.tsx`, `join/details` |
| Writer step 3: remove writing sample | Removed; link and social profile optional | `join/profile` |
| Researcher: institution and designation required | Required on step 1, locked on step 3 | `join/details`, `join/profile` |
| Researcher: graduation logic | `GraduationFields` (enrolled: expected year + roll number; graduated: graduation year, roll optional; not applicable: nothing) | `widgets.tsx` |
| Researcher: ID card required, remove ORCID | `FileDrop required maxMB={5}`; ORCID removed | `form.tsx`, `join/profile` |
| Photographer: remove city and ID note | Removed | `join/details` |
| Photographer: add the upload transparency declarations | Four required declarations on step 3 | `join/profile` |
| New submitted copy, no "3 to 5 days", fix overlapping button | New copy; buttons stacked full width; same in photographer modal and status page | `join/submitted`, `PhotographerSubmit.tsx`, `application-status` |

### 2.7 Contributor portal

| Request | Front end now | Files |
| --- | --- | --- |
| Overview: keep recent activity, actions needed, top content | Kept (research parts hidden when off) | `portal/page.tsx` |
| Three dots with delete (soft), inactivate / activate (reactivation needs approval) | `RowActions` on articles, reports, research, photos; Inactive and Deleted tabs | `MyList.tsx`, `portal/research/page.tsx`, `MyContributions.tsx` |
| Key takeaways and sources optional | Marked optional | `articles/new`, `reports/new` |
| More content labels | 14 labels (`CONTENT_LABELS` in `lib/data.ts`) | `articles/new` |
| Image sizes shown; credit optional; alt text required | Card 1200 x 800, cover 1920 x 1080 shown on fields and in the image dialog | `Editor.tsx`, editors |
| SEO auto-filled, editable, optional, with preview | `SeoPanel`: reads title and standfirst live; search preview and share-card preview | `Editor.tsx` |
| Remove conflict of interest | Removed from article declarations | `articles/new` |
| Preview bug | Fixed via Dialog portal (the sticky blurred editor bar was trapping the fixed dialog) | `interactive.tsx` |
| Co-authors: add by name, no invite, email sent | `CoAuthors`: typeahead, instant add, toast "added and notified by email"; remove also notifies | `Editor.tsx`, editors, research editor |
| Version history UI errors | Fixed by the same portal change | `interactive.tsx` |
| Research files max 10 MB | Manuscript, supplementary, ethics letter, revision files | `research/new`, `research/[id]`, `form.tsx` (`maxMB`) |
| Human participants yes → upload approval letter | `EthicsField` | `ResearchForm.tsx` |
| Revision: documents optional, text option | Required text response; manuscript and supporting files optional | `research/[id]` |
| Reviews page static, remove due soon, view full research | `ReviewsBoard` | `reviews/page.tsx` |
| Photos: delete / inactivate | `RowActions` on each card | `MyContributions.tsx` |
| Profile: cover photo, remove ORCID, merge links | `CoverUpload`; `SocialLinks all` (Google Scholar, LinkedIn, X, Instagram, Facebook, YouTube, other) | `profile/page.tsx`, `SocialLinks.tsx`, `widgets.tsx` |
| Account: email not changeable, deactivate only | Email shows "Managed by admin"; deactivation kept; no deletion | `Security.tsx`, `account/page.tsx` |

### 2.8 Admin

| Request | Front end now | Files |
| --- | --- | --- |
| Research off button | Modules card in Settings + banner on Admin > Research | `SettingsControls.tsx`, `settings`, `research` |
| Gallery: monthly limit adjustable, 10 MB locked | On Admin > Gallery and Settings > Gallery; daily limit replaced by monthly everywhere | `gallery/page.tsx`, `settings`, `lib/gallery.ts` |
| Admin inactivate / soft delete / hard delete everywhere | `RowActions scope="admin"`; users soft only | admin listings |
| Featured / top stories / taxonomy match the new site | Editor's picks removed; slots for latest coverage, reports, research, gallery, topics; taxonomy uses the site's topics with required description, hero and icon; content labels tab | `Featured.tsx`, `Taxonomy.tsx` |
| Ads: choose topics | `TopicTargeting` | `ads/new` |
| Newsroom: remove editor picks | Removed (it lived in Featured) | `Featured.tsx` |
| Inbox: show IP, reply sends email, remove log as correction | Done; search includes IP | `Inbox.tsx` |
| Standard email template | `emails/psf-general.html` + preview `/email/template.html`; Settings links to it | new files |
| ID cards: card ID and designation only | Rewritten admin page, card component and verify page | `id-cards`, `IdCard.tsx`, `verify` |
| Activity logs from day one; searchable user; calendar; search everything; Excel export | Done | `logs/page.tsx`, `interactive.tsx` |
| Users searchable, never hard deleted, export to Excel | Search, Deleted tab, Change email, Delete account (soft), Excel export | `users`, `users/[slug]`, `UserDialogs.tsx` |
| Roles: Super Admin only | Badges and copy on roles pages | `roles` pages, `nav.ts` |
| Settings: general locked; trusted device 1 to 2 days; remove email template editing; integrations; maintenance needs password and MFA, Super Admin only | Done | `settings/page.tsx`, `SettingsControls.tsx` |
| CMS: create pages (policy or sections), manage header and footer, section images with name and size, collaborators | Done | `CmsBlocks.tsx`, `CmsSettings.tsx`, `cms` pages |

### 2.9 Bugs fixed along the way

| Bug | Cause | Fix |
| --- | --- | --- |
| Editor preview cut off at the top | Dialog was a child of a sticky element with `backdrop-filter`, which becomes the containing block for `position: fixed` | Dialog renders in a portal |
| Home Global Watch band unreadable (white text on light green) | `Cover` used `id="c{seed}"` for its gradient; an earlier light cover with the same seed won the `url(#id)` lookup | Gradient id includes palette and kind |
| Global Watch hydration error (React #418) | `<title>{name}{suffix}</title>` renders two text nodes | Template string |
| Collaborator SVG logos not rendering | `next/image` refuses SVG by default | `unoptimized` for SVG logos |

---

## 3. Test evidence

| Check | Result |
| --- | --- |
| `next build` (type check + lint + static generation) | Passes |
| Automated crawl: 122 routes x 2 viewports (390 x 844 and 1440 x 900), research on | **244 page loads, 0 problems** (no page errors, no console errors, no horizontal overflow, no 4xx/5xx) |
| Same crawl with research off | Only the 11 research routes return 404, as designed; every other page clean |
| Research text leak check (research off) | Home, join chooser, guide, topics: no research text. About, search and Global Watch copy switch automatically |
| Visual review | Home, About, sign-up steps, submitted, search modal, editor preview, three-dot menu, Topics mega menu, settings, CMS section images, ID cards, reviews (mobile) |
| Known dev-only warning | Global Watch SVG path coordinates differ by floating-point rounding between server and client (attribute mismatch warning in `next dev` only; no effect in production) |

Scripts used live outside the repo; the route list is `lib/routes.ts` plus the new pages.

---

## 4. Placeholders to replace

| Item | Where | Replace with |
| --- | --- | --- |
| Collaborator logos and names | `public/collaborators/*.svg`, `lib/site-content.ts` | Real logos (480 x 160 SVG/PNG) and links, via CMS > Collaborators |
| Journey timeline wording and the YouTube year | `lib/site-content.ts` | Final copy in CMS (dates can be adjusted) |
| Stats (401 articles, 212 locations, 40k YouTube) | Home and About | Live counts from the API |
| Section images | `lib/cms.ts` seeds gallery photos | Uploaded images via CMS > Section images |
| YouTube videos | `lib/data.ts`, `VideoBrowser.tsx` | YouTube integration |
| Sample people, articles, reports | `lib/data.ts`, `components/dash/data.ts` | API data |
| Research flag storage | Cookie `psf_research` | Settings API |

---

## 5. Open questions for PSF

1. **Research default at launch.** The prototype starts with research **on** so it can be reviewed; production should start **off**. Confirm.
2. **Reviewer visibility.** We assumed reviewers can see the author's name (not double-blind) while authors see only "Reviewer 1 (academic)" and "Reviewer 2 (PSF)". Confirm, or should it be fully open?
3. **Co-authors outside PSF.** Co-authors are now picked from approved contributors by name. Should research allow external co-authors (name + email) as before?
4. **Trusted device window.** Default 2 days. Confirm 1 or 2.
5. **Activity log retention "forever" with full IP addresses** conflicts with the earlier plan to anonymise raw IPs after 90 days. See 6.2: this needs a legal view before launch.
6. **Newsletter.** An integration slot exists, but no public sign-up form was requested. Add one to the footer?

---

## 6. Pakistan compliance proposal (NOT built, waiting for approval)

Sadiq asked that compliance work goes ahead only after approval. Nothing below is implemented yet. This is a product view, not legal advice; PSF's lawyer should confirm each point.

### 6.1 Laws that apply

| Law | Relevance to PSF |
| --- | --- |
| Prevention of Electronic Crimes Act (PECA) 2016 | Offences on unauthorised access, data copying and identity information (ss. 14, 16, 19); service-provider data retention (s. 32); cooperation with lawful requests |
| PECA (Amendment) Act 2025 | Creates the Social Media Protection and Regulatory Authority (SMPRA), a Social Media Complaint Council and Tribunal; requires platforms that let users share content to have transparent complaint handling; new s. 26A offence for intentionally spreading false information causing fear or unrest (up to 3 years and PKR 2 million). PSF's contributor publishing and photo uploads may bring it within the broad "social media platform" definition |
| PTA Removal and Blocking of Unlawful Online Content Rules (2021) | Duty to act on PTA / authority removal or blocking requests |
| Personal Data Protection Bill | **Still a draft, not law** as of 2026. Good practice is to follow its principles (consent, purpose limitation, security, access and correction rights) now |
| Constitution, Article 14 | Dignity and privacy |
| Survey and Mapping Act 2014 | Restricts publishing incorrect maps of Pakistan. Relevant to the Global Watch globe and any map imagery: borders must follow the official Survey of Pakistan map |

### 6.2 Proposed measures (for approval)

| # | Measure | Effort |
| --- | --- | --- |
| C1 | **Complaint and takedown mechanism**: public "Report content" link on every article, photo and news post, routed to Inbox with status tracking and response times; admin action log | Small |
| C2 | **Authority request handling**: Inbox source "Authority request" (PTA, SMPRA, NCCIA) with mandatory logging, deadlines and evidence preservation | Small |
| C3 | **Editorial safeguard for s. 26A**: every newsroom post and article keeps its sources and the approving editor in the log; Corrections policy published | Small (data already captured) |
| C4 | **Map compliance**: Global Watch borders and labels switched to the official Survey of Pakistan depiction (Jammu and Kashmir shown per official map), plus a borders note | Medium |
| C5 | **Data retention policy**: keep activity logs forever as requested, but separate personal data: keep traffic data at least one year (PECA s. 32), then either keep with legal justification or pseudonymise IPs in analytics while keeping them in the security log | Small to medium |
| C6 | **Privacy policy and consent**: update Privacy and Cookie policies for IP logging, ID card storage (researchers), photo metadata, exports; cookie banner already in place | Small |
| C7 | **Data subject requests**: "Download my data" in Account and an admin workflow for correction requests (aligned with the draft PDPB) | Medium |
| C8 | **Data location**: confirm hosting regions (Vercel, database, R2) and whether any data must be stored in Pakistan | Decision |
| C9 | **Age and identity**: contributors must be 18+; terms updated | Small |
| C10 | **Security baseline**: 2FA for staff (done), encryption of secrets (planned in Integrations), breach response runbook | Small |

Please approve, change or drop each item (C1 to C10). We start only after approval.

Sources:
- [ARY News: PECA Amendment Act 2025, key points](https://arynews.tv/peca-amendment-act-2025-the-key-points/)
- [LUMS SAHSOL: The PECA Amendment 2025, a critical analysis](https://sahsol.lums.edu.pk/sites/default/files/2025-11/The%20PECA%20Amendment%202025%20A%20Critical%20Analysis.pdf)
- [Khalid Zafar & Associates: functions of SMPRA](https://khalidzafar.com/functions-of-social-media-protection-and-regulatory-authority/)
- [Commoner Law: data privacy in Pakistan without a PDP Act (2026)](https://commoner-law.com/pakistan/data-privacy-digital-rights/data-privacy-without-pdp-act)
- [DLA Piper: data protection in Pakistan](https://www.dlapiperdataprotection.com/?c=PK)
