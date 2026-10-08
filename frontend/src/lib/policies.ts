/**
 * Public policies. Every factual statement about data must match the code:
 *   cookies/storage  backend/src/server/session.ts, components/research/useSaved.ts, portal Toast
 *   retention        backend/src/server/cleanup.ts (runs daily)
 *   email            backend/src/server/mail.ts
 * Inline markup: **bold** and [text](href). Blocks: paragraph string, { list }, { table }, { note }.
 * Not legal advice: the owner should have counsel review before launch.
 */
export type PolicyBlock = string | { list: string[] } | { table: { head: string[]; rows: string[][] } } | { note: string };
export type PolicySection = { id: string; title: string; body: PolicyBlock[] };
export type Policy = { slug: string; title: string; kicker: string; summary: string; effective: string; updated: string; inShort: string[]; sections: PolicySection[] };

export const CONTACT = {
  privacy: "privacy@forumstrategic.com",
  editor: "editor@forumstrategic.com",
  corrections: "corrections@forumstrategic.com",
};

const EFFECTIVE = "2026-10-08";

const privacy: Policy = {
  slug: "privacy",
  title: "Privacy Policy",
  kicker: "Legal",
  summary: "What personal data Pakistan Strategic Forum collects, why, how long we keep it, and the choices and rights you have.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "You can read everything on PSF without an account, and we don't track you while you do.",
    "We use no advertising, no analytics trackers and no third-party cookies. We never sell personal data.",
    "If you create an account, subscribe or submit work, we keep only what's needed to provide that service, and keep it secure.",
    "You can ask to see, correct or delete your data at any time by writing to " + CONTACT.privacy + ".",
  ],
  sections: [
    {
      id: "who-we-are",
      title: "Who we are",
      body: [
        "Pakistan Strategic Forum (“PSF”, “we”, “us”) publishes forumstrategic.com, PSF Research (research.forumstrategic.com) and the PSF Portal (portal.forumstrategic.com). We decide how the personal data described here is used and are responsible for it.",
        `For anything about privacy, contact us at [${CONTACT.privacy}](mailto:${CONTACT.privacy}).`,
      ],
    },
    {
      id: "what-we-collect",
      title: "What we collect",
      body: [
        "**When you just read.** Nothing that identifies you. Our servers keep short-lived technical logs (IP address, browser type, page requested) to run the service and stop abuse. Fonts and images are served from our own domains, so no third party learns what you read.",
        "**When you create an account** (needed to contribute, review or edit):",
        {
          list: [
            "your name, email address and password — the password is stored only as a strong one-way hash (Argon2id), never in readable form;",
            "an optional profile: title, affiliation, biography, areas of expertise and ORCID iD. Profiles are **private unless you choose to make them public**;",
            "if you turn on two-factor authentication, its secret key, stored encrypted;",
            "sign-in records: the time, IP address and browser of each session, so you can see and end your active sessions;",
            "security records: failed sign-in attempts and temporary lockouts, used to protect your account.",
          ],
        },
        "**When you contribute or review:** your applications to contribute or review, manuscripts and every saved version, cover notes, reviews, and the editorial decisions on them. Peer review is double-blind: authors and reviewers do not see each other's identities.",
        "**When you subscribe to the briefing:** your email address, the fact that you consented, and when you confirmed.",
        "**When you report a problem** with an article: the article, your reason and any details you add, and your account if you were signed in.",
        "**When staff act on the platform:** editors, moderators and administrators leave an audit trail (who did what, when, from which IP address and browser) so every decision is accountable.",
      ],
    },
    {
      id: "why",
      title: "Why we use it",
      body: [
        {
          table: {
            head: ["Purpose", "Data", "Legal basis (where GDPR / UK GDPR applies)"],
            rows: [
              ["Running your account and signing you in", "Account, sessions", "Performing our agreement with you"],
              ["Editorial and peer-review work", "Submissions, reviews, decisions", "Performing our agreement; legitimate interest in a reliable editorial record"],
              ["Keeping the platform secure and preventing abuse", "Sessions, security records, server logs, audit trail", "Legitimate interests"],
              ["Sending service emails (verification, password reset, decisions, review invitations)", "Name, email address", "Performing our agreement"],
              ["Sending the PSF briefing", "Email address, consent record", "Your consent, which you can withdraw at any time"],
              ["Handling reports and corrections", "Report details", "Legitimate interest in accurate publishing"],
              ["Meeting legal obligations", "As required", "Legal obligation"],
            ],
          },
        },
        "We do not use your data for advertising, we do not build profiles of readers, and we do not make automated decisions that have legal or similarly significant effects on you.",
      ],
    },
    {
      id: "sharing",
      title: "Who we share it with",
      body: [
        "We do not sell or rent personal data. We share it only with service providers who process it for us, under contract, to run the platform:",
        {
          list: [
            "**Hosting** — our servers and database run on infrastructure we rent from a hosting provider;",
            "**Email delivery** — a transactional email provider sends our service emails and the briefing; it receives your email address and the message;",
            "**Backups** — encrypted database backups are stored with an object-storage provider.",
          ],
        },
        "Published work is public by design: when your article or paper is published, your name (and your profile, if you made it public) appears with it. Reviewers' identities are never published.",
        "We may disclose information if the law requires it, or to protect the safety of people or the security of the platform. Where we are allowed to, we will tell you.",
      ],
    },
    {
      id: "retention",
      title: "How long we keep data",
      body: [
        {
          table: {
            head: ["Data", "How long"],
            rows: [
              ["Account and profile", "Until you ask us to delete your account"],
              ["Sign-in sessions (IP address, browser)", "Deleted 30 days after the session expires or is ended"],
              ["Email verification and password reset links", "Deleted 7 days after they expire"],
              ["Rate-limiting records", "Deleted within a day"],
              ["Copies of emails we sent you", "Deleted after 90 days"],
              ["Unconfirmed briefing sign-ups", "Deleted after 30 days"],
              ["Briefing unsubscribes", "Your address is kept only as a do-not-email record, so we never email you by mistake"],
              ["Submissions, reviews and editorial decisions", "Kept as part of the editorial record; if you delete your account, your name is removed from unpublished material"],
              ["Published work", "Remains published as part of the public record (see our Editorial Policy)"],
              ["Staff audit trail", "Kept for as long as needed for accountability and security; it cannot be altered"],
            ],
          },
        },
      ],
    },
    {
      id: "your-rights",
      title: "Your choices and rights",
      body: [
        "You can always: unsubscribe from the briefing with the link in every email; edit your profile and make it public or private; see and sign out of your active sessions; and change your password or turn on two-factor authentication in the Portal.",
        "You can also ask us to:",
        { list: ["give you a copy of the personal data we hold about you;", "correct anything inaccurate;", "delete your account and personal data;", "stop or limit a particular use, or object to it;", "give you your data in a portable format."] },
        `Write to [${CONTACT.privacy}](mailto:${CONTACT.privacy}) from the email address on your account. We reply within 30 days and may need to confirm it's really you. If you are in the EU or UK and are not satisfied with our answer, you can complain to your data protection authority.`,
      ],
    },
    {
      id: "security",
      title: "How we protect it",
      body: [
        "All traffic is encrypted (HTTPS). Passwords are hashed with Argon2id; two-factor secrets are encrypted; sign-in cookies cannot be read by scripts; the application connects to its database with the minimum privileges it needs; staff sessions expire quickly; and repeated failed sign-ins are slowed and locked out. Staff actions are logged in an audit trail that cannot be edited or deleted by the application.",
        "No system is perfectly secure. If a breach affecting your data occurs, we will tell you and the relevant authorities where the law requires it.",
      ],
    },
    {
      id: "international",
      title: "Where data is processed",
      body: [
        "PSF is based in Pakistan. Our servers and some of our providers (for example email delivery) may be located in other countries, including the United States and the European Union. Where we transfer data, we use providers that offer appropriate safeguards.",
      ],
    },
    {
      id: "children",
      title: "Children",
      body: ["PSF is written for adults and students. You must be at least 16 to create an account or subscribe. If you believe a child has given us personal data, contact us and we will delete it."],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: ["If we change this policy we will update the date at the top. If a change materially affects how we use your data, we will tell account holders by email before it takes effect."],
    },
  ],
};

