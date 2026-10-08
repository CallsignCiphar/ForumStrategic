/**
 * Public legal and editorial policies.
 *
 * RULE: every factual statement about what the platform does must be TRUE in the code or in a
 * documented operating process. docs/LEGAL-COMPLIANCE.md maps each claim to its implementation —
 * update that register in the same change whenever you edit a claim here or change data handling.
 *   cookies/storage  backend/src/server/session.ts, components/research/useSaved.ts, portal Toast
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

export const CONTACT = {
  privacy: "privacy@forumstrategic.com",
  editor: "editor@forumstrategic.com",
  corrections: "corrections@forumstrategic.com",
  legal: "legal@forumstrategic.com",
};
const mail = (a: string) => `[${a}](mailto:${a})`;

const EFFECTIVE = "2026-10-08";
const SITES = "forumstrategic.com, research.forumstrategic.com and portal.forumstrategic.com";

/* ------------------------------------------------------------------ privacy */

const privacy: Policy = {
  slug: "privacy",
  title: "Privacy Policy",
  kicker: "Legal",
  summary: "What personal data Pakistan Strategic Forum collects, why, who it is shared with, how long it is kept, and your rights.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "You can read everything on PSF without an account, and we don't track you while you do.",
    "No advertising, no analytics trackers, no third-party cookies. We never sell or rent personal data.",
    "If you create an account, subscribe or contribute, we keep only what that service needs, protect it, and delete it on a fixed schedule.",
    "You can download your data from your Portal account at any time, and ask us to correct or delete it.",
  ],
  sections: [
    {
      id: "who-we-are",
      title: "Who we are and scope",
      body: [
        `Pakistan Strategic Forum (“PSF”, “we”, “us”) publishes ${SITES} (together, the “Services”). We decide how the personal data described here is used and are responsible for it as its controller.`,
        "This policy covers personal data we process through the Services. It does not cover other websites we link to.",
        `Contact for anything about privacy: ${mail(CONTACT.privacy)}.`,
      ],
    },
    {
      id: "what-we-collect",
      title: "What we collect",
      body: [
        "**When you just read.** We do not identify you. Like any website, our servers receive your IP address and browser details with each request; these are used to deliver the page, keep the Services secure and limit abuse (for example, too many requests from one address), and are not used to build a profile of you. Fonts, images and scripts are served from our own domains, so no third party learns what you read.",
        "**When you create an account** (needed to contribute, review or edit):",
        {
          list: [
            "your name, email address and password — stored only as a one-way Argon2id hash, never in readable form;",
            "a record that you confirmed you are 16 or over and accepted our Terms and this policy, with the date and version;",
            "an optional profile (title, affiliation, biography, areas of expertise, ORCID iD) — **private unless you choose to make it public**;",
            "if you turn on two-factor authentication, its secret key, stored encrypted;",
            "sign-in sessions: when each started and was last used, its IP address and browser, so you can review and end them;",
            "security records: failed sign-in attempts and temporary lockouts.",
          ],
        },
        "**When you contribute or review:** applications to write or review, manuscripts and every saved version, notes to editors, your declaration and acceptance of the [Contributor Agreement](/contributor-agreement), reviews, and the editorial decisions on them. Peer review is double-blind: authors and reviewers do not see each other's identities.",
        "**When you subscribe to the briefing:** your email address, when you subscribed (after confirming you consent), and when you confirmed by email.",
        "**When you report a problem** with an article: the article, your reason and details, and your account if you were signed in.",
        "**When you save research while signed out:** the list stays in your own browser (see the [Cookie Policy](/cookies)); we never receive it.",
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
              ["The PSF briefing", "Email address, consent record", "Your consent — withdraw it any time with the unsubscribe link"],
              ["Handling reports, corrections and legal complaints", "Report and complaint details", "Legitimate interest in accurate, lawful publishing"],
              ["Complying with the law and defending legal claims", "As required", "Legal obligation; legitimate interests"],
            ],
          },
        },
        "We do not use personal data for advertising, we do not profile readers, and we make no automated decisions that have legal or similarly significant effects on you.",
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
            "**Email delivery** — a transactional email provider that sends our service emails and the briefing (it receives your email address and the message);",
            "**Backups** — an object-storage provider that holds copies of our database for recovery.",
          ],
        },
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
              ["Account and profile", "Until your account is deleted"],
              ["Sign-in sessions (IP address, browser)", "Deleted 30 days after the session expires or is ended"],
              ["Email verification and password-reset links", "Deleted 7 days after they expire"],
              ["Rate-limiting records (may include your IP address)", "Deleted within a day"],
              ["Copies of emails we sent you", "Deleted after 90 days"],
              ["Unconfirmed briefing sign-ups", "Deleted after 30 days"],
              ["Briefing unsubscribes", "Kept only as a do-not-email record, so we never email you by mistake"],
              ["Submissions, reviews, declarations and decisions", "Kept as the editorial record. If your account is deleted, your name and email are removed from your account and your profile is deleted"],
              ["Published work", "Remains published as part of the public record, subject to our Editorial and Corrections policies"],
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
        "**Things you can do yourself, any time:** download a copy of your data (Portal → Account → **Download my data**); edit your profile and make it public or private; see and sign out of your sessions; change your password and turn on two-factor authentication; and unsubscribe from the briefing with the link in every issue.",
        "**Things you can ask us to do:** correct inaccurate data; delete your account and personal data; restrict or object to a particular use; withdraw consent; or receive your data in a portable format.",
        `Write to ${mail(CONTACT.privacy)} from the email address on your account (so we know it is you). We reply within 30 days. When we delete an account we remove your name, email address and profile; we keep the editorial record of submissions and reviews and the audit trail, because they are needed for accountability and to defend legal claims, and we will tell you if anything else must be kept by law.`,
        "If you are in the EU or UK and are unhappy with our response, you can complain to your data protection authority. We would appreciate the chance to resolve it first.",
      ],
    },
    {
      id: "security",
      title: "How we protect it",
      body: [
        "All connections use HTTPS. Passwords are hashed with Argon2id; two-factor secrets are encrypted; sign-in cookies cannot be read by page scripts; the application connects to its database with the minimum privileges it needs; staff sessions expire after 12 hours (or 1 hour without use); repeated failed sign-ins are slowed and locked out; and staff actions are written to an audit trail the application cannot modify.",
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
  summary: "The one cookie and the few browser-storage items PSF uses, and why there is no cookie banner.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "We set one cookie, and only when you sign in: it keeps you signed in.",
    "No analytics, advertising or social-media cookies — so there is nothing to consent to and no banner.",
    "If we ever add optional cookies, we will ask for your consent first.",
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
              ["__Secure-psf_session (or __Host-psf_session)", "You sign in", "Keeps you signed in across forumstrategic.com, PSF Research and the Portal. It holds a random token only — no personal details — and is marked HttpOnly (page scripts can't read it), Secure (HTTPS only) and SameSite=Lax.", "Readers and contributors: up to 30 days, ending after 7 days without use. Staff: 12 hours, ending after 1 hour without use. Removed when you sign out."],
            ],
          },
        },
        "This cookie is strictly necessary to provide the sign-in you ask for, so it does not need consent. Reading PSF without signing in sets no cookies.",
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
              ["psf:saved-papers", "Your browser's local storage", "Remembers research papers you save to “My library” on this device. It never leaves your browser."],
              ["psf-portal-flash / psf-cms-flash", "Session storage, in the Portal and the staff CMS", "Shows a one-time confirmation (for example “Draft saved”) after a page change, then is cleared."],
            ],
          },
        },
      ],
    },
    {
      id: "third-parties",
      title: "Third parties",
      body: ["No third party sets cookies or tracking pixels through our pages. Links to other sites (including web archives) take you to services with their own policies."],
    },
    {
      id: "control",
      title: "Your control",
      body: ["You can delete cookies and site data in your browser settings at any time. If you block the session cookie you won't be able to sign in, but every public page will still work."],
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
  updated: EFFECTIVE,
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
        "Keep your details accurate and your password private; we strongly recommend two-factor authentication, and staff may be required to use it. You are responsible for activity under your account. Tell us at once at " + CONTACT.privacy + " if you suspect unauthorised use.",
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
        `If you find a security vulnerability, please report it privately to ${mail(CONTACT.legal)} and give us reasonable time to fix it.`,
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
            `you need our written permission (${CONTACT.editor}) to **republish a whole article**, translate it, or use our content commercially;`,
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
        `For legal complaints (including defamation or privacy concerns about content), write to ${mail(CONTACT.legal)} with the page link, what you object to and why, and your contact details; copyright notices follow our [Copyright & Takedown policy](/copyright). We aim to acknowledge within five working days.`,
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
            `**Contact.** ${CONTACT.legal} for legal matters; ${CONTACT.editor} for everything else.`,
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
  updated: EFFECTIVE,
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
        "Maps, globes and graphics on PSF, including the Atlas, are illustrative and simplified. Locations, zones and boundaries are approximate and are not authoritative for navigation, legal or official purposes. The final status of Jammu and Kashmir is yet to be determined in accordance with the relevant UN Security Council resolutions; its depiction in our graphics is illustrative only.",
      ],
    },
    {
      id: "archive",
      title: "Archive material",
      body: ["Articles first published on PakStrategic (2020–2024) have been recovered from public web archives and are reproduced as originally published, with their original dates and bylines. They reflect the knowledge and views of that time and may not have been updated since."],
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
  updated: EFFECTIVE,
  inShort: [
    `Send copyright and other legal complaints to ${CONTACT.legal}.`,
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
        `Email ${mail(CONTACT.legal)} with the subject “Copyright notice” (or “Legal complaint” for other issues such as defamation or privacy), including:`,
        {
          list: [
            "your name, organisation (if any), postal address and email;",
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
      body: [`To reuse our content beyond what our [Terms of Use](/terms#our-content) allow, write to ${mail(CONTACT.editor)}.`],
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
        "Research submissions undergo double-blind peer review. Remove your name and self-identifying references from the manuscript.",
        "**If you review for PSF**, you agree to: keep manuscripts and the review process confidential; not use unpublished material for your own work; **not upload manuscripts or reviews to AI tools or other third-party services**; declare any conflict of interest and decline if you have one; and give fair, constructive and timely assessments. Reviews are used only for the editorial process and are not published under your name.",
      ],
    },
    {
      id: "decisions",
      title: "Editorial decisions, corrections and withdrawal",
      body: [
        "Editors decide whether and when to publish; acceptance can be withdrawn if problems emerge before publication. After publication, errors are handled under our [Corrections policy](/corrections), and we may retract work in cases of serious error, misconduct or legal risk, with a public notice.",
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
  updated: EFFECTIVE,
  inShort: [
    "Every piece is labelled as news, analysis, explainer, opinion, research, policy brief or OSINT report.",
    "Facts are checked against named or documented sources; claims we can't verify are not presented as fact.",
    "Research is double-blind peer reviewed by two reviewers and approved by an editor who did not handle it.",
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
        "Every submission is read by an editor before publication. Research papers and policy briefs go further: an editor screens them, at least two independent reviewers assess them without knowing who wrote them (and authors don't learn who reviewed them), the author revises, and a **different editor** from the one who handled the paper gives final approval. The Portal enforces these steps and records every decision.",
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
      title: "Archive material",
      body: ["Articles first published on PSF's earlier website (pakstrategic.com, 2020–2024) have been recovered from public web archives. We keep their original text, dates and bylines unchanged, note where they were first published, and offer the archival PDF where one exists. Links to the old website are redirected to the article's new home, or removed where that page no longer exists. Where original image credits were not recorded, we say so. If you hold rights in archived material and want it credited or removed, see our [Copyright & Takedown policy](/copyright)."],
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
  updated: EFFECTIVE,
  inShort: [
    "Use “Report a problem” on any article, or email " + CONTACT.corrections + ".",
    "We acknowledge reports within two working days.",
    "Corrections are shown on the article with a dated note — notes can't be edited or deleted afterwards.",
  ],
  sections: [
    {
      id: "report",
      title: "How to report an error",
      body: [
        `Every article has a **Report a problem** button at the end; reports go straight to our editors' moderation queue, and you don't need an account. You can also email ${mail(CONTACT.corrections)} with the article link, what you believe is wrong, and any evidence.`,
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
        "Notes are permanent: once published they cannot be edited or removed, so the record of what changed stays visible. Archive articles from pakstrategic.com are corrected with a note while their original text stays visible.",
      ],
    },
    {
      id: "removal",
      title: "Removing content",
      body: ["We remove published work only in exceptional cases — for example a legal requirement, a serious risk to someone's safety, or fabrication. Every removal is recorded with its reason, and where it is safe and lawful to do so we publish a correction note or statement explaining it."],
    },
  ],
};

export const POLICIES: Policy[] = [privacy, cookies, terms, disclaimer, copyright, contributor, editorial, corrections];
export const getPolicy = (slug: string) => POLICIES.find((p) => p.slug === slug);
