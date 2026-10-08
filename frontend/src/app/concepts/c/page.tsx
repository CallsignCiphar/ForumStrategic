import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { articleHref, researchHref, topicHref } from "@/lib/site";
import { PORTAL_URL } from "@/lib/demo";
import { fmt, loadConcept } from "../data";
import { Switcher } from "../Switcher";
import "../concepts.css";
import "./c.css";
import { previewOnly } from "@/lib/preview";

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--display", display: "swap" });

export const metadata: Metadata = { title: "Concept C — Bold contemporary", robots: { index: false } };
export const revalidate = 300;

export default async function ConceptC() {
  previewOnly();
  const { feed, trackers, papers, pool } = await loadConcept();
  const lead = feed.lead;
  const mosaic = [...feed.secondary, ...pool(5)];
  const [m1, m2, m3, m4, m5, m6, m7] = mosaic;

  return (
    <div className={`concept cc ${grotesk.variable}`}>
      <header className="cc-top">
        <div className="cc-wrap cc-top-in">
          <Link href="/" className="cc-brand">
            <Image src="/brand/psf-emblem-300.png" alt="" width={300} height={300} />
            <span>PSF<em>Pakistan Strategic Forum</em></span>
          </Link>
          <nav className="cc-nav" aria-label="Sections">
            {[["Latest", "/latest"], ["Defence", "/topics/defence"], ["Geopolitics", "/topics/geopolitics"], ["Nation", "/topics/national-affairs"], ["History", "/topics/history"], ["Trackers", "/trackers"], ["Research", "/research"]].map(([l, h]) => (
              <Link key={h} href={h}>{l}</Link>
            ))}
          </nav>
          <div className="cc-act">
            <a href={`${PORTAL_URL}/login`}>Sign in</a>
            <Link href="/#newsletter" className="cc-pill dark">Subscribe</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="cc-wrap cc-hero">
          <div className="cc-hero-copy">
            <Link href={topicHref(lead.topic.slug, lead.topic.subtopic?.slug)} className="cc-pill gold">{lead.topic.subtopic?.name ?? lead.topic.name}</Link>
            <h1><Link href={articleHref(lead.slug)}>{lead.title}</Link></h1>
            <p>{lead.summary}</p>
            <div className="cc-hero-meta">
              <Link href={articleHref(lead.slug)} className="cc-pill dark big">Read story ↗</Link>
              <span>{lead.author.name} · {fmt(lead.publishedAt)}</span>
            </div>
          </div>
          <Link href={articleHref(lead.slug)} className="cc-hero-img">
            <span className="cc-block" aria-hidden="true" />
            <span className="cc-img-in">{lead.image && <Image src={lead.image.url} alt="" fill priority sizes="(max-width: 1023px) 100vw, 640px" />}</span>
          </Link>
        </section>

        <section className="cc-tracking">
          <div className="cc-wrap cc-tracking-in">
            <h2>Now<br />tracking</h2>
            {trackers.map((t, i) => (
              <Link key={t.slug} href={`/trackers/${t.slug}`} className={`cc-trk c${i}`}>
                <span className="cc-trk-status">● {t.status}</span>
                <strong>{t.title}</strong>
                <span>{t.entries.length} updates · {fmt(t.latestDate)}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="cc-wrap cc-sec">
          <div className="cc-sec-head"><h2>The latest</h2><Link href="/latest" className="cc-pill">Everything ↗</Link></div>
          <div className="cc-mosaic">
            {m1 && <Tile a={m1} cls="t-tall" />}
            {m2 && <TextTile a={m2} cls="t-gold" />}
            {m3 && <Tile a={m3} cls="t-wide" />}
            {m4 && <TextTile a={m4} cls="t-navy" />}
            {m5 && <Tile a={m5} cls="t-sq" />}
            {m6 && <TextTile a={m6} cls="t-blue" />}
            {m7 && <Tile a={m7} cls="t-sq" />}
          </div>
        </section>

        <section className="cc-numbers">
          <div className="cc-wrap cc-numbers-in">
            <div><strong>{feed.stats.articles}</strong><span>articles in the archive</span></div>
            <div><strong>4</strong><span>desks: defence, region, nation, history</span></div>
            <div><strong>{trackers.length}</strong><span>live trackers</span></div>
            <div><strong>{feed.stats.earliest.slice(0, 4)}–{feed.stats.latest.slice(2, 4)}</strong><span>years of reporting</span></div>
          </div>
        </section>

        <section className="cc-wrap cc-sec">
          <div className="cc-sec-head"><h2>Defence, by domain</h2><Link href="/topics/defence" className="cc-pill">Defence ↗</Link></div>
          <div className="cc-domains">
            {feed.defence.domains.map((d) => (
              <Link key={d.subtopic.slug} href={topicHref("defence", d.subtopic.slug)} className="cc-domain">
                <span className="cc-domain-img">{d.start?.image && <Image src={d.start.image.url} alt="" fill sizes="300px" />}</span>
                <span className="cc-domain-name">{d.subtopic.name}</span>
                <span className="cc-domain-count">{d.articleCount}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="cc-deep">
          <div className="cc-wrap cc-deep-in">
            <div>
              <span className="cc-pill gold">The investigation</span>
              <h2><Link href={articleHref(feed.inDepth.slug)}>{feed.inDepth.title}</Link></h2>
              <p>{feed.inDepth.summary}</p>
              <Link href={articleHref(feed.inDepth.slug)} className="cc-pill light big">Read the investigation ↗</Link>
            </div>
            <Link href={articleHref(feed.inDepth.slug)} className="cc-deep-img">{feed.inDepth.image && <Image src={feed.inDepth.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 640px" />}</Link>
          </div>
        </section>

        <section className="cc-wrap cc-sec">
          <div className="cc-sec-head"><h2>Research, peer-reviewed</h2><Link href={researchHref("/")} className="cc-pill">Library ↗</Link></div>
          <div className="cc-papers">
            {papers.map((p, i) => (
              <Link key={p.slug} href={researchHref(`/papers/${p.slug}`)} className={`cc-paper p${i}`}>
                <span className="cc-paper-type">{p.type}</span>
                <strong>{p.title}</strong>
                <span>{p.authorNames.join(", ")}</span>
                <span className="cc-paper-ok">✓ Peer-reviewed</span>
              </Link>
            ))}
            <a href={`${PORTAL_URL}/apply`} className="cc-paper cta">
              <strong>Your research here.</strong>
              <span>Apply to publish with PSF ↗</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="cc-foot">
        <div className="cc-wrap">
          <p className="cc-foot-big">Pakistan Strategic Forum</p>
          <p className="cc-foot-small">Reporting, analysis and research on defence and strategic affairs. Archive pieces keep their original dates.</p>
        </div>
      </footer>
      <Switcher current="c" />
    </div>
  );
}

type A = Awaited<ReturnType<typeof loadConcept>>["all"][number];

function Tile({ a, cls }: { a: A; cls: string }) {
  return (
    <Link href={articleHref(a.slug)} className={`cc-tile ${cls}`}>
      <span className="cc-tile-img">{a.image && <Image src={a.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 500px" />}</span>
      <span className="cc-tile-body">
        <span className="cc-tag">{a.topic.subtopic?.name ?? a.topic.name}</span>
        <strong>{a.title}</strong>
        <span className="cc-date">{fmt(a.publishedAt)}</span>
      </span>
    </Link>
  );
}

function TextTile({ a, cls }: { a: A; cls: string }) {
  return (
    <Link href={articleHref(a.slug)} className={`cc-tile text ${cls}`}>
      <span className="cc-tag">{a.topic.subtopic?.name ?? a.topic.name} · {a.format}</span>
      <strong>{a.title}</strong>
      <span className="cc-date">{fmt(a.publishedAt)} ↗</span>
    </Link>
  );
}