const cookies: Policy = {
  slug: "cookies",
  title: "Cookie Policy",
  kicker: "Legal",
  summary: "The very small number of cookies and browser storage items PSF uses, and why there's no cookie banner.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "We use one cookie, and only when you sign in: it keeps you signed in.",
    "No analytics, advertising or social-media cookies — so there's nothing to consent to and no banner.",
    "If that ever changes, we will ask for your consent first.",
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
              ["__Secure-psf_session", "You sign in", "Keeps you signed in across forumstrategic.com, PSF Research and the Portal. It contains a random token only — no personal details — and cannot be read by scripts.", "Up to 30 days for readers and contributors (ends after 7 days without use); 12 hours for staff (ends after 1 hour without use). Removed when you sign out."],
            ],
          },
        },
        "This cookie is strictly necessary for signing in, so it does not require consent. Reading PSF without signing in sets no cookies at all.",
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
              ["psf:saved-papers", "Your browser's local storage", "Remembers the research papers you save to “My library” on this device. It never leaves your browser."],
              ["psf-portal-flash", "Session storage, in the Portal", "Shows a one-time confirmation message (for example “Draft saved”) after a page change. Cleared immediately."],
            ],
          },
        },
      ],
    },
    {
      id: "control",
      title: "Your control",
      body: ["You can delete cookies and site data in your browser settings at any time. If you block the session cookie you will not be able to sign in, but every public page will still work."],
    },
  ],
};

