/**
 * Public legal and editorial policies.
 *
 * RULE: every factual statement about what the platform does must be TRUE in the code or in a
 * documented operating process. docs/LEGAL-COMPLIANCE.md maps each claim to its implementation —
 * update that register in the same change whenever you edit a claim here or change data handling.
 *   cookies/storage  backend/src/server/session.ts, components/ReaderTextSize.tsx, workspace/SubmissionEditor.tsx, portal Toast
 *   retention        backend/src/server/cleanup.ts (runs daily)
 *   email            backend/src/server/mail.ts
 *   acceptance       users.terms_accepted_at/terms_version, submissions.declaration_accepted_at
 * When wording changes materially, bump `updated` here and the versions in backend/src/lib/legal.ts.
 * Inline markup: **bold** and [text](href). Blocks: paragraph string, { list }, { table }, { note }.
 * Drafted for PSF's actual practices; not a substitute for review by a qualified lawyer.
 */
export type PolicyBlock = string | { list: string[] } | { table: { head: string[]; rows: string[][] } } | { note: string };
export type PolicySection = { id: string; title: string; body: PolicyBlock[] };
export type Policy = { slug: string; title: string; kicker: string; summary: string; effective: string; updated: string; inShort: string[]; sections: PolicySection[] };

const EFFECTIVE = "2026-10-08";
const SITES = "forumstrategic.com, research.forumstrategic.com and portal.forumstrategic.com";

/* ------------------------------------------------------------------ privacy */

