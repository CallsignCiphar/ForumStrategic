/**
 * Supporting pages linked from the footer. Pages with a written policy in lib/policies.ts
 * render it; the rest show an honest placeholder and stay out of search until written.
 */
export type InfoPage = { slug: string; title: string; group: "publication" | "work" | "legal"; summary: string; willContain: string[] };

export const INFO_PAGES: InfoPage[] = [
  {
    slug: "editorial-policy", title: "Editorial Policy", group: "publication",
    summary: "How Pakistan Strategic Forum sources, checks and labels its journalism.",
    willContain: ["Sourcing and verification practices", "How news, analysis, explainers and opinion are distinguished", "Conflicts of interest and sponsorship disclosure", "How archival material is labelled"],
  },
  {
    slug: "corrections", title: "Corrections", group: "publication",
    summary: "How to report an error, and how corrections are made and recorded.",
    willContain: ["A route for reporting factual errors", "How and where corrections are noted on articles", "Expected response times"],
  },
  {
    slug: "contributor-agreement", title: "Contributor Agreement", group: "publication",
    summary: "The terms that apply when you submit work to PSF.",
    willContain: [],
  },
  {
    slug: "publish-with-us", title: "Publish with us", group: "publication",
    summary: "Guidance for contributors who want to write for PSF.",
    willContain: ["Accepted subjects and formats", "Citation requirements", "What information editors need from authors", "A working submission route and response expectations"],
  },
  {
    slug: "contact", title: "Contact", group: "work",
    summary: "Editorial enquiries, corrections and commercial enquiries.",
    willContain: ["Separate routes for editorial, corrections and commercial enquiries", "Approved public contact details"],
  },
  {
    slug: "collaborations", title: "Collaborations", group: "work",
    summary: "Events and institutional collaborations, current and past.",
    willContain: ["Verified collaborations with organiser, date, location and relationship", "A clearly labelled archive of past events"],
  },
  {
    slug: "advertising", title: "Advertising", group: "work",
    summary: "Commercial and sponsorship enquiries.",
    willContain: ["Available placements, if any", "How sponsored content is labelled and separated from editorial"],
  },
  {
    slug: "privacy", title: "Privacy", group: "legal",
    summary: "What data the site collects and why.",
    willContain: ["Newsletter data handling with the chosen provider", "Analytics and cookies, if used", "Reader rights and contact route"],
  },
  {
    slug: "cookies", title: "Cookies", group: "legal",
    summary: "The one cookie we use, and why there is no cookie banner.",
    willContain: [],
  },
  {
    slug: "disclaimer", title: "Disclaimer", group: "legal",
    summary: "Limits on what PSF's journalism, assessments and maps are.",
    willContain: [],
  },
  {
    slug: "copyright", title: "Copyright & takedown", group: "legal",
    summary: "Reporting infringing or unlawful content.",
    willContain: [],
  },
  {
    slug: "terms", title: "Terms of use", group: "legal",
    summary: "Terms governing use of the website and its content.",
    willContain: ["Content licensing and reuse", "Linking and quotation", "Limitations"],
  },
];

export function getInfoPage(slug: string) {
  return INFO_PAGES.find((p) => p.slug === slug);
}