const terms: Policy = {
  slug: "terms",
  title: "Terms of Use",
  kicker: "Legal",
  summary: "The rules for using forumstrategic.com, PSF Research and the PSF Portal, and for reusing what we publish.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "Read, share and quote our work freely with credit and a link; ask before republishing whole pieces.",
    "Authors keep the copyright in what they write and give PSF a licence to publish it.",
    "Our analysis is for information, not professional advice.",
    "Be honest and respectful; we may remove content or accounts that break these rules.",
  ],
  sections: [
    {
      id: "agreement",
      title: "These terms",
      body: [
        "By using forumstrategic.com, research.forumstrategic.com or portal.forumstrategic.com (together, “PSF”), you agree to these terms. Our [Privacy Policy](/privacy), [Cookie Policy](/cookies) and [Editorial Policy](/editorial-policy) also apply.",
      ],
    },
    {
      id: "accounts",
      title: "Accounts",
      body: [
        "You need to be at least 16 to create an account. Give accurate information, keep your password private, and tell us straight away if you think someone else has used your account. We strongly recommend two-factor authentication; editors and administrators may be required to use it.",
        "You are responsible for what happens under your account. You may close it at any time by writing to " + CONTACT.privacy + ".",
      ],
    },
    {
      id: "reusing",
      title: "Reusing PSF content",
      body: [
        "Unless a piece says otherwise:",
        {
          list: [
            "you may **quote** reasonable extracts with a credit to the author and Pakistan Strategic Forum and a link to the original;",
            "you may **share links** to any page freely;",
            "to **republish a whole article** or translate it, ask us first at " + CONTACT.editor + ";",
            "research papers may carry their own licence (for example Creative Commons), shown on the paper — that licence then applies.",
          ],
        },
        "Search engines and AI systems may access PSF in line with our robots.txt. Automated access must not degrade the service for others.",
        "The PSF name, emblem and design are ours; please don't use them in a way that suggests endorsement.",
      ],
    },
    {
      id: "contributions",
      title: "Your contributions",
      body: [
        "When you submit an article, paper, review or other material, you confirm that it is your own work (or you have permission to use it), that sources are credited, that it does not infringe anyone's rights, and that you have disclosed any conflicts of interest and any use of AI tools.",
        "**You keep the copyright.** By submitting, you give PSF a non-exclusive, worldwide, royalty-free licence to edit (for clarity, style, accuracy and length), publish, archive, translate and promote your work in any medium. If your work is not published, the licence ends, except that we keep the editorial record. Reviews are used only for the editorial process and are not published under your name.",
        "We may decline, edit or unpublish any contribution in line with our Editorial Policy.",
      ],
    },
    {
      id: "conduct",
      title: "Acceptable use",
      body: [
        "Do not use PSF to:",
        {
          list: [
            "break the law, including the Prevention of Electronic Crimes Act 2016 and laws on defamation and intellectual property;",
            "harass, threaten or abuse anyone, or publish anyone's private information;",
            "submit plagiarised, fabricated or deliberately misleading material, or impersonate others;",
            "share information whose publication could put lives or operations at risk;",
            "attempt to access accounts or data that are not yours, probe or disrupt our systems, or get around security measures;",
            "send spam or use the platform for undisclosed advertising.",
          ],
        },
        "If you find a security problem, please tell us privately at " + CONTACT.editor + " rather than exploiting it.",
      ],
    },
    {
      id: "enforcement",
      title: "Moderation and enforcement",
      body: [
        "Moderators may hide content, and administrators may suspend or close accounts, that break these terms. Every such action is recorded. Where reasonable we will tell you why, and you can ask us to review the decision by replying to that message.",
      ],
    },
    {
      id: "disclaimer",
      title: "Our content and liability",
      body: [
        "PSF publishes news, analysis and research for information and public understanding. It is not legal, financial, investment, security or other professional advice, and opinion pieces are the views of their authors. Open-source (OSINT) assessments are estimates based on publicly available information and carry stated levels of confidence.",
        "We work hard to be accurate and correct mistakes openly (see [Corrections](/corrections)), but PSF is provided “as is”. To the extent the law allows, we are not liable for losses arising from reliance on our content or from interruptions to the service. Nothing in these terms limits liability that cannot be limited by law.",
        "We link to other sites, including archived copies of earlier publications; we are not responsible for their content.",
      ],
    },
    {
      id: "changes-law",
      title: "Changes and governing law",
      body: [
        "We may update these terms; the date at the top shows the current version, and we will tell account holders about material changes in advance.",
        "These terms are governed by the laws of Pakistan, and the courts of Pakistan have jurisdiction, without depriving consumers of protections that the law of their own country gives them.",
      ],
    },
  ],
};