const privacy: Policy = {
  slug: "privacy",
  title: "Privacy Policy",
  kicker: "Legal",
  summary: "What personal data Pakistan Strategic Forum collects, why, who it is shared with, how long it is kept, and your rights.",
  effective: EFFECTIVE,
  updated: "2026-11-04",
  inShort: [
    "You can read public PSF content without an account. Optional analytics and external media stay off unless you allow them.",
    "We never sell or rent personal data. You can reject optional cookies as easily as accepting them.",
    "If you create an account, send an enquiry, subscribe or contribute, we protect your details and retain them as described below.",
    "You can download your data from your Portal account at any time, and ask us to correct or delete it.",
  ],
  sections: [
    {
      id: "who-we-are",
      title: "Who we are and scope",
      body: [
        `Pakistan Strategic Forum (“PSF”, “we”, “us”) publishes ${SITES} (together, the “Services”). We decide how the personal data described here is used and are responsible for it as its controller.`,
        "This policy covers personal data we process through the Services. It does not cover other websites we link to.",
        "For privacy questions, use our [contact form](/contact#message).",
      ],
    },
    {
      id: "what-we-collect",
      title: "What we collect",
      body: [
        "**When you just read.** We do not identify you. Like any website, our servers receive your IP address and browser details with each request; these are used to deliver the page, keep the Services secure and limit abuse (for example, too many requests from one address), and are not used to build a profile of you. Fonts, editorial images and scripts are served from our own domains. Optional external media is controlled by your cookie choices; a provider receives your IP address and browser details only when its content loads. External links take you to the destination’s own service.",
        "**When you create an account** (needed to contribute, review or edit):",
        {
          list: [
            "your name, email address and password — stored only as a one-way Argon2id hash, never in readable form;",
            "a record that you confirmed you are 16 or over and accepted our Terms and this policy, with the date and version;",
            "an optional profile (first and last names, public display name, portrait and cover photos and credits, designation, institution, department, short and full biographies, areas of expertise and up to six social/professional links), plus private programme and graduation details — professional details are **private unless you choose to make them public**;",
            "if you turn on two-factor authentication, its secret key, stored encrypted, and keyed hashes of single-use recovery codes (the codes themselves are shown only when generated);",
            "sign-in sessions: when each started and was last used, its IP address and browser, so you can review and end them; an account-bound hash of a random browser marker helps us recognise repeat sign-ins for security notices;",
            "trusted devices: a hash of a separate random credential, a general browser label, verification and expiry times, and an account-security revision. After an authenticator check, trusted sign-in lasts up to two days by default (the administrator can shorten or disable it). Your password remains required; sensitive actions always require a fresh password and single-use authenticator code. You can decline trust at sign-in or revoke devices in Account. Password, email and authenticator security changes invalidate previous trust;",
            "short-lived sensitive-action verification: a hashed single-use token bound to your account, signed-in session and requested action, expiring after five minutes; authenticator time-step counters prevent code replay;",
            "security records: sign-in and verification attempts, temporary lockouts and grouped abuse-prevention failures.",
          ],
        },
        "**Before your email is verified:** we temporarily hold your application track, name, expertise, institution, designation and password hash. Verification codes are protected with a keyed hash, expire after 10 minutes and stop working after five incorrect attempts. An account is created only after verification.",
        "**Security notices:** successful sign-ins from a browser not recognised for your account in the preceding 30 days generate an email. The notice includes the time in PKT, browser/device type inferred from its browser header and approximate country when a local lookup is available; we never send your IP to a lookup provider. Clearing cookies or changing your account security may prompt another notice. The random recognition cookie cannot sign you in or bypass two-factor authentication. We also send notices when two-factor authentication is enabled or recovery codes are replaced. Enabling two-factor authentication ends other signed-in sessions. These security emails cannot be disabled through optional notification preferences.",
        "**Replacing an authenticator.** We check your current password and a fresh, single-use code from your current authenticator before preparing a replacement. Recovery codes and trusted-device sign-in cannot authorise this change. Your current authenticator and recovery codes remain active until you confirm a code from the replacement app. We hold the inactive setup key encrypted, a hash of its temporary token, your account and session references, a security-revision hash, creation and expiry times, and a bounded incorrect-code counter. A setup is valid for at most ten minutes. Cancellation removes the matching setup; expired setups stop working immediately and are removed by the registered minute cleanup. Password change/reset, turning off two-factor authentication or deactivating/recoverably removing an account also removes pending setups. Confirmation replaces the authenticator and recovery codes, ends other sessions, revokes trusted-device credentials and outstanding verification/reset/action/email-change proofs, and sends a mandatory security notice. The current session is retained without extending its expiry. New recovery codes are shown once and must be confirmed as saved before workspace access continues. Setup keys, temporary tokens, authenticator codes and recovery codes are excluded from security change details, notice emails and self-service exports. QR generation uses PSF’s local browser code; the setup is not sent to an external QR service.",
        "**Changing your account email:** your sign-in address is managed by authorised account administrators under current rank and owner safeguards. A correction requires the administrator’s fresh password and authenticator code and is recorded with its reason. It ends the affected account’s existing sessions, trusted-device credentials and previous verification/reset links. Notices are queued to both addresses; the new address must be verified before it is marked confirmed. You cannot change your own sign-in address through Account. Two-factor authentication cannot be turned off while your role requires it.",
        "**Activity and security records.** We retain administrative and security actions with the acting account’s name, email and roles at that time, the affected item, request path and method, result, IP address, approximate country/city from a local database, and browser/operating-system details. Changes may include before-and-after values and staff reasons. Credential fields, including passwords, verification codes and security tokens, are redacted from recorded change details. Super administrators with the required permissions can inspect and export the activity log; ordinary contributors and peer reviewers cannot. Repeated access denials, verification failures and rate-limit blocks are grouped in 15-minute windows. These essential security records do not depend on Analytics consent; public page views are kept separately under that consent.",
        "**Profile photos and author pages:** portraits and optional 1600 × 400 cover photos are stored separately from editorial media, scanned and stripped of camera/location metadata. Inviting staff may upload a private candidate photo before creating an account; until attached, only that staff member can view it. Authorised account administrators and application staff can inspect the current photo for account assistance or contributor review. A photo becomes publicly accessible only when attached to a public, eligible author profile. Making the profile private removes access through the public photo URL; it cannot recall copies already downloaded. Unattached photos expire after 24 hours and are removed by the next daily cleanup; replaced photos are removed within 48 hours. Photos attached to an account stay until removed or the account is deleted. Old profile usernames remain as redirects so published author links continue to work. Programme, graduation details and application documents never appear on the public author page. Your account email remains private unless you explicitly enable email visibility on a public, eligible profile. ORCID is no longer collected; existing historical identifiers remain in the protected account/editorial record. Profile changes do not rewrite approved publication bylines.\n\n**Photographer gallery:** uploaded originals and camera metadata are private during review. Authorised gallery editors can inspect them for publication decisions. Public photographs show the chosen credit, title, caption, location, date taken, tags and a limited camera-field list; public copies are re-encoded without GPS coordinates or device serial numbers. The original may still contain embedded metadata and is never offered as the public download. Downloads contain the PSF credit strip. Optional view and download counts follow your analytics choice and exclude staff and the photographer; daily keyed visitor hashes expire within 72 hours, and submission network context is removed after 90 days. Monthly upload usage remains in the account record, including uploads later deleted. Deactivation or soft deletion removes public access while retaining the private record for review or restoration. Permanent removal requires an authorised administrator, a typed confirmation and fresh password/two-factor verification; queued file cleanup retries without making retained originals public. Copies already downloaded cannot be recalled.\n\n**Account invitations:** authorised administrators choose roles and may require two-factor authentication. An invitation email and account are saved together. A setup link expires after 72 hours and is invalidated by acceptance, resend or revocation. An authorised administrator may copy an active link for manual delivery; that action is logged without the link. We retain only a token hash and a non-secret link nonce in the invitation record, while the private email queue contains its delivery link. Expired nonces are removed by daily cleanup; invitation status remains with the account. Requests for replacement links create a private staff notification. Recovery codes are hashed; a temporary hashed receipt records whether the latest displayed set has been confirmed as saved. Workspace access remains restricted until confirmation.\n\n**Staff account assistance:** authorised staff can correct professional profile fields and retain private notes about account administration. Account staff can view current profile photos, session activity, coarse browser/device labels and failed sign-in counts; signup countries and session network addresses require a separate permission. Staff can send individual account-related messages from reviewed recipient selections, using the single code-managed PSF email frame. We retain the message in the private delivery queue and record its sender, recipient account and template in the administrative activity log. Recipient eligibility and the sender’s current account permissions are checked again before queued delivery. We record the acting staff member, time and changed field names; notes are limited to staff permitted to manage that account and are not included in the self-service export. Recoverable account removal retains the administration record. Separate privacy requests are reviewed under the applicable retention obligations. If staff reset an authenticator, all signed-in sessions, recovery codes and pending security links are invalidated; the password remains unchanged. A new authenticator is required before workspace access resumes, and a security notice is queued to the account email address.",
        "**Email corrections.** Account holders cannot change their sign-in address directly. Authorised administrators can correct an address after recording a reason and confirming their own password and a fresh authenticator code. A security notice is queued to both the previous and corrected address. Existing sessions, trusted-device credentials and outstanding verification/reset links are invalidated; the account’s password and authenticator remain unchanged. The corrected address must be verified through a single-use link sent to that inbox. We retain the administrator, time, previous/corrected addresses and reason in the protected audit trail. Opening a verification email link alone does not confirm an address.",
        "**Account deactivation and recoverable removal.** You can pause your account after confirming its email, password and, when enabled, a fresh authenticator code. Super Admin accounts require a reviewed handover and cannot be self-deactivated. Deactivation signs out every session and revokes trusted devices, outstanding security links and unfinished invitations; published work and issued cards remain. Authorised administrators can move an account to a recoverable Deleted directory after recording a reason. The user row, roles, editorial history, issued cards and copyright credits are retained; the public profile is switched off. Restoration returns a deactivated record and does not lift a ban, reactivate an old session or make the profile public. User accounts cannot be permanently erased through these controls. A separate privacy request remains available for review of personal-data retention.",
        "**Account access decisions:** we record the staff member, date and reason when access is deactivated or restored. Deactivation ends signed-in sessions and pending security challenges but leaves published work in place. Open peer-review assignments are flagged privately to editors for reassignment. Reactivation requires a fresh sign-in. We send account-access notices to the account email address.",
        "**When you apply as a writer or researcher:** we keep your application, professional background, programme, graduation status, optional registration number and links, together with account-verification and submission IP, approximate country/region/city from a local database, browser/device details, elapsed time for each application attempt, editorial feedback and decisions. No external geolocation provider receives your IP. Only authorised staff can review these records; IP and location details require a separate permission. Staff may see possible matching names or shared application network addresses and compare an email domain with configured institution records. These are manual review indicators; they do not automatically accept, reject or restrict an applicant. Applications for an additional contributor role also retain a snapshot of your professional profile and the agreement versions you accepted; your existing access continues during review. A permanently rejected email is retained as a keyed hash to prevent another application.",
        "**Permanent account restrictions:** we retain the decision, staff member, reason and date, and a keyed email hash to enforce the restriction, including common Gmail address aliases. Private authorship links associate accounts and keyed email hashes with retained publication versions. Work removed from the website remains in the restricted editorial record; eligible co-authored work can remain public with the remaining authors. Open review assignments are cancelled and flagged privately. A restriction notice is sent only when the administrator chooses to notify the user; permanent application rejection is notified separately.",
        "**Historical application writing samples:** previously submitted Article Writer applications may retain their PDF or DOCX sample. New applications use a writing statement and publication links without collecting a writing-sample upload. Historical samples remain format-checked, malware-scanned and private to the applicant and authorised application staff. Peer reviewers and the public cannot access them; they never become publications or media-library files. Samples are retained with the private application record. Unattached uploads follow the seven-day cleanup below; saving a removal or replacement ends staff access to the previous sample immediately.",
        "**Application follow-up:** authorised application staff can ask for more information. We keep the question, your reply and their dates with your private application record. You may attach a JPG, PNG or PDF of up to 5 MB for that specific question. It is format-checked and malware-scanned before it can be opened. Only you and authorised application staff can inspect a submitted attachment; staff source-file downloads need separate account-edit permission. These files are never public or available to peer reviewers. Access ends no later than 30 days after the first subsequent application decision involving the file, and the next daily cleanup removes its copies while retaining a removed-attachment marker with the correspondence. A later decision cannot extend an established deadline. Unsubmitted attachments use the seven-day private-upload cleanup. The correspondence is included in your data export without internal staff account identifiers. Account-related follow-up notices use your registered email.",
        "**Optional application identity documents:** you may upload a student or institutional ID to support a research application. Hide unrelated identity numbers and personal details. The file is malware-checked and stored privately for application verification; it is never published or shared with peer reviewers. A protected page-image viewer is available to application reviewers; downloading the source document requires separate account-edit permission, except when accessing your own file. No persistent preview copy is stored. Access ends no later than 30 days after the first decision involving that file, and the next daily cleanup removes the original, processed copy and application attachment. Resubmitting does not extend that deadline. Account deletion also ends access and schedules the file for the next daily cleanup. Existing protected backups expire on their normal retention schedule.",
        "**Security checks on account forms:** Cloudflare Turnstile verifies the browser when enabled, and receives technical browser information. A breached-password check sends only the first five characters of a SHA-1 hash to Have I Been Pwned; it does not send your email, password or complete password hash. Browser verification is required for production signup and password-reset requests, and after repeated sign-in failures; breached-password checks apply when setting or changing a password through signup, an invitation, Account or a reset link.",
        "**Publication update requests.** Published authors can send proposed changes, reasons and optional supporting PDF or image files to the editorial team. Requests, attachments and dated responses are private to the requester and authorised editors; they are not shown to peer reviewers or included in the general media library. Files are checked for malware and format before opening. Request correspondence is included in the author’s data export without staff account details. It is retained with the publication’s editorial record and removed when deleted editorial content is purged. Unattached uploads are removed after seven days by the daily cleanup. Responses generate workspace notices and optional editorial email under your notification preferences.",
        "**Review records.** We retain structured recommendations, scores, formatted feedback, comments linked to passages in the assigned version, acceptance times and reminder history. Decline reasons and optional suggested replacements are visible only to the reviewer and authorised editors. Review reminders are sent at seven days, two days, the deadline and once overdue; an editor may also send a reminder, at most once in 24 hours. Responses to reviewers and optional response PDFs are private editorial records. Assigned reviewers see their assigned manuscript version and their own previous reviews. Legacy double-blind manuscripts retain anonymised copies; the new academic-plus-PSF review model discloses professional author identity to its assigned reviewers. Identity documents and other reviewers’ identities remain private; authors do not see reviewer identities. Revised manuscripts create new invitations bound to the revised version. Final publication still requires an independent editor.",
        "**Deleted editorial content.** Soft deletion hides a draft, submission or publication and retains its manuscript and saved versions for authorised recovery. Soft deletion does not trigger automatic editorial purging. An independent authorised editor can restore the previous state; returning work to publication also requires publication permission. An administrator with the explicit permanent-deletion permission must confirm DELETE and freshly authenticate before permanently removing editorial content and associated review records. The protected activity log retains the title, owner reference, reason and decision. Exclusively referenced private document copies are removed; failed file removals remain inaccessible and are retried by the retention job. Shared documents, reusable media-library images and recovered archive files are preserved under their separate retention rules. A minimal record of the removed publication URL remains so it cannot reappear through the original archive or a reused address. Immutable activity logs, notifications and delivery records follow their separate retention rules. Retracted papers keep their permanent public notice; content removed by an account ban remains privately retained for audit and legal reasons. Original recovered archive files and reusable media-library images follow their separate preservation rules.\n\n**Drafts and images.** Restoring a saved version creates a new version and does not overwrite review history. Unsent edits may be kept in local storage on your device so you can recover from a connection failure. They are sent to PSF when you save or reconnect, and the local copy is removed after a successful save. Clear site data to remove an offline copy. Contributor images are re-encoded to remove location and camera metadata; draft images require authorised access and become public with the published work.",
        "**Media library and image history.** We store image dimensions, format, creator credit, descriptions, selected crop and focal point, uploader identity and change dates. Uploads are checked for malware and re-encoded to remove camera and location metadata. Public library uploads are public; contributor draft images require authorised access. Replacements keep separate file and metadata versions so saved manuscripts and page revisions can use the earlier image. Images referenced by current content or retained editorial history cannot be deleted from the library. Retained editorial images have no automatic deletion interval; authorised staff can delete unreferenced images and their versions. Previously downloaded public copies cannot be recalled. Identity documents, update-request evidence and inbox attachments remain in their separate protected workflows.",
        "**Co-authorship.** Approved contributors can find eligible contributors by name or profile username. Search results do not disclose email addresses or private profile fields. For new manuscripts, the primary author can directly list up to four registered co-authors on an article or report, or six approved researchers on research. Adding or removing a name generates a workspace notice and an email when the recipient’s notification preferences allow it. It does not record an acceptance response: the submitting author must already have permission to list each co-author. Listed contributors can read the current manuscript; article/report co-authors can also open its referenced images and report PDF under the applicable access rules. We retain attribution, changes and author order with the editorial record. Older article/report invitations retain their acceptance and response history, and older research records retain their submitted external-author fields. Only eligible registered names, or the retained historical author records, enter a submitted byline. The primary author controls editing; authorship concerns should be raised with that author or the editorial team. Published bylines use the approved author record and later changes require the editorial team.",
        "**Saved Admin views.** If you save a listing view, we store its name, filters, visible columns and row count with your account. Filters can include search text you enter. These preferences are private to your account and do not grant access to records; current permissions still apply when you open a view. You can update or remove saved views in the workspace. They remain until removed or your account is deleted. Security logs record that a view changed, without copying its filters or name.",
        "**Staff listing exports.** Staff with the relevant access can download filtered records limited to the fields their current permissions allow. User-directory and activity-log exports are private Excel snapshots; other listing exports use CSV. Research identities remain restricted; exports do not include passwords, security tokens, private document files or private inbox message bodies. Excel requests temporarily retain an encrypted snapshot and the requesting session and network context. The prepared file is encrypted, requires the requesting account’s current access and an active original requesting session, and expires 24 hours after preparation. Pending requests expire within a day; interrupted preparation fails safely. The export worker clears expired files and context on its next run, normally within 30 seconds while operating. Request metadata is removed after 90 days. We record the acting account, section, row count and export status in the activity log, without copying the snapshot or search terms into that event. Downloads remain on the recipient’s device and must be handled under PSF’s confidentiality rules.",
        "**Email delivery feedback.** Our transactional provider reports whether a service email was accepted, delivered, delayed, rejected or marked as spam. We store minimal event identifiers, dates and delivery states for 90 days, without retaining the full provider payload, message subject or tracking data in these event records. Permanent delivery failures and spam complaints pause further mail to that address, including security messages; this does not suspend sign-in. Your account shows a delivery warning. A verified change to another email address or a reviewed removal of the provider’s suppression restores future delivery. We retain keyed mailbox identifiers and their last suppression change to prevent repeat sending and stale replay. Opening and click-tracking events are ignored.",
        "**Workspace notifications.** We store account and editorial updates, links, their creation dates and whether you have read them. The code-managed transactional email frame uses the relevant message details already held for that workflow; security instructions and anonymous-review access restrictions are preserved. Current account permissions and review assignments control access, including notification previews and exports. Optional email preferences and delivery choices are saved to your account; required account and security messages cannot be switched off. Optional email delivery rechecks your preferences and access before sending. Notifications are removed after 90 days by the daily retention job; preferences remain until changed or your account is deleted.",
        "**Optional monthly reads summary.** If you turn this on, we email a summary of the previous calendar month’s consented readership of your currently published work from the first Monday of the month at 08:00 PKT. The summary uses the readership counts already collected under readers’ Analytics choices and does not add tracking. We save your choice, when you turned it on and the most recent month processed to prevent repeat messages. Turning it off clears those two scheduling dates; your preference remains off until you change it. We check current account access, publication visibility and your preference again before sending. Summary notifications and queued emails follow the existing 90-day retention; preferences remain until changed or your account is deleted.",
        "**Newsroom thumbnails.** New uploads are malware-scanned and re-encoded to remove camera and location metadata. Authorised newsroom staff can view private thumbnails; they become public when the update is published. Alt text and image credits accompany the image. Removing an update does not recall a previously published image or copies already downloaded. Unused private newsroom uploads are removed after seven days by the daily retention job; images referenced by saved editorial records are retained with those records.",
        "**Site pages and brand artwork.** Authorised staff can edit page drafts separately from published content. Page previews require the originating staff session and expire after ten minutes; they do not record reader measurement. We retain published revisions, editor identity, changes and reasons for the editorial record. Restoring a revision creates a draft. Brand assets are public library files: raster uploads have camera and location metadata removed, and SVG logos retain only checked paths and shapes. Images used by a draft, published page or retained revision cannot be deleted from the media library.",
        "**Category artwork.** Authorised staff can upload public topic and collection images. These uploads are malware-scanned and re-encoded to remove location and camera metadata. Plain SVG icons are checked against a restricted list of shapes and converted to PNG; their original SVG files are not stored or served. Alt text and credits are public. Images referenced by categories or saved editorial records cannot be deleted from the media library. Category changes retain former URLs. Category and tag changes retain an administrative audit record. Tag renames, merges and removals change current views while preserving saved editorial versions.",
        "**Event reports.** A contributor can submit an event date, city, venue and partner organisations for editorial review. New conference, roundtable and seminar reports require the contributor’s confirmation that participants agreed to publication of the summary. That confirmation is retained privately with the manuscript and its versions; it is an author attestation, not a separately collected participant signature. Only approved event details are included on the public report page. Keep private participant contact details out of the summary.",
        "**Research and report files.** We store uploaded documents privately on PSF’s hosting infrastructure. Files are checked for their format and scanned for malware before they can be opened. Viewing copies remove document author metadata; authors and reviewers remain responsible for removing identifying details from the content itself. Legacy manuscripts retain their original double-blind rules: title pages are restricted to their uploader and authorised staff with identity access, and reviewers receive the anonymised manuscript and assigned supplementary files. New manuscripts use an academic reviewer and a PSF reviewer who can see the authors’ submitted professional names and institutions. Ethics letters stay private to the author and authorised staff. Authors do not receive reviewer names or account identifiers under either model. Annotated reviews are shared with the author only after the review is submitted. On publication, approved report files and supplementary materials become downloadable with the work. Research downloads combine the reviewed manuscript with a PSF publication record containing the approved authors, dates, identifiers and licence where assigned. Private publication proofs are restricted to authorised editorial staff. Generated PDF copies are cached on our infrastructure for up to 30 days and can be regenerated from the retained approved records. Title pages and annotated reviews remain private. Public publication records include author names, submitted co-author affiliations, references and research statements; account profile details are included only under the applicable public-profile and approved-authorship rules. Unpublishing removes access through our public download endpoint, but cannot recall copies readers have already downloaded.",
        "**Contributor applications.** New writer applications collect areas of expertise, independent or institutional affiliation, an optional designation, a writing statement and optional publication/profile links. They do not request a writing-sample file. New research applications require an institution, designation, programme, research background and a private student or institutional ID up to 5 MB. Enrolled applicants provide an expected graduation year and roll number; graduates may optionally provide a roll number. Faculty/professionals do not provide a graduation year or roll number. New applications do not collect an ORCID iD. Photographer applications collect one to four public social/portfolio links and four declarations about original work, sensitive content, licensing and the Contributor Agreement; the server records each declaration’s acceptance time and the applicable policy version. They do not request a city, institution or expertise. Historical applications retain the fields and confidentiality rules recorded when they were submitted.",
        "**When you contribute or review:** applications to write or review, manuscripts and every saved version, notes to editors, your declaration and acceptance of the [Contributor Agreement](/contributor-agreement), reviews, and the editorial decisions on them. We also retain the latest submission’s IP, approximate location, browser and device for security; only authorised staff with the relevant permission can inspect that context. Aggregate country and region totals may be shown in staff analytics without names or network addresses. Legacy manuscripts retain double-blind review. For new manuscripts, the academic and PSF reviewers can see author names and institutions; authors cannot see reviewer identities.",
        "**When you subscribe to the briefing:** your email address, when you subscribed (after confirming you consent), and when you confirmed by email.",
        "**Public enquiries.** Contact, correction, advertising and copyright forms store the details you submit, the source page and time, and your permission to respond where requested. Advertising enquiries require your name, work email, international phone number, company, industry and message; a website is optional. We retain the accepted Terms and Privacy versions with new advertising enquiries. Copyright requests also retain the rights-owner details, good-faith statement and typed signature. Authorised staff can assign a message, add private notes and reply by email. Requests and supporting files are not published. A correction note approved for publication appears on the affected publication.",
        "**Advertising administration.** Authorised staff may retain an advertiser’s contact name and email, enquiry reference, campaign notes, booking windows and creative files. Contact details and internal notes are not published. Creatives are malware-scanned and re-encoded to strip camera and location metadata; they become publicly accessible only while an active placement is running. Pausing, ending or archiving a campaign ends future public image access, but cannot recall downloaded copies. Unused uploads are removed after seven days; creatives referenced by a saved campaign remain with its record. Topic targeting uses the topic or article page being viewed and does not profile individual visitors. Recoverable deletion hides a campaign while retaining its record and booked windows. Authorised permanent deletion requires a typed confirmation and fresh password/two-factor verification, removes private campaign details and exclusively used creatives, and retains a minimal protected audit snapshot. Failed file removals remain inaccessible and queued for cleanup; creatives used by another saved campaign are retained.",
        "**Optional readership measurement.** If you allow Analytics, PSF records public page views, engaged reads, scroll depth, time on the page, share and download actions, search terms and results, and interactions with the globe, newsroom and public forms. We store the time, IP address, a daily-changing keyed hash of IP and browser header, approximate country/region/city from a local lookup, coarse device/browser/OS/screen groups, the referring site name and campaign tags. Full referrer URLs, account emails and raw browser headers are not stored in these events; sensitive-looking search terms are excluded. Known bots, prefetches, staff and own-author readership are excluded. A read requires ten visible seconds or scrolling a quarter of the page, with one read per IP and publication in 24 hours. No historic readership is invented. Optional measurement remains off on sign-in, account, staff, preview and ID-verification screens.",
        "**Visitor statistics and access.** With Analytics consent, a signed random psf_vid cookie helps distinguish new and returning visits for up to 12 months, ending no later than your current consent. It is not an account credential and does not follow you across other websites. Sessions end after 30 minutes of inactivity. Authorised staff see aggregate reports; access to raw visitor IP details requires a separate permission. Contributors see aggregate readership of their own publications. Public pages may rank measured readership. If enabled, the advertising page shows rounded totals from 30 complete days of consent-based analytics, average daily readers, mobile page-view share and broad reader countries. A minimum of 20 measured readers on at least one day and at least 300 summed daily readers is required; small country groups are hidden. Daily readers are not distinct monthly people. No visitor identifiers, individual activity or raw network addresses appear in this public summary. Rejecting or withdrawing Analytics stops new measurement and removes the optional visitor cookie. If configured by PSF, Google Analytics also loads only after current Analytics consent. Google receives your IP address, browser details and the public page path. PSF does not supply your account identity, form entries, query strings or URL fragments to this integration. Advertising storage, Google signals and advertising personalisation are disabled. The optional tag runs in a separate document that is removed when consent is withdrawn or cannot be checked; PSF-prefixed Google Analytics cookies are cleared on withdrawal. These cookies expire no later than the current consent. Google’s own retention and processing terms apply to information it has already received.",
        "**Provider configuration.** Super administrators can manage public provider identifiers and encrypted service credentials. Credential values are write-only after saving; connection tests contact only the selected provider and record status without recording its credentials or error bodies. Public security widgets use Cloudflare Turnstile; these essential checks are independent of optional analytics.\n\n**Videos, editorial embeds and official channels.** Articles can include public YouTube videos or X posts under the same optional consent choices. PSF uses the YouTube Data API to display public video titles, descriptions, dates, thumbnails, playlist membership and YouTube view counts. Metadata is refreshed periodically or removed within 30 days. Thumbnails are delivered through PSF so viewing a card does not contact YouTube from your browser. Opening the consented player or following a channel link connects to that provider. We do not request access to your Google account or upload videos on your behalf. For questions about the catalogue, use [Contact](\/contact).",
        "**Optional advertising measurement.** If you allow Analytics, we record first-party ad impressions and clicks, the time, approximate country from a local lookup, device category, IP address and a daily-changing keyed hash of IP and browser header. No IP is sent to a location service. An impression requires half the creative to be visible for at least one second; known bots, prefetches and signed-in staff are excluded. Ad links pass through PSF to the advertiser’s saved HTTPS destination. Rejecting or withdrawing Analytics stops measurement without hiding the ad or preventing the link from working. Reports contain totals rather than reader IPs or identifiers. Campaign totals may be grouped by public page. These page count records contain no reader identifiers, query strings or full referrers. No new visitor cookie is needed for these counts.",
        "**Enquiry security.** Production forms require Cloudflare Turnstile verification. We keep an approximate country from a local database when available and keyed, non-readable hashes of the sending email and network address for spam prevention. We also retain the validated source IP and approximate region/city when a local database provides them, for the configured security-retention period of at most 90 days. IP visibility and search require a separate staff permission. Expired IP, region and city are hidden immediately at read time and removed by bounded cleanup; the original message, consent versions and coarse country remain in the correspondence record. We do not send the address to an external location service or store precise coordinates. Marking a message as spam can block later messages from those identifiers; authorised staff can clear those blocks. Optional correction attachments are limited to PDF, JPG or PNG files of up to 10 MB; they remain private and must pass security checks before staff can download them. Download links expire and require a currently authorised staff session.",
        "**When you report a problem** with an article: the article, your reason and details, and your account if you were signed in.",
        "**Measurement retention.** Daily cleanup truncates measurement IP addresses after at most 90 days (IPv4 to the network’s first three octets, IPv6 to its first 48 bits). Raw measurement events are removed after 13 months; daily totals are retained without a fixed expiry. Read-deduplication hashes expire after 24 hours. View and replay receipts expire within two hours of use, and inactive session records expire after 30 minutes. Expired records are cleared by daily cleanup. Administrative audit records follow their separate retention policy.",
        "**Cookie choices:** after you choose Accept all, Reject non-essential or specific settings, we store those categories, the policy version and the choice and expiry times in **psf_consent** on your browser for 12 months. It contains no account or visitor identifier. The [Cookie Policy](/cookies) explains how to change or withdraw your choices.",
        "**ID card verification.** A card’s private verification link displays its ID, active status and, only while active, designation. It does not display a holder name, contact details or staff reason. Verifying a known card records the time and an approximate country inferred from the connection address using a local country database, when available; otherwise country is unknown. No IP address, browser identifier or cookie is stored with the scan. Counts and country totals support abuse monitoring. Staff changes are audited, and card details lock after the first scan.",
        "**When staff act on the platform:** editors, moderators and administrators leave an audit trail (who did what, when, from which IP address and browser) so that decisions are accountable.",
        "We do not ask for, and ask you not to send us, sensitive data such as health information, religious beliefs or national identity numbers.",
      ],
    },
    {
      id: "why",
      title: "Why we use it, and our legal bases",
      body: [
        "Where the EU or UK GDPR applies to you, we rely on the legal bases below. Elsewhere, including in Pakistan, we apply the same standards.",
        {
          table: {
            head: ["Purpose", "Data", "Legal basis"],
            rows: [
              ["Running your account and signing you in", "Account, sessions", "Performing our agreement with you"],
              ["Editorial and peer-review work", "Submissions, reviews, declarations, decisions", "Performing our agreement; our legitimate interest in a reliable editorial record"],
              ["Keeping the Services secure and preventing abuse", "IP addresses, sessions, security records, audit trail", "Legitimate interests"],
              ["Service emails (verification, password reset, decisions, review invitations)", "Name, email address", "Performing our agreement"],
              ["Optional campaign measurement", "Impressions, clicks, IP, daily visitor hash, country and device category", "Your consent — withdraw it in Cookie settings"],
              ["The PSF briefing", "Email address, consent record", "Your consent — withdraw it any time with the unsubscribe link"],
              ["Handling reports, corrections and legal complaints", "Report and complaint details", "Legitimate interest in accurate, lawful publishing"],
              ["Complying with the law and defending legal claims", "As required", "Legal obligation; legitimate interests"],
            ],
          },
        },
        "We do not target advertisements using personal profiles or sell reader data to advertisers. Optional campaign measurement uses your Analytics consent. We make no automated decisions that have legal or similarly significant effects on you.",
      ],
    },
    {
      id: "sharing",
      title: "Who we share it with",
      body: [
        "We do not sell or rent personal data. We share it only with service providers that process it on our instructions to run the Services:",
        {
          list: [
            "**Hosting** — the servers and database we rent from our hosting provider;",
            "**Email and correspondence** — Resend sends our service emails and briefing and hosts our PSF Editorial inbox. It processes sender and recipient addresses, message content and delivery information. Namecheap forwards mail addressed to our configured PSF mailbox into that inbox; it also handles the address and message during forwarding;",
            "**Backups** — an object-storage provider that holds copies of our database for recovery.",
          ],
        },
        "Editors may check source-link availability from the PSF server. This requests the source address you supplied and any public redirects, without sending account cookies or manuscript text. The linked website can receive the requested address and the server’s network address; editors see a status result, not a downloaded copy of the source.",
        "Published work is public by design: when your article or paper is published, your name appears with it, and your profile does if you made it public. Reviewers' identities are never published.",
        "We may disclose information where the law requires it (for example, a valid court order), or where necessary to protect people's safety, the security of the Services or our legal rights. Where the law allows, we will tell you first.",
        "If PSF is reorganised or transferred, personal data may pass to the successor, which must honour this policy.",
      ],
    },
    {
      id: "retention",
      title: "How long we keep data",
      body: [
        "These periods are enforced automatically by a daily deletion job unless marked otherwise:",
        {
          table: {
            head: ["Data", "How long"],
            rows: [
              ["Account invitations", "Setup links expire after 72 hours; invitation status is retained with the account until deletion"],
              ["Two-factor recovery-code hashes", "Until regenerated, two-factor authentication is disabled or the account is deleted; used codes cannot be reused"],
              ["Inactive authenticator replacement setups", "Valid for at most ten minutes. Matching cancellation and specified account-security changes remove the pending setup; expired rows are removed by the minute cleanup. Expired keys cannot be confirmed even if cleanup is delayed."],
              ["Pending email changes", "Completed or cancelled requests are removed immediately; expired requests are removed by the next daily retention run (within 24 hours of expiry)"],
              ["Unverified signup details", "Expire after 24 hours and are removed by the next daily retention run (within 48 hours)"],
              ["Application identity documents", "Access ends no later than 30 days after the first decision involving that file (or at account deletion); originals and processed files are removed by the next daily cleanup, within 24 hours"],
              ["Contributor applications", "Kept as the application and editorial decision record until account deletion"],
              ["Permanently blocked email hash", "Retained to enforce permanent restrictions and rejection, including common Gmail aliases; the original email is not stored in this blocklist"],
              ["Account and profile", "Until your account is deleted"],
              ["Trusted-device credentials and sensitive-action proofs", "Trust expires within two days of authenticator verification, or sooner when revoked or the security policy is shortened. Action proofs expire within five minutes and can be used once. Expired or revoked credential records are deleted after 30 days; immutable security audit entries remain separately."],
              ["Sign-in sessions (IP address, browser and security-recognition hash)", "Deleted 30 days after the session expires or is ended; browser recognition checks only the preceding 30 days"],
              ["Email verification and password-reset links", "Deleted 7 days after they expire"],
              ["Security aggregation counters", "Grouped into the retained activity log after each 15-minute window, then removed after that append succeeds; interrupted processing retains counters for retry"],
              ["Rate-limiting records (may include your IP address)", "Removed by the daily cleanup within 24 hours after their rate-limit window expires"],
              ["Workspace notifications", "Removed after 90 days by the next daily retention run"],
              ["Notification preferences", "Until you change them or your account is deleted"],
              ["Optional monthly reads summary scheduling", "The preference remains until changed or the account is deleted. Turning it off clears its opt-in date and most-recent processed month. Summary notifications and queued emails follow the existing 90-day retention."],
              ["Email delivery feedback", "Minimal signed events removed after 90 days; keyed suppression records remain to prevent repeat mail and stale replay"],
              ["Email-delivery queue copies", "Deleted after 90 days; correspondence saved in an editorial enquiry remains with that record"],
              ["Direct PSF mailbox correspondence", "Kept separately in our staff inbox; the website’s 90-day email-queue cleanup does not delete these messages. You may request review or deletion through the contact form. Records needed for editorial accountability or legal claims may be retained."],
              ["Unconfirmed briefing sign-ups", "Deleted after 30 days"],
              ["Briefing unsubscribes", "Kept only as a do-not-email record, so we never email you by mistake"],
              ["Unused private newsroom thumbnails", "Removed after seven days by the next daily retention run; images referenced by drafts or saved editorial versions are retained"],
              ["Unattached document uploads", "Removed after seven days by the next daily retention run; files referenced by saved editorial versions are retained with that record"],
              ["Submissions, reviews, declarations and decisions", "Kept as the editorial record. If your account is deleted, your name and email are removed from your account and your profile is deleted"],
              ["Published work", "Remains published as part of the public record, subject to our Editorial and Corrections policies"],
              ["Individual card verification scans", "Time and country retained for 90 days, then removed by the daily cleanup once included in the daily audit total. If aggregation is interrupted, cleanup waits for it to succeed."],
              ["Card records and daily scan totals", "Retained for card validity and accountability; staff can deactivate cards but cannot delete them. Daily audit totals contain no visitor IP or browser identifier."],
              ["Enquiries, attachments, replies and internal history", "Retained as correspondence and, where relevant, an editorial or rights record. There is currently no automatic deletion interval. You may request review or deletion through the contact form; records needed for legal claims or editorial accountability may be retained."],
              ["Advertising campaigns and contacts", "Retained for correspondence and booking accountability; there is currently no automatic campaign deletion interval. Unreferenced creative uploads are removed after seven days by the next daily cleanup."],
              ["Enquiry spam-block hashes", "Retained until an authorised staff member clears the block"],
              ["Temporary account export snapshots", "Private download access expires after 24 hours; encrypted snapshots and link verifiers are cleared on the next background worker run. Request metadata is removed after 90 days."],
              ["Account deletion-request correspondence and onboarding progress", "Retained with the account; no automatic deletion interval. Staff audit records remain separately retained."],
              ["Staff audit trail", "Kept for accountability and security; it cannot be altered or deleted by the application"],
              ["“Who is editing” indicators in the staff CMS", "Deleted within a day"],
              ["Application and server logs", "Size-limited and rotated automatically, so older entries are overwritten; we avoid writing personal data such as email addresses to them"],
              ["Database backups", "Kept for up to 30 days, then overwritten"],
            ],
          },
        },
      ],
    },
    {
      id: "your-rights",
      title: "Your choices and rights",
      body: [
        "**Things you can do yourself, any time:** request a JSON copy of your data (Portal → Account → **Request data export**); edit your profile and make it public or private; see and sign out of your sessions; change your password, confirm an administrator-corrected email address and turn on two-factor authentication; and unsubscribe from the briefing with the link in every issue.",
        "**Private account exports.** We prepare an encrypted temporary snapshot of your own account, profile, contribution records, version history and preferences. Credentials, staff-only notes and other people’s private reviewer identities are excluded. We email a private link that expires 24 hours after preparation; signing in to the requesting account is also required. Account or permission changes can invalidate an earlier export. Access ends at expiry; the background worker clears the snapshot and link verifier on its next run, normally within a minute while the service is operating. Export request and delivery metadata is retained for up to 90 days. Downloaded copies are under your control and should be kept private.",
        "**Account deletion requests.** Portal → Account records a request for staff review. You can withdraw an open request. Relevant authorised staff can read your request and record a response; we notify you of updates. Sending or closing a request does not itself erase your account, alter access or remove published work. Published work and editorial records remain unchanged during review. Request correspondence is retained with the account and audit history; there is no automatic purge interval for that correspondence.",
        "**Getting started.** Your contributor checklist derives profile and first-piece progress from your existing account. It stores whether you marked the current Contributor Agreement as read and whether you hid the checklist. Marking it as read is separate from legally accepting the agreement when you join or submit work.",
        "**Things you can ask us to do:** correct inaccurate data; delete your account and personal data; restrict or object to a particular use; withdraw consent; or receive your data in a portable format.",
        `Use our [contact form](/contact#message) with the email address on your account; we may ask you to verify ownership. We reply within 30 days. When we delete an account we remove your name, email address and profile; we keep the editorial record of submissions and reviews and the audit trail, because they are needed for accountability and to defend legal claims, and we will tell you if anything else must be kept by law.`,
        "If you are in the EU or UK and are unhappy with our response, you can complain to your data protection authority. We would appreciate the chance to resolve it first.",
      ],
    },
    {
      id: "security",
      title: "How we protect it",
      body: [
        "All connections use HTTPS. Passwords are hashed with Argon2id; two-factor secrets are encrypted; sign-in cookies cannot be read by page scripts; the application connects to its database with the minimum privileges it needs; staff sessions expire within 8 hours (or 1 hour without use), and administrators may apply shorter limits; repeated failed sign-ins are slowed and locked out; and staff actions are written to an audit trail the application cannot modify.",
        "No system is perfectly secure. If a breach is likely to affect your rights, we will tell you and the relevant authorities as the law requires.",
      ],
    },
    {
      id: "international",
      title: "Where data is processed",
      body: [
        "PSF is based in Pakistan. Our servers and some providers (for example email delivery) may be in other countries, including the United States and the European Union. We choose providers that protect data to a standard consistent with this policy and, where the GDPR applies, use appropriate safeguards such as standard contractual clauses.",
      ],
    },
    {
      id: "children",
      title: "Children",
      body: ["The Services are for adults and students aged 16 or over. Account sign-up requires confirming you are 16 or over. If you believe a child under 16 has given us personal data, contact us and we will delete it."],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: ["We will post any change here and update the date at the top. If a change materially affects how we use your data, we will email account holders before it takes effect."],
    },
  ],
};

