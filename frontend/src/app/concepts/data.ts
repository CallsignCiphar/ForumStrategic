import type { ArticleSummary } from "@psf/contracts";
import { api } from "@/lib/api";
import { articleMap } from "@/lib/demo";
import { person } from "@/mock/people";
import { PAPERS } from "@/mock/research";
import { TRACKERS } from "@/mock/trackers";

/** Shared real content for the three design concepts. */
export async function loadConcept() {
  const feed = await api.home();
  const map = await articleMap();
  const all = [...map.values()];
  const trackers = TRACKERS.map((t) => {
    const e = t.entries[0];
    const a = e.articleSlug ? map.get(e.articleSlug) : undefined;
    return { ...t, latestTitle: a?.title ?? e.headline ?? "", latestDate: a?.publishedAt ?? e.date, cover: map.get(t.coverSlug)?.image ?? null };
  });
  const papers = PAPERS.map((p) => ({ ...p, authorNames: p.authors.map((a) => person(a).name), image: map.get(p.imageFrom)?.image ?? null }));
  const used = new Set<string>([feed.lead.slug, ...feed.secondary.map((a) => a.slug)]);
  const pool = (n: number, filter: (a: ArticleSummary) => boolean = () => true) => {
    const out = all.filter((a) => !used.has(a.slug) && filter(a)).slice(0, n);
    out.forEach((a) => used.add(a.slug));
    return out;
  };
  return { feed, all, trackers, papers, pool };
}

export const dFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
export const fmt = (iso: string) => dFmt.format(new Date(iso));