const editorial: Policy = {
  slug: "editorial-policy",
  title: "Editorial Policy",
  kicker: "Standards",
  summary: "How Pakistan Strategic Forum sources, checks, reviews and labels what it publishes — and how it stays independent.",
  effective: EFFECTIVE,
  updated: EFFECTIVE,
  inShort: [
    "Every piece is labelled as news, analysis, explainer, opinion, research, policy brief or OSINT report.",
    "Facts are checked against named or documented sources; claims we can't verify are not published as fact.",
    "Research papers are double-blind peer reviewed by two reviewers, and approved by an editor who didn't handle them.",
    "We correct mistakes openly and never quietly rewrite the record.",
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
        "Each piece carries a label so readers know what kind of work it is:",
        {
          table: {
            head: ["Label", "What it means"],
            rows: [
              ["News", "Reports what happened, attributed to sources. No opinion."],
              ["Analysis", "Explains why something matters, drawing on evidence; conclusions are the author's, clearly reasoned."],
              ["Explainer", "Background for readers new to a subject."],
              ["Opinion", "An argued personal view. It does not represent PSF's position."],
              ["Research paper / Policy brief", "Peer-reviewed scholarship and policy recommendations published by PSF Research."],
              ["OSINT report", "An assessment from open-source information (imagery, data, public records) with stated confidence levels."],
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
            "We use anonymous sources only when there is no other way to report something important, when the source has direct knowledge, and when an editor knows who they are. We explain why anonymity was granted.",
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
        "Every submission is read by an editor before publication. Research papers and policy briefs go further: an editor screens them, two independent reviewers assess them without knowing who wrote them (and authors don't learn who reviewed them), the author revises in response, and a **different editor** from the one who handled the paper gives final approval. Every decision is recorded.",
        "Editors and reviewers must declare conflicts of interest and step aside from work where they have one.",
      ],
    },
    {
      id: "osint",
      title: "Open-source intelligence and safety",
      body: ["OSINT reports state their methods and confidence. Before publication an editor checks that nothing in them could put lives, ongoing operations or private individuals at risk; we withhold details when publishing them would do more harm than good."],
    },
    {
      id: "independence",
      title: "Independence and conflicts of interest",
      body: [
        "Our editorial decisions are made by our editors alone. Funders, sponsors, advertisers and partners have no say in what we publish. Any sponsored content is clearly labelled and kept separate from editorial work.",
        "Authors must disclose relevant affiliations, funding and interests; we publish these with their work.",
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
            "Authors must disclose any substantial use of AI in their submissions; undisclosed AI-generated text is grounds for rejection.",
            "We do not publish AI-generated images as real photographs. Any illustrative generated image is labelled.",
          ],
        },
      ],
    },
    {
      id: "archive",
      title: "Archive material",
      body: ["Articles first published on PSF's earlier website (pakstrategic.com, 2020–2024) have been recovered from public web archives. We keep their original text, dates and bylines unchanged and link to the archived source. Where original image credits were not recorded, we say so. If you hold rights in archived material and want it credited or removed, contact us."],
    },
    {
      id: "corrections-reply",
      title: "Corrections and right of reply",
      body: ["When we get something wrong we fix it and say so — see our [Corrections policy](/corrections). People and organisations criticised in our reporting are given a fair opportunity to respond before publication wherever possible."],
    },
  ],
};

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
    "Corrections are noted on the article with the date — we never silently change the record.",
  ],
  sections: [
    {
      id: "report",
      title: "How to report an error",
      body: [
        "Every article has a **Report a problem** button at the end. Reports go straight to our editors' moderation queue. You can also email [" + CONTACT.corrections + "](mailto:" + CONTACT.corrections + ") with the article link, what you believe is wrong, and any evidence.",
        "You don't need an account to report a problem through email.",
      ],
    },
    {
      id: "process",
      title: "What happens next",
      body: [
        {
          list: [
            "We acknowledge your report within two working days.",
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
              ["Correction", "A factual error (a wrong name, figure, date or claim)", "Fixed in the text, with a dated note at the end of the article saying what was wrong"],
              ["Clarification", "Accurate but potentially misleading wording", "Reworded, with a dated note explaining the change"],
              ["Update", "New information after publication", "Added and marked “Updated” with the date"],
              ["Minor fix", "Spelling, grammar, broken links", "Fixed without a note"],
            ],
          },
        },
        "Research papers are corrected by a published erratum linked from the paper. Archive articles from pakstrategic.com are corrected with a note, leaving the original text visible.",
      ],
    },
    {
      id: "removal",
      title: "Removing content",
      body: ["We remove published work only in exceptional cases — for example a legal requirement, a serious risk to someone's safety, or fabrication. When we do, we leave a notice explaining that a piece was removed and why, unless doing so would itself cause harm."],
    },
  ],
};

export const POLICIES: Policy[] = [privacy, cookies, terms, editorial, corrections];
export const getPolicy = (slug: string) => POLICIES.find((p) => p.slug === slug);