/* ------------------------------------------------------------------ cookies */

const cookies: Policy = {
  slug: "cookies",
  title: "Cookie Policy",
  kicker: "Legal",
  summary: "How essential cookies and optional choices work, what is stored on your device, and how to change your settings.",
  effective: EFFECTIVE,
  updated: "2026-11-03",
  inShort: [
    "Essential cookies keep sign-in and security working and remember your cookie choices.",
    "Analytics, social-media embeds and video are separate optional categories. They stay off until you allow them.",
    "Accept all and Reject non-essential are equally available. Change or withdraw a choice in Cookie settings at any time.",
  ],
  sections: [
    {
      id: "cookies-we-use",
      title: "Cookies we use",
      body: [
        {
          table: {
            head: ["Name", "Set when", "Purpose", "Lasts"],
            rows: [
              ["psf_ga / psf_ga_PROPERTY_ID (optional)", "A supported public page after current Analytics consent, only if Google Analytics is configured", "Google Analytics first-party measurement cookies, with advertising features disabled. No PSF account ID, form entry, query string or fragment is supplied by PSF.", "At most 12 months and no later than current consent; removed by PSF when Analytics is withdrawn."],
              ["psf_vid (optional)", "A public visit after Analytics is allowed", "A signed random first-party visitor marker used only to distinguish returning visits. Host-scoped, SameSite=Lax and Secure on HTTPS. It does not authenticate an account.", "Up to 12 months, never beyond the current consent expiry. Removed when Analytics is withdrawn."],
              ["psf_consent", "You save a cookie choice", "Remembers the categories you allowed, the policy version and the choice and expiry times. It has no account or visitor identifier, uses SameSite=Lax and Secure on HTTPS, and applies to this website host.", "12 months from your last saved choice. An expired or outdated version asks again; optional features stay off until a new choice."],
              ["__Secure-psf_session (or __Host-psf_session)", "You sign in", "Keeps you signed in on the PSF website host where you sign in. Production and staging use separate host-only sessions. It holds a random token only — no personal details — and is marked HttpOnly (page scripts can't read it), Secure (HTTPS only) and SameSite=Lax.", "Readers and contributors: up to 30 days, ending after 7 days without use. Staff: at most 8 hours, ending within 1 hour without use. Administrators may set shorter session limits. Removed when you sign out."],
              ["__Secure-psf_browser (or __Host-psf_browser)", "After successful sign-in", "An essential security marker that avoids repeated new-browser notices for the same account. It holds a random value; the server stores only an account-bound keyed hash with session records. HttpOnly, Secure and SameSite=Lax. It grants no access and does not replace password or two-factor checks.", "30 days from successful sign-in; remains after sign-out. Clearing site cookies removes it. Recognition hashes follow session retention and are never used for analytics."],
              ["psf_trusted_device / __Host-psf_trusted_device", "After a fresh authenticator check, unless you decline device trust", "Host-only, HttpOnly, Secure on HTTPS. Remembers an authenticator-verified device; never measures browsing activity. Revoke trust in Account.", "At most two days from verification, never extended by password-only sign-in. Administrators can shorten or disable it; security changes invalidate it."],
            ],
          },
        },
        "These cookies provide the sign-in or preference service you request. The consent record is stored only after a choice. Rejecting optional cookies does not prevent reading public content or using essential account features.",
        "The optional categories are Analytics (PSF readership and, if configured, Google Analytics), Social media (X and Instagram embeds) and Video (YouTube embeds). Analytics may set the optional psf_vid and PSF-prefixed Google Analytics cookies after you allow it. A configured Google Analytics tag can load immediately on supported public reading pages after you allow Analytics. Social and video providers load when their consented content is displayed.",
      ],
    },
    {
      id: "browser-storage",
      title: "Other browser storage",
      body: [
        {
          table: {
            head: ["Name", "Where", "Purpose"],
            rows: [
              ["psf:draft:<account>:<draft>", "Your browser’s local storage", "Keeps unsaved contributor manuscripts and settings on this device for recovery after a failed save. Cleared after a successful save or when you discard the recovery copy or clear site data. Restored work is sent to PSF when saved."],
              ["psf:recent-searches", "Your browser’s local storage", "Remembers up to five searches you open or submit on this device. Clear them in the search panel or by clearing site data. Common sensitive patterns such as email addresses and phone numbers are excluded. The saved list is never sent to PSF; selecting an entry sends that search normally."],
              ["psf:reading-size", "Your browser’s local storage", "Remembers the reading text size you choose with A−, A or A+. It stays on this device until you clear site data and is never sent to PSF."],
              ["psf:saved-papers", "Your browser's local storage", "A legacy preference from the retired saved-library feature. The current website neither reads nor writes it. It remains on your device until you clear this site’s data and is never sent to PSF."],
              ["psf-portal-flash / psf-cms-flash", "Session storage, in the Portal and the staff CMS", "Shows a one-time confirmation (for example “Draft saved”) after a page change, then is cleared."],
            ],
          },
        },
      ],
    },
    {
      id: "third-parties",
      title: "Third parties",
      body: ["When configured and allowed, Google Analytics receives the public page path, IP address and browser information for measurement. Advertising storage, Google signals and advertising personalisation are disabled. PSF does not send account identifiers, form values, query strings or fragments. Withdrawing Analytics removes the optional measurement document, stops new work in it and clears its PSF-prefixed first-party cookies. Information already received by Google is subject to Google’s terms and retention. YouTube players in articles and the video library, and the official player API, load only after you open a video and allow Video cookies, using youtube-nocookie.com for playback. If you also allow Analytics, PSF records a playback event when the player reports that playback has started. X and Instagram posts load near the visible page only after you allow Social media cookies. When external content loads, the provider receives your IP address and browser details and may use its own storage. Turning the category off removes its players or posts. Links take you to the destination service. See the [YouTube Terms of Service](https://www.youtube.com/t/terms), [Google Privacy Policy](https://policies.google.com/privacy), [X Privacy Policy](https://x.com/en/privacy) and [Instagram Privacy Policy](https://privacycenter.instagram.com/policy/)."],
    },
    {
      id: "control",
      title: "Your control",
      body: ["Use Cookie settings in the footer or the button below to review your choices. Turning a category off removes its embedded content and stops optional loading on this page. A change is shared with other open tabs where supported and checked when a tab becomes active. Existing third-party cookies cannot be removed by PSF; clear them in your browser if you wish.", "Your choice expires after 12 months. A changed policy version asks you again, with optional categories off. The API rejects old consent immediately; open pages refresh the policy when focused and every 30 seconds while visible. Optional features stay off if the current policy cannot be checked. If your browser cannot save the record, the site explains the problem and keeps optional features off; you can continue reading. Blocking essential session cookies prevents sign-in.", "You can also delete cookies and site data in your browser settings. Clearing the consent record causes the choices to be shown again."],
    },
  ],
};

