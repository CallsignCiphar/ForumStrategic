import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { NavIcon } from "@/components/NavIcon";
import { CiteButton } from "@/components/research/CiteButton";
import { SaveButton } from "@/components/research/SaveButton";
import { PORTAL_URL } from "@/lib/demo";
import { formatDate } from "@/lib/format";
import { formatCount } from "@/lib/research";
import { loadResearch } from "@/lib/research-load";
import { OSINT } from "@/mock/osint";
import { person } from "@/mock/people";
import { CALLS, ISSUES, SERIES } from "@/mock/research";
import { rPath, researchAbs, researchUrl } from "@/lib/site";

export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "PSF Research — peer-reviewed research on Pakistan’s security and strategy" },
  description: "Peer-reviewed research papers, policy briefs and Emerging Scholars work on Pakistan’s defence, security and geopolitics — free to read, easy to cite.",
  alternates: { canonical: researchUrl("/") },
};

const TODAY = new Date("2026-10-08T00:00:00Z"); // demo reference date for deadlines
const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - TODAY.getTime()) / 86400000);

export default async function ResearchHub() {
  const { cards, topics, baseUrl } = await loadResearch();
  const current = ISSUES[0];
  const inIssue = cards.filter((c) => c.issue.id === current.id);
  const featured = cards.find((c) => c.slug === "narrative-resilience-information-operations") ?? cards[0];
  const latest = cards.filter((c) => c.slug !== featured.slug).slice(0, 4);
  const keywords = [...new Set(cards.flatMap((c) => c.keywords))].slice(0, 8);

  return (
    <>
      {/* Masthead + search */}
      <section className="rh-hero" aria-labelledby="rh-h">
        <div className="container rh-hero-grid">
          <div>
            <p className="rh-eyebrow">PSF Research · Peer-reviewed · Free to read</p>
            <h1 id="rh-h">Research that shapes Pakistan’s <em>strategic debate.</em></h1>
            <form action={rPath("/library")} className="rh-search" role="search">
              <label htmlFor="rh-q" className="sr-only">Search research</label>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input id="rh-q" name="q" placeholder="Search by title, author, keyword or DOI" autoComplete="off" />
              <select name="type" aria-label="Paper type" defaultValue="">
                <option value="">All types</option>
                {SERIES.map((s) => <option key={s.type} value={s.type}>{s.type}</option>)}
              </select>
              <button type="submit" className="btn btn-gold">Search</button>
            </form>
            <ul className="rh-popular" role="list" aria-label="Popular topics">
              <li>Popular:</li>
              {keywords.map((k) => <li key={k}><Link href={rPath(`/library?q=${encodeURIComponent(k)}`)}>{k}</Link></li>)}
            </ul>
          </div>

          <Link href={rPath(`/library?issue=${current.id}`)} className="rh-cover" aria-label={`Current issue: ${current.label}, ${current.theme}`}>
            <span className="rh-cover-top"><span>PSF Research</span><span>{formatDate(current.date)}</span></span>
            <span className="rh-cover-vol">{current.label}</span>
            <strong className="rh-cover-theme">{current.theme}</strong>
            <ol className="rh-cover-toc">
              {inIssue.map((c) => <li key={c.slug}><span>{c.title}</span><em>{c.authors[0].name}</em></li>)}
            </ol>
            <span className="rh-cover-cta">Read this issue <ArrowRight size={14} /></span>
          </Link>
        </div>
      </section>

      {/* Trust facts */}
      <section className="rh-facts" aria-label="How PSF Research works">
        <div className="container rh-facts-grid">
          {[
            ["Double-blind", "peer review by at least two subject experts"],
            ["42 days", "median time to first decision (target)"],
            ["DOI", "on every paper, plus Google Scholar indexing"],
            ["Free", "to read, download and cite — no paywall"],
          ].map(([a, b]) => <div key={a}><strong>{a}</strong><span>{b}</span></div>)}
        </div>
      </section>

      <div className="container rh-body">
        {/* Featured */}
        <section className="rh-featured" aria-labelledby="rh-feat-h">
          <Link href={rPath(`/papers/${featured.slug}`)} className="rh-feat-img" tabIndex={-1} aria-hidden="true">
            {featured.image && <Image src={featured.image} alt="" fill sizes="(max-width: 1023px) 100vw, 560px" />}
          </Link>
          <div>
            <p className="rh-kicker">Featured paper · {featured.area.subName}</p>
            <h2 id="rh-feat-h"><Link href={rPath(`/papers/${featured.slug}`)}>{featured.title}</Link></h2>
            <p className="rh-feat-authors">{featured.authors.map((a) => a.name).join(", ")} · {featured.authors[0].affiliation}</p>
            <div className="rh-findings">
              <p>Key findings</p>
              <ul>{featured.keyFindings.map((k) => <li key={k}>{k}</li>)}</ul>
            </div>
            <div className="rh-feat-actions">
              <Link href={rPath(`/papers/${featured.slug}`)} className="btn btn-primary">Read the paper</Link>
              <SaveButton slug={featured.slug} title={featured.title} />
              <CiteButton c={{ title: featured.title, authors: featured.authors.map((a) => a.name), year: featured.year, doi: featured.doi, url: researchAbs(baseUrl, `/papers/${featured.slug}`), issue: featured.issue.label }} />
              <span className="rh-feat-meta">{featured.pages} pp · {formatCount(featured.metrics.views)} reads · {featured.metrics.citations} citations</span>
            </div>
          </div>
        </section>

        {/* Browse by area */}
        <section className="rh-sec" aria-labelledby="rh-areas-h">
          <div className="rh-sec-head"><h2 id="rh-areas-h">Browse by research area</h2><Link href={rPath("/library")}>Full library <ArrowRight size={14} /></Link></div>
          <div className="rh-areas">
            {topics.map((t) => {
              const n = cards.filter((c) => c.area.topic === t.slug).length;
              return (
                <Link key={t.slug} href={rPath(`/library?area=${t.slug}`)} className="rh-area">
                  <span className="rh-area-ico"><NavIcon name={t.subtopics[0]?.slug} size={22} /></span>
                  <strong>{t.name}</strong>
                  <span>{t.subtopics.map((s) => s.name).join(" · ")}</span>
                  <em>{n} {n === 1 ? "paper" : "papers"}</em>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Latest */}
        <section className="rh-sec" aria-labelledby="rh-latest-h">
          <div className="rh-sec-head"><h2 id="rh-latest-h">Latest papers</h2><Link href={rPath("/library")}>All papers <ArrowRight size={14} /></Link></div>
          <ol className="rh-latest" role="list">
            {latest.map((c) => (
              <li key={c.slug}>
                <span className={`rs-type t-${c.type.split(" ")[0].toLowerCase()}`}>{c.type}</span>
                <h3><Link href={rPath(`/papers/${c.slug}`)}>{c.title}</Link></h3>
                <p>{c.authors.map((a) => a.name).join(", ")}</p>
                <span className="rh-latest-meta">{c.area.subName} · {formatDate(c.published)}</span>
                <SaveButton slug={c.slug} title={c.title} compact />
              </li>
            ))}
          </ol>
        </section>

        {/* Series */}
        <section className="rh-sec" aria-labelledby="rh-series-h">
          <div className="rh-sec-head"><h2 id="rh-series-h">Series</h2></div>
          <div className="rh-series">
            {SERIES.map((s) => (
              <Link key={s.type} href={rPath(`/library?type=${encodeURIComponent(s.type)}`)} className={`rh-serie t-${s.type.split(" ")[0].toLowerCase()}`}>
                <strong>{s.type}</strong>
                <span>{s.blurb}</span>
                <em>{cards.filter((c) => c.type === s.type).length} published <ArrowRight size={14} /></em>
              </Link>
            ))}
            <Link href="/osint" className="rh-serie t-osint">
              <strong>OSINT reports</strong>
              <span>Open-source investigations with stated methods and graded confidence.</span>
              <em>{OSINT.length} report <ArrowRight size={14} /></em>
            </Link>
          </div>
        </section>

        {/* Calls */}
        <section className="rh-sec" aria-labelledby="rh-calls-h">
          <div className="rh-sec-head"><h2 id="rh-calls-h">Open calls for papers</h2><Link href={rPath("/calls")}>All calls <ArrowRight size={14} /></Link></div>
          <div className="rh-calls">
            {CALLS.map((c) => {
              const d = daysLeft(c.abstractsDue);
              return (
                <Link key={c.slug} href={rPath(`/calls#${c.slug}`)} className="rh-call">
                  <span className="rh-call-status">{c.status} · {c.issue}</span>
                  <strong>{c.title}</strong>
                  <span className="rh-call-scope">{c.scope}</span>
                  <span className="rh-call-due"><b>{d}</b> days left · abstracts due {formatDate(c.abstractsDue)}</span>
                  <span className="rh-call-eds">Guest editors: {c.guestEditors.map((g) => person(g).name).join(", ")}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Paths */}
        <section className="rh-paths" aria-label="Get involved">
          <div className="rh-path">
            <span className="rh-path-n">01</span>
            <h3>Publish with PSF</h3>
            <p>Send a paper or policy brief. A named editor checks it within a week, then two experts review it blind. You see every stage in your dashboard.</p>
            <div><a href={`${PORTAL_URL}/submissions/new?type=research`} className="btn btn-primary btn-sm">Submit a paper</a><Link href={rPath("/guidelines")}>Author guidelines →</Link></div>
          </div>
          <div className="rh-path">
            <span className="rh-path-n">02</span>
            <h3>Review for PSF</h3>
            <p>Academics and practitioners review in their own field, a few papers a year. Reviews are credited on your public profile.</p>
            <div><a href={`${PORTAL_URL}/apply`} className="btn btn-outline btn-sm">Join the reviewer pool</a><Link href="/editorial-board">Editorial board →</Link></div>
          </div>
          <div className="rh-path">
            <span className="rh-path-n">03</span>
            <h3>Emerging Scholars</h3>
            <p>Students and early-career researchers are paired with a senior mentor from first draft to publication.</p>
            <div><Link href={rPath("/calls#emerging-scholars-2027")} className="btn btn-outline btn-sm">Apply for 2027</Link><Link href={rPath("/scholars")}>Meet the scholars →</Link></div>
          </div>
        </section>

      </div>
    </>
  );
}
