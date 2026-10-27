# Public UI detail pass — 20 October 2026

Accepted locally for the scope below. This does not approve production or the whole platform. The supplied Figma SVG exports are the reference; actual native Firefox and in-app WebKit captures were inspected. Private screenshots are retained under ignored `reviews/ui-audit-2026-10-20/` and are not shared or committed. Source hashes, capture hashes, metrics, test results and scope limits are in [the verification receipt](public-shell-research-verification.json).

| ID | Observed issue | Correction and final verification |
|---|---|---|
| U01 | Research uses the older full-width hero and narrative heading | Inset panel, breadcrumbs, supplied56px/32px title scale and action order; native1440/768/375/320px checked |
| U02 | Research cards differ from the editorial source | Text lead plus six-card grid; real public type/review/topic, abstract, institution, byline and original date; seven linked visual publications checked and removed |
| U03 | Phone research actions have inconsistent widths | Equal full-width48px hero/closing actions;375px and320x500 checked |
| U04 | Wordmark colour/scale and nav weight differ | Primary green17px wordmark and14px nav; original crest remains undistorted; desktop/phone comparison |
| U05 | Scroll hides the desktop wordmark and shifts navigation | Stable sticky header; obsolete compact state/CSS removed; scrolled desktop/tablet inspected |
| U06 | Footer social icon leaves an isolated gap; type differs | Named social row below the columns, source brand panel/serif mission and normal-case headings; native desktop/phone checked |
| U07 | Tablet menu covers its own close button | Measured header edge:118px before/after correction instead of menu top72px; pointer hit, Escape, focus and inert/lock cleanup verified |
| U08 | Tablet footer crowds five columns and small touch links | Three tablet columns and44px coarse-pointer links; native768px and WebKit957px inspected |
| U09 | Floating return control overlaps footer navigation | Hide while footer intersects; real article midpage control still works and restores main focus; footer/cookie dialog focus checked |
| U10 | Pagination Sign in retains the previous page | Actual page2 query and changing section hash survive through the real Sign in URL; browser proof retained |
| U11 | Desktop Sign in/Dashboard ignores CMS labels | Desktop/mobile use the same validated copy;430-check real-preview/publication suite includes both rendered labels |
| U12 | Contact routing cards use different type | Source24px headings/17px serif copy and consistent ivory;1440/375/320px inspected |
| U13 | Public heroes use44px instead of source56px; Contact varies | Shared56px desktop/32px phone scale and long-word containment; Videos/Contact native views checked; library title is All research |
| U14 | Channel heroes add unsupplied rows; empty video filter has no next step | Plain source heroes, real official-channel action, no redundant lone filter; final social32px desktop/26px phone serif heading and22px/20px description verified |

## Acceptance and tests

Research hub frame F-d644fb04 is accepted locally with documented content/accessibility exceptions: actual dates/types/categories and the existing Contributor Agreement replace illustrative source values; no unapproved CC BY claim. The source desktop layout, populated and clean-empty states, tablet/phone reflow, standards/process spacing and closing/footer boundaries were inspected. The source-design notice is outside product UI and was not copied.

The earlier shell/catalogue checkpoint had17 accepted with documented exceptions,1 intentional override and113 open out of131;105 prototype boards remain inventoried. The document/intake follow-up below updates the current verdict. A typography correction does not approve the full Contact, Videos, library or player frames. Broad zoom/motion/physical-device/assistive-technology acceptance remains open.

- Institutional/default/history compatibility:91 checks.
- Actual CMS preview/publication/permission/media/history:430 checks across31 templates and22 rendered previews.
- Research guidance/history/FAQ/link rules:37 checks.
- Security headers:269 checks on the current local fixtures/routes.
- Shared navigation/form validation:6 tests.
- API and final website production builds plus all four app typechecks pass.
- Real WebKit957px has no horizontal overflow; native1440x900,768x900,375x900 and320x500 captures were inspected. No final WebKit console warnings/errors.

One new test label initially exceeded the existing40-character schema limit. The fixture was shortened; no validation was weakened. The complete suite then passed. Intermediate unloaded/smooth-scroll/offscreen-focus captures were rejected and replaced with settled observations.

Both exact disposable visual fixtures were removed. All421 original archive rows and checksum remain unchanged; no sample publication or fixture account remains from this pass. The final clean research state shows its truthful empty message and five process stages. Native responsive settings were restored, and only the owned QA tabs were closed.

No merge to main/staging, VPS write, deployment, indexing activation or preview activation. Email/provider, verification keys, protected release/staging, operations and owner/editorial decisions remain in [launch readiness](LAUNCH-READINESS-2026-10-19.md). Public-shell/research code f7cf790 passes actual push39324641766 and PR39324653709, all six jobs each; no merge/deployment. See public-ui-ci-verification.json.

## Catalogue follow-up

U15–U18: desktop filters were collapsed, research labels/empty recovery were generic, library cards used a different treatment and the source featured band was omitted. Desktop/resize disclosure, research-specific labels and recovery, the existing guarded featured source, and shared editorial styles now work. Native1440/375/320x500 and WebKit1280px checks include actual selection/submission, no-match/clear recovery, invalid direct-URL year, focus/header clearance and a hub style regression.95 browse/API assertions pass; website build and frontend types pass. Exact visual fixture removed;421 originals/checksum unchanged. [Catalogue receipt](research-catalogue-ui-verification.json).

Full library/category/featured/sidebar frame acceptance stays Open. Desktop disclosure opens after hydration; real staging CLS/performance remains a required gate. This follow-up introduces no API, schema, data handling or production change and requires its own feature-branch CI.


## Document and enquiry follow-up

Eleven public screens were compared with the supplied vectors and captured at1440,768,375 and320px, with600px desktop and500px phone height checks. The receipt records18 detail/flow corrections: cookie action spacing/table widths, stable contents navigation, long-rail keyboard access, primary-link contrast, shared form typography/heights/errors, source Contact/Advertise type and accurate previews, accessible consent, draft departure protection, dialog gutters and safe configured-site intake addresses.

**Current verdict:22 accepted with documented exceptions,1 intentional override,108 Open.** Cookies, Terms, Contributor Agreement, Disclaimer and Editorial Policy gain individual local acceptance. Copyright, Corrections, Contact and Advertise have scoped design/flow evidence but remain Open for actual configured Turnstile and successful provider delivery. No static challenge mockup substitutes for that gate. Current policies and real dates are preserved; licence/legal approval remains an owner decision.

Validation:35 real website-proxy assertions,9 CI workflow/URL tests,91 institutional checks,22 rendered templates/539 policy-body checks, all four app typechecks and fresh API/website builds. Actual browser stories cover required-field and consent errors, reason presets, seven settled contents destinations, cookie settings/focus, FAQ, dated correction-log/article/report navigation and Keep editing/Discard at short widths. Firefox independently verifies the correction flow at desktop and320x500. The exact local article/authors/counters are cleaned;421 archive rows retain their checksum.

Evidence: [document/intake receipt](document-intake-ui-verification.json). Screenshots stay private in ignored reviews. Real provider, full remaining frame/state, HTTPS staging/performance, independent review and operations gates remain. No deployment or indexing change.