/* -------------------------------------------------------------------- terms */

const terms: Policy = {
  slug: "terms",
  title: "Terms of Use",
  kicker: "Legal",
  summary: "The agreement that governs your use of Pakistan Strategic Forum's websites, PSF Research and the PSF Portal.",
  effective: EFFECTIVE,
  updated: "2026-10-18",
  inShort: [
    "PSF publishes analysis for information only — not professional advice — and is independent of any government or armed force.",
    "Quote and share with credit and a link; ask before republishing whole pieces.",
    "You are responsible for what you post; don't break the law, harm others, or share classified or unlawfully obtained material.",
    "The Services are provided “as is”, and our liability is limited as far as the law allows.",
  ],
  sections: [
    {
      id: "agreement",
      title: "The agreement",
      body: [
        `These Terms of Use (“Terms”) are an agreement between you and Pakistan Strategic Forum (“PSF”, “we”, “us”) covering ${SITES} and related services (the “Services”). By using the Services you agree to these Terms. If you create an account, you confirm this by ticking the box at sign-up, and we record the date and version you accepted.`,
        "These documents also form part of the agreement: our [Privacy Policy](/privacy), [Cookie Policy](/cookies), [Disclaimer](/disclaimer), [Copyright & Takedown policy](/copyright), [Editorial Policy](/editorial-policy) and, if you submit work, the [Contributor Agreement](/contributor-agreement). If you do not agree, please do not use the Services.",
      ],
    },
    {
      id: "eligibility",
      title: "Eligibility and accounts",
      body: [
        "You must be at least 16 to create an account or subscribe. If you use the Services for an organisation, you confirm you may bind it to these Terms.",
        "Keep your details accurate and your password private; we strongly recommend two-factor authentication, and staff and reviewers are required to use it before accessing their tools. You are responsible for activity under your account. Use the [contact form](/contact?reason=Technical+issue#message) promptly if you suspect unauthorised use.",
        "You may stop using the Services and ask us to close your account at any time.",
      ],
    },
    {
      id: "acceptable-use",
      title: "Acceptable use",
      body: [
        "You must not use the Services to:",
        {
          list: [
            "break any law, including the Prevention of Electronic Crimes Act 2016, the Official Secrets Act 1923, and laws on defamation, privacy and intellectual property;",
            "submit or share **classified information**, information obtained unlawfully, or details whose publication could endanger lives, ongoing operations or private individuals;",
            "harass, threaten, incite violence or hatred against, or abuse anyone, or publish anyone's private information;",
            "submit plagiarised, fabricated or deliberately misleading material, or impersonate any person or organisation;",
            "access accounts or data that are not yours, probe, scan or test the vulnerability of our systems without permission, or get around security or rate limits;",
            "scrape or crawl in a way that ignores our robots.txt or degrades the Services for others;",
            "send spam or use the Services for undisclosed advertising or political campaigning.",
          ],
        },
        "If you find a security vulnerability, report it privately through the [contact form](/contact?reason=Technical+issue#message) and give us reasonable time to fix it.",
      ],
    },
    {
      id: "our-content",
      title: "Our content and how you may reuse it",
      body: [
        "The Services, their design, the PSF name and emblem, and the articles, research, maps and data we publish are owned by PSF or our contributors and licensors, and are protected by copyright and other laws.",
        "Unless a page or paper states another licence:",
        {
          list: [
            "you may read and share links to anything, and print or save copies for personal, non-commercial use;",
            "you may **quote** reasonable extracts, with credit to the author and Pakistan Strategic Forum and a link to the original;",
            "you need our written permission, requested through the [contact form](/contact?reason=Editorial#message), to **republish a whole article**, translate it, or use our content commercially;",
            "you may not use the PSF name or emblem in a way that suggests our endorsement or affiliation.",
          ],
        },
        "Where a research paper carries its own licence (for example a Creative Commons licence), that licence applies to the paper. Search engines and AI systems may access public pages in line with our robots.txt.",
      ],
    },
    {
      id: "your-content",
      title: "What you submit",
      body: [
        "You keep ownership of what you submit. The licence you give PSF, and the promises you make about your work, are set out in the [Contributor Agreement](/contributor-agreement), which you accept when you submit. Reports, applications and messages you send us may be used to operate and improve the Services.",
        "You are responsible for your submissions and must have the rights to everything in them. We may review, edit for clarity and accuracy, decline, unpublish or remove any submission or content in line with our Editorial Policy, without obligation to publish anything.",
      ],
    },
    {
      id: "moderation",
      title: "Moderation, suspension and termination",
      body: [
        "We may hide or remove content, and suspend or close accounts, that we reasonably believe breach these Terms or the law, put others at risk, or expose PSF to legal liability. Every such action is logged. Where appropriate and lawful, we will tell you why, and you may ask us to review the decision by replying to that message.",
        "Sections that by their nature should survive termination — including 4, 5, 8, 9, 10 and 12 — continue to apply.",
      ],
    },
    {
      id: "disclaimers",
      title: "Information only — no advice, no affiliation",
      body: [
        "PSF publishes news, analysis and research for information and public understanding. Nothing on the Services is legal, financial, investment, security, military or other professional advice, and you should not rely on it as such. Opinion pieces and research reflect their authors' views, not necessarily PSF's.",
        "**PSF is independent.** It is not part of, affiliated with, endorsed by, or speaking for the Government of Pakistan, the Pakistan Armed Forces, ISPR or any other government, military or intelligence body, unless a piece clearly says otherwise.",
        "Open-source (OSINT) assessments, forecasts and maps are estimates based on publicly available information, with stated confidence levels, and may be incomplete or overtaken by events. More detail is in our [Disclaimer](/disclaimer).",
      ],
    },
    {
      id: "warranty",
      title: "No warranty",
      body: [
        "We work hard to be accurate and to correct mistakes openly, but to the fullest extent the law allows the Services and all content are provided **“as is” and “as available”**, without warranties of any kind, express or implied, including accuracy, completeness, timeliness, fitness for a particular purpose, non-infringement, or that the Services will be uninterrupted, secure or free of errors or harmful components.",
      ],
    },
    {
      id: "liability",
      title: "Limitation of liability",
      body: [
        "To the fullest extent the law allows, PSF, its editors, contributors, volunteers and service providers will not be liable for any indirect, incidental, special, consequential or punitive loss, or for loss of profits, revenue, data, goodwill or opportunity, arising from or related to the Services or any content — including decisions you make in reliance on it — even if we were told such loss was possible.",
        "Our total liability for any claim relating to the Services is limited to the greater of the amount you paid us for the Services in the 12 months before the claim (if any) or PKR 10,000.",
        "Nothing in these Terms excludes or limits liability that cannot be excluded or limited by law, such as liability for fraud, or for death or personal injury caused by negligence, or rights you have as a consumer that cannot be waived.",
      ],
    },
    {
      id: "indemnity",
      title: "Your responsibility to us",
      body: [
        "If you breach these Terms or the Contributor Agreement, or your submission infringes someone's rights or the law, you agree to compensate PSF for reasonable losses, costs and legal fees that result from third-party claims, to the extent the law allows. We will tell you promptly about any such claim and let you take part in defending it.",
      ],
    },
    {
      id: "third-party",
      title: "Links and third-party services",
      body: ["The Services link to other websites, including archived copies of earlier publications, and rely on third-party providers. We are not responsible for their content, availability or practices, and a link is not an endorsement."],
    },
    {
      id: "law",
      title: "Complaints, governing law and disputes",
      body: [
        `For legal complaints (including defamation or privacy concerns about content), use the [contact form](/contact#message) with the page link, what you object to and why, and your contact details; copyright notices follow our [Copyright & Takedown policy](/copyright). We aim to acknowledge within five working days.`,
        "Before starting any legal proceedings, both sides agree to try to resolve the dispute informally for at least 30 days after written notice.",
        "These Terms are governed by the laws of the Islamic Republic of Pakistan, and the courts of Pakistan have exclusive jurisdiction, except that consumers keep any mandatory protections and the right to bring proceedings that the law of their country of residence gives them.",
      ],
    },
    {
      id: "general",
      title: "General",
      body: [
        {
          list: [
            "**Changes.** We may update these Terms. The date at the top shows the current version; we will tell account holders about material changes before they take effect, and continuing to use the Services after that means you accept them.",
            "**Entire agreement.** These Terms and the documents they mention are the whole agreement between you and PSF about the Services.",
            "**Severability.** If any part is found unenforceable, the rest remains in force.",
            "**No waiver.** If we don't enforce a right immediately, we can still enforce it later.",
            "**Assignment.** You may not transfer your rights under these Terms; we may transfer ours to a successor that continues the Services.",
            "**Events beyond our control.** We are not responsible for delays or failures caused by events outside our reasonable control.",
            "**Contact.** Use the [contact form](/contact#message). Copyright notices use the [takedown form](/copyright#message).",
          ],
        },
      ],
    },
  ],
};

