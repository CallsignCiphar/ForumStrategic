import type { Topic } from "@psf/contracts";
import { person } from "@/mock/people";
import { issue, type Paper, type PaperType } from "@/mock/research";

/** Serializable paper summary for lists, filters and the saved library. */
export type PaperCard = {
  slug: string;
  type: PaperType;
  title: string;
  authors: { slug: string; name: string; affiliation: string }[];
  area: { topic: string; topicName: string; sub: string; subName: string };
  issue: { id: string; label: string };
  published: string;
  year: number;
  abstract: string;
  keyFindings: string[];
  keywords: string[];
  pages: number;
  doi: string;
  reviewers: number;
  metrics: Paper["metrics"];
  image: string | null;
};

export function toCard(p: Paper, topics: Topic[], image: string | null = null): PaperCard {
  const t = topics.find((x) => x.slug === p.area.topic);
  const s = t?.subtopics.find((x) => x.slug === p.area.sub);
  const iss = issue(p.issue);
  return {
    slug: p.slug, type: p.type, title: p.title,
    authors: p.authors.map((a) => { const x = person(a); return { slug: x.slug, name: x.name, affiliation: x.affiliation }; }),
    area: { topic: p.area.topic, topicName: t?.name ?? p.area.topic, sub: p.area.sub, subName: s?.name ?? p.area.sub },
    issue: { id: iss.id, label: iss.label },
    published: p.dates.published, year: Number(p.dates.published.slice(0, 4)),
    abstract: p.abstract, keyFindings: p.keyFindings, keywords: p.keywords, pages: p.pages, doi: p.doi, reviewers: p.reviewers,
    metrics: p.metrics, image,
  };
}

/* ---------------- citations ---------------- */

export const CITE_STYLES = ["APA", "Chicago", "Harvard", "BibTeX", "RIS"] as const;
export type CiteStyle = (typeof CITE_STYLES)[number];
export type Citable = { title: string; authors: string[]; year: string | number; doi: string; url: string; issue?: string; pages?: number };

const bare = (n: string) => n.replace(/^(Dr\.|Prof\.|Air Cdre \(R\))\s+/, "");
const last = (n: string) => bare(n).split(" ").slice(-1)[0];
const initials = (n: string) => bare(n).split(" ").slice(0, -1).map((x) => `${x[0]}.`).join(" ");

export function cite(c: Citable, style: CiteStyle): string {
  const doiUrl = `https://doi.org/${c.doi}`;
  const apaNames = c.authors.map((a) => `${last(a)}, ${initials(a)}`).join(", ");
  switch (style) {
    case "APA":
      return `${apaNames} (${c.year}). ${c.title}. PSF Research${c.issue ? `, ${c.issue}` : ""}. ${doiUrl}`;
    case "Chicago":
      return `${c.authors.map(bare).join(", ")}. ${c.year}. “${c.title}.” PSF Research${c.issue ? ` ${c.issue}` : ""}. ${doiUrl}.`;
    case "Harvard":
      return `${apaNames} (${c.year}) ‘${c.title}’, PSF Research${c.issue ? `, ${c.issue}` : ""}. Available at: ${doiUrl}.`;
    case "BibTeX":
      return `@article{psf${c.year}${last(c.authors[0]).toLowerCase()},\n  title   = {${c.title}},\n  author  = {${c.authors.map(bare).join(" and ")}},\n  journal = {PSF Research},\n  year    = {${c.year}},\n  doi     = {${c.doi}},\n  url     = {${c.url}}\n}`;
    case "RIS":
      return ["TY  - JOUR", `TI  - ${c.title}`, ...c.authors.map((a) => `AU  - ${last(a)}, ${bare(a).split(" ").slice(0, -1).join(" ")}`), "JO  - PSF Research", `PY  - ${c.year}`, `DO  - ${c.doi}`, `UR  - ${c.url}`, "ER  - "].join("\n");
  }
}

export const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));
