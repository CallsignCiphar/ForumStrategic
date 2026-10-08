"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatCount, type PaperCard } from "@/lib/research";
import { CiteButton } from "./CiteButton";
import { SaveButton } from "./SaveButton";
import { rPath, researchAbs } from "@/lib/site";

type Area = { slug: string; name: string };
type Sort = "newest" | "read" | "cited" | "title";
const TYPES = ["Research paper", "Policy brief", "Emerging Scholars"] as const;
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The research catalogue: search, filters, sort — state mirrored in the URL so results can be shared. */
export function ResearchLibrary({ papers, areas, baseUrl, initial }: {
  papers: PaperCard[]; areas: Area[]; baseUrl: string;
  initial: { q?: string; type?: string; area?: string; issue?: string; sort?: string };
}) {
  const [q, setQ] = useState(initial.q ?? "");
  const [types, setTypes] = useState<string[]>(initial.type ? initial.type.split(",") : []);
  const [area, setArea] = useState(initial.area ?? "");
  const [iss, setIss] = useState(initial.issue ?? "");
  const [sort, setSort] = useState<Sort>((initial.sort as Sort) || "newest");

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (types.length) p.set("type", types.join(","));
    if (area) p.set("area", area);
    if (iss) p.set("issue", iss);
    if (sort !== "newest") p.set("sort", sort);
    history.replaceState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}`);
  }, [q, types, area, iss, sort]);

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = (p: PaperCard) => [p.title, p.abstract, p.doi, p.area.topicName, p.area.subName, ...p.keywords, ...p.authors.map((a) => a.name)].join(" ").toLowerCase();
    const out = papers.filter((p) =>
      terms.every((t) => hay(p).includes(t)) &&
      (!types.length || types.includes(p.type)) &&
      (!area || p.area.topic === area) &&
      (!iss || p.issue.id === iss));
    return out.sort((a, b) =>
      sort === "read" ? b.metrics.views - a.metrics.views
        : sort === "cited" ? b.metrics.citations - a.metrics.citations
          : sort === "title" ? a.title.localeCompare(b.title)
            : b.published.localeCompare(a.published));
  }, [papers, q, types, area, iss, sort]);

  const count = (fn: (p: PaperCard) => boolean) => papers.filter(fn).length;
  const issues = [...new Map(papers.map((p) => [p.issue.id, p.issue.label])).entries()];
  const active = !!(q || types.length || area || iss);
  const clear = () => { setQ(""); setTypes([]); setArea(""); setIss(""); };

  return (
    <div className="rl">
      <aside className="rl-filters" aria-label="Filter research">
        <div className="rl-search">
          <label htmlFor="rl-q" className="sr-only">Search research</label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input id="rl-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, author, keyword or DOI" />
        </div>

        <fieldset>
          <legend>Type</legend>
          {TYPES.map((t) => (
            <label key={t} className="rl-check">
              <input type="checkbox" checked={types.includes(t)} onChange={() => setTypes((v) => (v.includes(t) ? v.filter((x) => x !== t) : [...v, t]))} />
              <span>{t}</span><em>{count((p) => p.type === t)}</em>
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Research area</legend>
          <label className="rl-check"><input type="radio" name="area" checked={!area} onChange={() => setArea("")} /><span>All areas</span><em>{papers.length}</em></label>
          {areas.map((a) => (
            <label key={a.slug} className="rl-check">
              <input type="radio" name="area" checked={area === a.slug} onChange={() => setArea(a.slug)} />
              <span>{a.name}</span><em>{count((p) => p.area.topic === a.slug)}</em>
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Issue</legend>
          <label className="rl-check"><input type="radio" name="issue" checked={!iss} onChange={() => setIss("")} /><span>All issues</span></label>
          {issues.map(([id, label]) => (
            <label key={id} className="rl-check">
              <input type="radio" name="issue" checked={iss === id} onChange={() => setIss(id)} />
              <span>{label}</span><em>{count((p) => p.issue.id === id)}</em>
            </label>
          ))}
        </fieldset>
      </aside>

      <div className="rl-results">
        <div className="rl-bar">
          <p aria-live="polite"><strong>{results.length}</strong> {results.length === 1 ? "paper" : "papers"}{active && <button type="button" className="rl-clear" onClick={clear}>Clear filters</button>}</p>
          <label className="rl-sort">
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest</option>
              <option value="read">Most read</option>
              <option value="cited">Most cited</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>

        <ol className="rl-list" role="list">
          {results.map((p) => (
            <li key={p.slug} className="rl-item">
              <div className="rl-item-top">
                <span className={`rs-type t-${p.type.split(" ")[0].toLowerCase()}`}>{p.type}</span>
                <span className="rs-reviewed">Peer-reviewed · {p.reviewers} reviewers</span>
              </div>
              <h2 className="rl-title"><Link href={rPath(`/papers/${p.slug}`)}>{p.title}</Link></h2>
              <p className="rl-authors">
                {p.authors.map((a, i) => <span key={a.slug}>{i > 0 && ", "}<Link href={rPath(`/scholars/${a.slug}`)}>{a.name}</Link></span>)}
                <span className="rl-aff"> · {p.authors[0].affiliation}</span>
              </p>
              <p className="rl-abstract">{p.abstract}</p>
              <ul className="rl-kw" role="list" aria-label="Keywords">
                {p.keywords.map((k) => <li key={k}><button type="button" onClick={() => setQ(k)}>{k}</button></li>)}
              </ul>
              <div className="rl-foot">
                <span className="rl-meta">{p.area.topicName} · {p.area.subName} · {p.issue.label} · {fmt.format(new Date(p.published))} · {p.pages} pp</span>
                <span className="rl-metrics">
                  <span><strong>{formatCount(p.metrics.views)}</strong> reads</span><span><strong>{formatCount(p.metrics.downloads)}</strong> downloads</span><span><strong>{p.metrics.citations}</strong> citations</span>
                </span>
                <span className="rl-actions">
                  <SaveButton slug={p.slug} title={p.title} />
                  <CiteButton c={{ title: p.title, authors: p.authors.map((a) => a.name), year: p.year, doi: p.doi, url: researchAbs(baseUrl, `/papers/${p.slug}`), issue: p.issue.label }} />
                  <Link href={rPath(`/papers/${p.slug}`)} className="rs-chip-btn primary">Read →</Link>
                </span>
              </div>
            </li>
          ))}
        </ol>
        {results.length === 0 && (
          <div className="rl-empty">
            <strong>No papers match.</strong>
            <p>Try a broader term, or <button type="button" onClick={clear}>clear all filters</button>. Can’t find research on your topic? <Link href={rPath("/calls")}>See open calls for papers</Link>.</p>
          </div>
        )}
      </div>
    </div>
  );
}