/* --------------------------------------------------------------- disclaimer */

const disclaimer: Policy = {
  slug: "disclaimer",
  title: "Disclaimer",
  kicker: "Legal",
  summary: "Important limits on what PSF's journalism, research, assessments and maps are — and are not.",
  effective: EFFECTIVE,
  updated: "2026-11-03",
  inShort: [
    "PSF is independent and does not speak for any government, armed force or agency.",
    "Our content is for information, not advice; authors' views are their own.",
    "Assessments, forecasts and maps are estimates from public information and may be wrong or out of date.",
  ],
  sections: [
    {
      id: "independence",
      title: "Independence",
      body: ["Pakistan Strategic Forum is an independent publication. It is not part of, affiliated with, funded by or speaking for the Government of Pakistan, the Pakistan Armed Forces, ISPR, or any other government, military or intelligence organisation, unless a piece explicitly says so. Mentions of organisations, equipment or programmes do not imply endorsement by or of them."],
    },
    {
      id: "information-only",
      title: "Information only",
      body: [
        "Everything we publish is for general information and public understanding. It is not legal, financial, investment, security, military, medical or other professional advice. Do not act, or refrain from acting, on it without appropriate professional advice.",
        "Opinion pieces, commentary and research represent their authors' views and not necessarily those of PSF or its editors.",
      ],
    },
    {
      id: "accuracy",
      title: "Accuracy and timeliness",
      body: [
        "We check facts carefully and correct errors openly ([Corrections](/corrections)), but we cannot guarantee that all content is complete, accurate or current. Situations change quickly; an article reflects what was known when it was published or last updated, as shown on the page.",
      ],
    },
    {
      id: "osint",
      title: "Open-source assessments, trackers and forecasts",
      body: [
        "OSINT reports, conflict trackers, flashpoint summaries and forecasts are analytical judgements drawn only from publicly available information such as satellite imagery, official statements, media and public data. They carry stated confidence levels, may rely on sources we cannot fully verify, and can be incomplete or wrong. We do not publish classified information, and we withhold details whose publication could endanger people.",
      ],
    },
    {
      id: "maps",
      title: "Maps and boundaries",
      body: [
        "Maps, globes and graphics on PSF, including Global Watch, are illustrative and simplified. Pakistan uses the Survey of Pakistan’s official political-map depiction (5th edition, 2020), including Jammu and Kashmir and Junagadh/Manavadar. Source Line of Control dots and undefined-frontier gaps are preserved when boundary detail is displayed. Locations and geometry are approximate and are not suitable for navigation, surveying or legal determinations.",
        "The optional status layer contains PSF editorial assessments with start and review dates. Regional entries use approximate country reference points and do not define regional boundaries. An overdue review date does not automatically end an assessment.",
        "Country and city locations use [mledoze/countries](https://github.com/mledoze/countries) (ODbL) and [GeoNames](https://www.geonames.org/) (CC BY 4.0). The [derived location dataset](/api/v1/locations/dataset) and [country-code crosswalk](/data/country-numeric-codes.json) are available under ODbL. Pakistan’s depiction is derived from the [government-hosted official political map](https://www.pedokp.gov.pk/wp-content/uploads/2024/04/politicalmapPakistan.pdf). Other simplified outlines use public-domain [Natural Earth](https://www.naturalearthdata.com/) data distributed by world-atlas. These geographic-data licences do not apply to PSF articles or private account records.",
      ],
    },
    {
      id: "archive",
      title: "Publication dates and attribution",
      body: ["Articles display their publication date and credited author. Publication dates are not reset when the website is updated. Downloadable PDFs are provided where available. Substantive corrections are recorded in a dated note. For image credits or rights enquiries, see our [Copyright & Takedown policy](/copyright)."],
    },
    {
      id: "external",
      title: "External links",
      body: ["Links to other websites and archived pages are provided for reference. We do not control them and are not responsible for their content or availability."],
    },
    {
      id: "liability",
      title: "Liability",
      body: ["To the extent permitted by law, PSF is not liable for any loss arising from use of or reliance on our content. The full terms are in sections 8–9 of our [Terms of Use](/terms#warranty)."],
    },
  ],
};

