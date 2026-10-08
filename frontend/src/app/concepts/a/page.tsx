import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { articleHref, researchHref, topicHref } from "@/lib/site";
import { PORTAL_URL } from "@/lib/demo";
import { fmt, loadConcept } from "../data";
import { Switcher } from "../Switcher";
import "../concepts.css";
import "./a.css";
import { previewOnly } from "@/lib/preview";

export const metadata: Metadata = { title: "Concept A — Prestige journal", robots: { index: false } };
export const revalidate = 300;

export default async function ConceptA() {
  previewOnly();
  const { feed, trackers, papers, pool } = await loadConcept();
  const lead = feed.lead;
  const briefing = [...feed.secondary, ...pool(3)];
  const essays = pool(3, (a) => Boolean(a.image));
  const defence = feed.defence.domains;
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());

  return (
    <div className="concept ca">
      <div className="ca-strip">
        <div className="ca-wrap ca-strip-in">
          <span>{today}</span>
          <span className="ca-strip-mid">Defence · Geopolitics · National Security</span>
          <span className="ca-strip-r"><Link href="/search">Search</Link><a href={`${PORTAL_URL}/login`}>Sign in</a><Link href="/#newsletter" className="ca-sub">Subscribe</Link></span>
        </div>
      </div>

      <header className="ca-mast ca-wrap">
        <Image src="/brand/psf-emblem-300.png" alt="" width={300} height={300} className="ca-emblem" priority />
        <p className="ca-name">Pakistan Strategic Forum</p>
        <p className="ca-tag">A journal of defence, security &amp; strategy</p>
        <nav className="ca-nav" aria-label="Sections">
          {[["Latest", "/latest"], ["Defence", "/topics/defence"], ["Geopolitics", "/topics/geopolitics"], ["National Affairs", "/topics/national-affairs"], ["History", "/topics/history"], ["Trackers", "/trackers"], ["Research", "/research"]].map(([l, h]) => (
            <Link key={h} href={h}>{l}</Link>
          ))}
        </nav>
      </header>

      <main className="ca-wrap">
        <section className="ca-front">
          <aside className="ca-col ca-brief">
            <h2 className="ca-label">The Briefing</h2>
            <ol>
              {briefing.map((a, i) => (
                <li key={a.slug}>
                  <span className="ca-num">{i + 1}</span>
                  <div>
                    <Link href={topicHref(a.topic.slug, a.topic.subtopic?.slug)} className="ca-kick">{a.topic.subtopic?.name ?? a.topic.name}</Link>
                    <Link href={articleHref(a.slug)} className="ca-hl">{a.title}</Link>
                  </div>
                </li>
              ))}
            </ol>
          </aside>

          <article className="ca-lead">
            <Link href={articleHref(lead.slug)} className="ca-lead-img">
              {lead.image && <Image src={lead.image.url} alt="" fill priority sizes="(max-width: 1023px) 100vw, 640px" />}
            </Link>
            <p className="ca-kick center">{lead.topic.name} · {lead.topic.subtopic?.name}</p>
            <h1 className="ca-lead-title"><Link href={articleHref(lead.slug)}>{lead.title}</Link></h1>
            <p className="ca-lead-dek">{lead.summary}</p>
            <p className="ca-by">By {lead.author.name} · {fmt(lead.publishedAt)}</p>
          </article>

          <aside className="ca-col ca-side">
            <h2 className="ca-label">Following</h2>
            <ul className="ca-trk">
              {trackers.map((t) => (
                <li key={t.slug}>
                  <Link href={`/trackers/${t.slug}`}>
                    <span className={`ca-status s-${t.status.toLowerCase()}`}>{t.status}</span>
                    <strong>{t.title}</strong>
                    <span className="ca-small">Last entry {fmt(t.latestDate)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="ca-note">
              <p className="ca-label">From the archive</p>
              <p>Every article is shown with its original date, author and sources.</p>
            </div>
          </aside>
        </section>

        <section className="ca-essay">
          <div className="ca-essay-text">
            <p className="ca-label gold">The Long Read</p>
            <h2><Link href={articleHref(feed.inDepth.slug)}>{feed.inDepth.title}</Link></h2>
            <p className="ca-drop">{feed.inDepth.summary}</p>
            <p className="ca-by">{feed.inDepth.author.name} · {fmt(feed.inDepth.publishedAt)} · {feed.inDepth.readingMinutes} min read</p>
          </div>
          <Link href={articleHref(feed.inDepth.slug)} className="ca-essay-img">
            {feed.inDepth.image && <Image src={feed.inDepth.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 560px" />}
          </Link>
        </section>

        <section className="ca-sec">
          <header className="ca-sec-head"><h2>Defence</h2><Link href="/topics/defence">The full section →</Link></header>
          <div className="ca-four">
            {defence.map((d) => (
              <article key={d.subtopic.slug} className="ca-card">
                <p className="ca-label">{d.subtopic.name}</p>
                {d.start?.image && <Link href={articleHref(d.start.slug)} className="ca-card-img"><Image src={d.start.image.url} alt="" fill sizes="300px" /></Link>}
                {d.start && <Link href={articleHref(d.start.slug)} className="ca-hl md">{d.start.title}</Link>}
                <p className="ca-small">{d.articleCount} {d.articleCount === 1 ? "article" : "articles"} in the archive</p>
              </article>
            ))}
          </div>
        </section>

        <section className="ca-sec">
          <header className="ca-sec-head"><h2>Analysis &amp; Opinion</h2><Link href="/latest">All analysis →</Link></header>
          <div className="ca-three">
            {essays.map((a) => (
              <article key={a.slug} className="ca-card">
                {a.image && <Link href={articleHref(a.slug)} className="ca-card-img wide"><Image src={a.image.url} alt="" fill sizes="400px" /></Link>}
                <Link href={topicHref(a.topic.slug, a.topic.subtopic?.slug)} className="ca-kick">{a.topic.subtopic?.name ?? a.topic.name}</Link>
                <Link href={articleHref(a.slug)} className="ca-hl lg">{a.title}</Link>
                <p className="ca-dek">{a.summary}</p>
                <p className="ca-by">{a.author.name}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="ca-research">
          <header className="ca-sec-head"><h2>PSF Research</h2><Link href={researchHref("/")}>The research library →</Link></header>
          <div className="ca-journals">
            {papers.map((p, i) => (
              <Link key={p.slug} href={researchHref(`/papers/${p.slug}`)} className="ca-journal">
                <span className="ca-j-top">PSF Research · Vol. 1 · No. {i + 1}</span>
                <span className="ca-j-rule" />
                <span className="ca-j-type">{p.type}</span>
                <strong>{p.title}</strong>
                <span className="ca-j-auth">{p.authorNames.join(", ")}</span>
                <span className="ca-j-seal">Peer reviewed</span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="ca-foot">
        <div className="ca-wrap ca-foot-in">
          <Image src="/brand/psf-emblem-300.png" alt="" width={300} height={300} className="ca-foot-emblem" />
          <p className="ca-name sm">Pakistan Strategic Forum</p>
          <p className="ca-small light">Reporting, analysis and research on defence and strategic affairs.</p>
        </div>
      </footer>
      <Switcher current="a" />
    </div>
  );
}
