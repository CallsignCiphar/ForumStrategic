import type { Metadata } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { articleHref, researchHref, topicHref } from "@/lib/site";
import { PORTAL_URL } from "@/lib/demo";
import { fmt, loadConcept } from "../data";
import { Switcher } from "../Switcher";
import "../concepts.css";
import "./b.css";
import { previewOnly } from "@/lib/preview";

const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--mono", display: "swap" });

export const metadata: Metadata = { title: "Concept B — Strategic intelligence", robots: { index: false } };
export const revalidate = 300;

const YEARS = [2020, 2021, 2022, 2023, 2024];

export default async function ConceptB() {
  previewOnly();
  const { feed, all, trackers, papers } = await loadConcept();
  const lead = feed.lead;
  const signals = all.slice(0, 9);
  const dom = feed.defence.domains;
  const iso = (d: string) => d.slice(0, 10);

  return (
    <div className={`concept cb ${mono.variable}`}>
      <header className="cb-top">
        <div className="cb-wrap cb-top-in">
          <Link href="/" className="cb-brand">
            <span className="cb-seal"><Image src="/brand/psf-emblem-64.png" alt="" width={64} height={64} /></span>
            <span><strong>PAKISTAN STRATEGIC FORUM</strong><em>Strategic briefing</em></span>
          </Link>
          <nav className="cb-nav" aria-label="Sections">
            {[["Brief", "/"], ["Defence", "/topics/defence"], ["Region", "/topics/geopolitics"], ["Nation", "/topics/national-affairs"], ["History", "/topics/history"], ["Trackers", "/trackers"], ["Research", "/research"]].map(([l, h], i) => (
              <Link key={h} href={h} data-on={i === 0 || undefined}>{l}</Link>
            ))}
          </nav>
          <div className="cb-act">
            <span className="cb-live"><i /> {trackers.length} LIVE</span>
            <a href={`${PORTAL_URL}/login`}>Sign in</a>
            <Link href="/#newsletter" className="cb-sub">Subscribe</Link>
          </div>
        </div>
      </header>

      <main className="cb-wrap cb-main">
        <div className="cb-grid">
          <section className="cb-panel cb-board" aria-labelledby="board-h">
            <header className="cb-ph"><h2 id="board-h">Situation board</h2><Link href="/trackers">All →</Link></header>
            <ul>
              {trackers.map((t) => {
                const counts = YEARS.map((y) => t.entries.filter((e) => e.date.startsWith(String(y))).length);
                const max = Math.max(1, ...counts);
                return (
                  <li key={t.slug}>
                    <Link href={`/trackers/${t.slug}`} className="cb-trk">
                      <span className={`cb-dot s-${t.status.toLowerCase()}`} />
                      <span className="cb-trk-body">
                        <span className="cb-mono cb-dim">{t.status.toUpperCase()} · {t.entries.length} ENTRIES</span>
                        <strong>{t.title}</strong>
                        <span className="cb-mono cb-dim">LAST {iso(t.latestDate)}</span>
                      </span>
                      <span className="cb-spark" aria-label={`Updates per year ${YEARS.join(", ")}: ${counts.join(", ")}`}>
                        {counts.map((c, i) => <span key={i} style={{ height: `${Math.max(8, (c / max) * 100)}%` }} data-on={c > 0} />)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="cb-legend cb-mono">BARS · ENTRIES PER YEAR 2020–2024</p>
          </section>

          <section className="cb-panel cb-lead" aria-labelledby="lead-h">
            <header className="cb-ph"><h2 id="lead-h">Lead assessment</h2><span className="cb-mono cb-dim">{iso(lead.publishedAt)}</span></header>
            <div className="cb-lead-in">
              <Link href={articleHref(lead.slug)} className="cb-lead-img">
                {lead.image && <Image src={lead.image.url} alt="" fill priority sizes="(max-width: 1023px) 100vw, 520px" />}
                <span className="cb-corner tl" /><span className="cb-corner br" />
              </Link>
              <div>
                <dl className="cb-tags cb-mono">
                  <div><dt>SECTOR</dt><dd>{lead.topic.subtopic?.name ?? lead.topic.name}</dd></div>
                  <div><dt>TYPE</dt><dd>{lead.format}</dd></div>
                  <div><dt>READ</dt><dd>{lead.readingMinutes} MIN</dd></div>
                </dl>
                <h1 className="cb-lead-title"><Link href={articleHref(lead.slug)}>{lead.title}</Link></h1>
                <p className="cb-bluf"><span className="cb-mono">BLUF</span> {lead.summary}</p>
                <Link href={articleHref(lead.slug)} className="cb-btn">Open assessment →</Link>
              </div>
            </div>
          </section>

          <section className="cb-panel cb-signals" aria-labelledby="sig-h">
            <header className="cb-ph"><h2 id="sig-h">Signals</h2><Link href="/latest">Feed →</Link></header>
            <ol>
              {signals.map((a) => (
                <li key={a.slug}>
                  <span className="cb-mono cb-dim">{iso(a.publishedAt)}</span>
                  <span className="cb-chip cb-mono">{a.format.toUpperCase()}</span>
                  <Link href={articleHref(a.slug)}>{a.title}</Link>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="cb-panel cb-matrix" aria-labelledby="mx-h">
          <header className="cb-ph"><h2 id="mx-h">Defence domains</h2><Link href="/topics/defence">Open sector →</Link></header>
          <div className="cb-mx">
            {dom.map((d, i) => (
              <Link key={d.subtopic.slug} href={topicHref("defence", d.subtopic.slug)} className="cb-cell">
                <span className="cb-mono cb-dim">D-0{i + 1}</span>
                <strong>{d.subtopic.name}</strong>
                <span className="cb-big">{String(d.articleCount).padStart(2, "0")}</span>
                <span className="cb-mono cb-dim">FILES</span>
                {d.start && <span className="cb-cell-last">{d.start.title}</span>}
              </Link>
            ))}
          </div>
        </section>

        <div className="cb-grid two">
          <section className="cb-panel cb-deep" aria-labelledby="deep-h">
            <Link href={articleHref(feed.inDepth.slug)} className="cb-deep-img">
              {feed.inDepth.image && <Image src={feed.inDepth.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 640px" />}
            </Link>
            <div className="cb-deep-in">
              <span className="cb-mono cb-gold">INVESTIGATION · {iso(feed.inDepth.publishedAt)}</span>
              <h2 id="deep-h"><Link href={articleHref(feed.inDepth.slug)}>{feed.inDepth.title}</Link></h2>
              <p>{feed.inDepth.summary}</p>
            </div>
          </section>
          <section className="cb-panel cb-research" aria-labelledby="rs-h">
            <header className="cb-ph"><h2 id="rs-h">Research desk</h2><Link href={researchHref("/")}>Library →</Link></header>
            <ul>
              {papers.map((p) => (
                <li key={p.slug}>
                  <Link href={researchHref(`/papers/${p.slug}`)}>
                    <span className="cb-mono cb-dim">{p.doi}</span>
                    <strong>{p.title}</strong>
                    <span className="cb-mono"><span className="cb-ok">✓ PEER REVIEWED</span> · {p.type.toUpperCase()} · {p.pages}PP</span>
                  </Link>
                </li>
              ))}
            </ul>
            <a href={`${PORTAL_URL}/apply`} className="cb-btn ghost">Submit research →</a>
          </section>
        </div>

        <section className="cb-panel cb-hist" aria-labelledby="h-h">
          <header className="cb-ph"><h2 id="h-h">Archive · history &amp; profiles</h2><Link href="/topics/history">Archive →</Link></header>
          <div className="cb-hist-row">
            {feed.history.stories.map((a) => (
              <Link key={a.slug} href={articleHref(a.slug)} className="cb-h">
                <span className="cb-mono cb-dim">{iso(a.publishedAt)}</span>
                <strong>{a.title}</strong>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="cb-foot cb-mono">PAKISTAN STRATEGIC FORUM · ARCHIVE RECORDS SHOWN WITH ORIGINAL DATES · {fmt(new Date().toISOString())}</footer>
      <Switcher current="b" />
    </div>
  );
}