/* ------------------------------------------------------------------- copyright */

const copyright: Policy = {
  slug: "copyright",
  title: "Copyright & Takedown",
  kicker: "Legal",
  summary: "How PSF respects intellectual property, and how to report content you believe infringes your rights or the law.",
  effective: EFFECTIVE,
  updated: "2026-10-18",
  inShort: [
    "Use the takedown request form below for copyright notices, or the [contact form](/contact#message) for other concerns.",
    "Include the page, the work, and a good-faith statement — we act quickly on complete notices.",
    "The contributor gets a chance to respond, and repeat infringers lose access.",
  ],
  sections: [
    {
      id: "respect",
      title: "Our approach",
      body: ["We publish original work and credit sources. Contributors promise in the [Contributor Agreement](/contributor-agreement) that they have the rights to what they submit. If something on PSF infringes your copyright or other rights, we want to know and will deal with it promptly."],
    },
    {
      id: "notice",
      title: "How to send a notice",
      body: [
        "Use the takedown request form below. For other issues such as defamation or privacy, use the [contact form](/contact#message). Include:",
        {
          list: [
            "your name and email, and the name of the copyright owner;",
            "the work you say is infringed (or, for other complaints, what you object to and why);",
            "the exact URL(s) on PSF where the material appears;",
            "a statement that you believe in good faith the use is not authorised by the owner, its agent or the law;",
            "a statement that the information in your notice is accurate and that you are the owner, or authorised to act for the owner;",
            "your physical or electronic signature.",
          ],
        },
        "Knowingly false or misleading notices may make you liable for the resulting harm.",
      ],
    },
    {
      id: "what-happens",
      title: "What happens next",
      body: [
        {
          list: [
            "We acknowledge complete notices within five working days.",
            "Where the notice is credible, we may hide the material from public view while we review it (our moderators can do this immediately) and inform the contributor.",
            "The contributor may send a counter-notice explaining why the material is lawful. We may restore it if the complaint is not substantiated.",
            "Every removal or restoration is recorded in our audit trail, and we tell both the complainant and the contributor what action we took.",
          ],
        },
      ],
    },
    {
      id: "repeat",
      title: "Repeat infringers",
      body: ["We suspend or close the accounts of contributors who repeatedly infringe others' rights."],
    },
    {
      id: "reuse",
      title: "Reusing PSF content",
      body: ["To reuse our content beyond what our [Terms of Use](/terms#our-content) allow, submit an [editorial enquiry](/contact?reason=Editorial#message)."],
    },
  ],
};

/* ------------------------------------------------------- contributor agreement */

const contributor: Policy = {
  slug: "contributor-agreement",
  title: "Contributor Agreement",
  kicker: "Publishing",
  summary: "The terms that apply when you submit an article, paper, review or other work to PSF or PSF Research.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "You keep the copyright; you give PSF a licence to edit, publish and archive your work.",
    "You promise the work is yours, lawful, properly sourced, and that conflicts and AI use are declared.",
    "Reviewers keep manuscripts confidential and never upload them to AI tools.",
    "You accept this agreement each time you submit, and we record when and which version.",
  ],
  sections: [
    {
      id: "scope",
      title: "Scope and acceptance",
      body: [
        "This agreement applies to any work you submit through the PSF Portal — articles, research papers, policy briefs, OSINT reports, reviews and related material (your “Work”). It is in addition to our [Terms of Use](/terms).",
        "You accept it by ticking the declaration when you submit; we record the date and the version accepted. If you submit on behalf of co-authors, you confirm they have agreed too.",
      ],
    },
    {
      id: "licence",
      title: "Your rights and the licence you give PSF",
      body: [
        "**You keep the copyright** in your Work. You grant PSF a non-exclusive, worldwide, royalty-free licence to:",
        {
          list: [
            "edit the Work for clarity, accuracy, style, length and legal compliance (substantive changes to meaning are agreed with you before publication);",
            "publish, display, archive and distribute it in any format and medium, including our websites, newsletter, social media and future apps;",
            "translate it, make summaries and excerpts, and make it available to search engines, research indexes and archives;",
            "keep it published permanently as part of the public record.",
          ],
        },
        "If we decide not to publish your Work, the licence ends, except that we keep the submission and editorial record. Research papers may additionally be released under an open licence agreed with you before publication and shown on the paper.",
        "PSF does not pay for contributions unless agreed in writing. You may republish your own Work elsewhere after we publish it, with a credit and link to the PSF original.",
      ],
    },
    {
      id: "promises",
      title: "Your promises",
      body: [
        "By submitting, you confirm that:",
        {
          list: [
            "the Work is your original work, or you have permission for every part you did not create (text, images, data, maps), and all sources are credited;",
            "it has not been published elsewhere and is not under consideration elsewhere, unless you told the editors;",
            "to your knowledge it is accurate, and it is not defamatory, unlawful, or an invasion of anyone's privacy;",
            "it contains **no classified information**, nothing obtained unlawfully, and nothing whose publication could endanger lives, operations or private individuals;",
            "research involving people followed appropriate ethical standards and consent;",
            "you have declared any conflicts of interest, funding and relevant affiliations;",
            "you have declared any substantial use of AI tools, and you take full responsibility for the accuracy of AI-assisted text — undisclosed AI-generated text is grounds for rejection or retraction.",
          ],
        },
        "If any of these promises turns out to be untrue, we may decline, correct or retract the Work, and section 10 of our [Terms of Use](/terms#indemnity) applies.",
      ],
    },
    {
      id: "review",
      title: "Peer review and confidentiality",
      body: [
        "New research submissions are assessed by one academic reviewer and one PSF reviewer. Assigned reviewers can see author names and institutions; authors receive comments under reviewer-slot labels and never receive reviewer identities. Manuscripts accepted under an earlier confidentiality model retain that model. Keep participant and unrelated personal information out of submitted manuscripts.",
        "**If you review for PSF**, you agree to: keep manuscripts and the review process confidential; not use unpublished material for your own work; **not upload manuscripts or reviews to AI tools or other third-party services**; declare any conflict of interest and decline if you have one; and give fair, constructive and timely assessments. Reviews are used only for the editorial process and are not published under your name.",
      ],
    },
    {
      id: "decisions",
      title: "Editorial decisions, corrections and withdrawal",
      body: [
        "Editors decide whether and when to publish; acceptance can be withdrawn if problems emerge before publication. After publication, errors are handled under our [Corrections policy](/corrections), and we may retract work in cases of serious error, misconduct or legal risk, with a public notice. Research retractions retain the original page and publication date with a permanent notice; the publication PDF is marked RETRACTED.",
        "You may withdraw a submission from the Portal at any point until an editor sends it for final approval; after that, ask the editors. Published work is not normally removed, but you may ask us to consider it under our policies.",
      ],
    },
    {
      id: "attribution",
      title: "Attribution and your data",
      body: [
        "We publish your Work under the name you give us and credit you wherever we republish it. Your profile is shown only if you make it public. How we handle your personal data is described in our [Privacy Policy](/privacy).",
      ],
    },
  ],
};

/* -------------------------------------------------------------- editorial */

const editorial: Policy = {
  slug: "editorial-policy",
  title: "Editorial Policy",
  kicker: "Standards",
  summary: "How Pakistan Strategic Forum sources, checks, reviews and labels what it publishes — and how it stays independent.",
  effective: EFFECTIVE,
  updated: "2026-11-04",
  inShort: [
    "Every piece is labelled as news, analysis, explainer, opinion, research, policy brief or OSINT report.",
    "Facts are checked against named or documented sources; claims we can't verify are not presented as fact.",
    "New research is assessed by one academic reviewer and one PSF reviewer who can see author names and institutions. Reviewer identities remain confidential to authors. Earlier manuscripts retain their recorded confidentiality model. Final approval comes from an editor who did not handle the manuscript.",
    "We correct mistakes openly, with dated notes, and never quietly rewrite the record.",
  ],
  sections: [
    {
      id: "mission",
      title: "What we publish and why",
      body: ["PSF exists to help readers understand defence, security, geopolitics and national affairs as they affect Pakistan — with evidence, context and clear reasoning. We aim to be accurate before we are fast, and fair to every side of an argument."],
    },
    {
      id: "formats",
      title: "Formats and labels",
      body: [
        {
          table: {
            head: ["Label", "What it means"],
            rows: [
              ["News", "Reports what happened, attributed to sources. No opinion."],
              ["Analysis", "Explains why something matters, drawing on evidence; conclusions are the author's, clearly reasoned."],
              ["Explainer", "Background for readers new to a subject."],
              ["Opinion", "An argued personal view. It does not represent PSF's position."],
              ["Research paper / Policy brief", "Peer-reviewed scholarship and policy recommendations published by PSF Research."],
              ["OSINT report", "An assessment from open-source information with stated methods and confidence levels."],
            ],
          },
        },
      ],
    },
    {
      id: "sourcing",
      title: "Sourcing and verification",
      body: [
        {
          list: [
            "We prefer primary sources — official documents, data, direct interviews — and link to them where we can.",
            "Important facts are confirmed by at least two independent sources, or one authoritative documented source.",
            "Anonymous sources are used only when there is no other way to report something important, when the source has direct knowledge, and when an editor knows who they are. We explain why anonymity was granted.",
            "Images, video and maps are checked for origin and date before use, and edited only for clarity, never to change meaning.",
            "Numbers come with their source and date.",
          ],
        },
      ],
    },
    {
      id: "review",
      title: "Editing and peer review",
      body: [
        "Every submission is read by an editor before publication. New research papers and policy briefs are screened by an editor and assessed by one academic reviewer and one PSF reviewer. Assigned reviewers can see author names and institutions; authors receive feedback under reviewer-slot labels and never receive reviewer identities. Earlier manuscripts retain their recorded confidentiality model. The author responds to revision requests, and a **different editor** from the one who handled the paper gives final approval. The Portal enforces these steps and records every decision.",
        "Editors and reviewers must declare conflicts of interest and step aside where they have one.",
      ],
    },
    {
      id: "osint",
      title: "Open-source intelligence and safety",
      body: ["OSINT reports state their methods and confidence. Before publication an editor checks that nothing in them could put lives, ongoing operations or private individuals at risk; we withhold details when publishing them would do more harm than good. We never publish classified information."],
    },
    {
      id: "independence",
      title: "Independence and conflicts of interest",
      body: [
        "Our editorial decisions are made by our editors alone. PSF is not affiliated with any government, armed force or political party. Funders, sponsors, advertisers and partners have no say in what we publish; any sponsored content will be clearly labelled and kept separate from editorial work.",
        "Authors must disclose relevant affiliations, funding and interests, and we publish these with their work.",
      ],
    },
    {
      id: "ai",
      title: "Use of AI tools",
      body: [
        {
          list: [
            "AI tools may help with tasks such as transcription, translation drafts, summarising documents for research, and checking spelling.",
            "Journalism and analysis are written and checked by people. We do not publish AI-generated articles as human work.",
            "Authors must declare substantial use of AI in their submissions; undisclosed AI-generated text is grounds for rejection or retraction.",
            "Reviewers must not upload manuscripts to AI tools.",
            "We do not present AI-generated images as real photographs; any illustrative generated image is labelled.",
          ],
        },
      ],
    },
    {
      id: "archive",
      title: "Publication dates and attribution",
      body: ["Articles retain their original publication dates and attribution. PDF editions are available where provided. We preserve the published record and identify substantive corrections with dated notes. Image credits are displayed where supplied. To request a credit correction or removal of material you hold rights to, see our [Copyright & Takedown policy](/copyright)."],
    },
    {
      id: "corrections-reply",
      title: "Corrections and right of reply",
      body: ["When we get something wrong we fix it and add a dated note to the article — see our [Corrections policy](/corrections). People and organisations criticised in our reporting are given a fair opportunity to respond before publication wherever possible."],
    },
  ],
};

/* ------------------------------------------------------------- corrections */

const corrections: Policy = {
  slug: "corrections",
  title: "Corrections",
  kicker: "Standards",
  summary: "How to tell us about an error, and how we correct it in the open.",
  effective: EFFECTIVE,
  updated: "2026-11-03",
  inShort: [
    "Use “Report an error” on the publication or the correction request form below.",
    "We acknowledge reports within two working days.",
    "Corrections are shown on the article with a dated note — notes can't be edited or deleted afterwards.",
  ],
  sections: [
    {
      id: "report",
      title: "How to report an error",
      body: [
        "Use **Report an error** on the publication or the form below. Include the item URL, the passage you believe is incorrect and supporting evidence. Requests go to our protected editorial inbox; no account is required. Accepted correction notes appear on the affected publication, without publishing your request or contact details.",
      ],
    },
    {
      id: "process",
      title: "What happens next",
      body: [
        {
          list: [
            "We acknowledge reports within two working days (by email, where you gave us an address).",
            "An editor who did not edit the original piece checks it against the evidence, contacting the author where needed.",
            "We aim to decide within seven days and will tell you the outcome.",
          ],
        },
      ],
    },
    {
      id: "types",
      title: "How changes are shown",
      body: [
        {
          table: {
            head: ["Type", "When", "How it's shown"],
            rows: [
              ["Correction", "A factual error (a wrong name, figure, date or claim)", "Fixed, with a dated “Correction” note in the article's Corrections and updates box"],
              ["Clarification", "Accurate but potentially misleading wording", "Reworded, with a dated “Clarification” note"],
              ["Update", "New information after publication", "Added, with a dated “Update” note"],
              ["Minor fix", "Spelling, grammar, broken links", "Fixed without a note"],
            ],
          },
        },
        "Notes are permanent: once published they cannot be edited or removed, so the record of what changed stays visible. Published articles may carry a correction note while their original text remains visible.",
      ],
    },
    {
      id: "removal",
      title: "Removing content",
      body: ["We remove published work only in exceptional cases — for example a legal requirement, a serious risk to someone's safety, or fabrication. Every removal is recorded with its reason, and where it is safe and lawful to do so we publish a correction note or statement explaining it."],
    },
  ],
};

/** Keep paragraph boundaries identical in direct rendering and the fixed CMS rich-text representation. */
export const POLICIES: Policy[] = [privacy, cookies, terms, disclaimer, copyright, contributor, editorial, corrections].map(p=>({...p,sections:p.sections.map(s=>({...s,body:s.body.flatMap<PolicyBlock>(b=>typeof b==='string'?b.split(/\n\s*\n/).filter(Boolean):[b])}))}));
export const getPolicy = (slug: string) => POLICIES.find((p) => p.slug === slug);
