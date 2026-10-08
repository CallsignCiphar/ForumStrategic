import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { articleHref, researchHref } from "@/lib/site";
import { PORTAL_URL } from "@/lib/demo";
import { BEYOND, dotsPath, LABELS, MAP_H, MAP_W, mapDots, PLACES, project } from "@/lib/strategic-map";
import { fmt, loadConcept } from "../data";
import { Switcher } from "../Switcher";
import { MapExplorer, type MapStory } from "./MapExplorer";
import "../concepts.css";
import "./d.css";
import { previewOnly } from "@/lib/preview";

export const metadata: Metadata = { title: "Concept D — The Strategic Map", robots: { index: false } };
export const revalidate = 300;

export default async function ConceptD() {
  previewOnly();
  const { feed, all, trackers, papers } = await loadConcept();
  const bySlug = new Map(all.map((a) => [a.slug, a]));
  const toStory = (slug: string): MapStory | null => {
    const a = bySlug.get(slug);
    return a ? { slug, title: a.title, topic: a.topic.subtopic?.name ?? a.topic.name, format: a.format, date: a.publishedAt, year: Number(a.publishedAt.slice(0, 4)), image: a.image?.url ?? null } : null;
  };
  const places = PLACES.map((p) => {
    const [x, y] = project(p.coord);
    return { id: p.id, name: p.name, theatre: p.theatre, x, y, stories: p.slugs.map(toStory).filter((s): s is MapStory => s !== null) };
  });
  const beyond = BEYOND.map((b) => ({ ...b, stories: b.slugs.map(toStory).filter((s): s is MapStory => s !== null) }));
  const labels = LABELS.map((l) => { const [x, y] = project(l.coord); return { text: l.text, x, y, kind: l.kind }; });
  const dots = mapDots();
  const lead = feed.lead;

  return (
    <div className="concept cd">
      <header className="cd-top">
        <Link href="/" className="cd-brand">
          <span className="cd-seal"><Image src="/brand/psf-emblem-64.png" alt="" width={64} height={64} /></span>
          <span>Pakistan Strategic Forum</span>
        </Link>
        <nav className="cd-nav" aria-label="Sections">
          {[["Map", "/concepts/d"], ["Latest", "/latest"], ["Defence", "/topics/defence"], ["Geopolitics", "/topics/geopolitics"], ["Trackers", "/trackers"], ["Research", "/research"]].map(([l, h], i) => (
            <Link key={h} href={h} data-on={i === 0 || undefined}>{l}</Link>
          ))}
        </nav>
        <div className="cd-act">
          <a href={`${PORTAL_URL}/login`}>Sign in</a>
          <Link href="/#newsletter" className="cd-sub">Subscribe</Link>
        </div>
      </header>

      <section className="cd-hero" aria-labelledby="cd-h">
        <div className="cd-intro">
          <p className="cd-eyebrow">The strategic map</p>
          <h1 id="cd-h">Pakistan’s strategic landscape, <span>story by story.</span></h1>
          <form action="/search" className="cd-ask" role="search">
            <label htmlFor="cd-q" className="sr-only">Search</label>
            <input id="cd-q" name="q" placeholder="Ask about any place, platform or event…" autoComplete="off" />
            <button type="submit">Search</button>
          </form>
          <p className="cd-hint">Click a place on the map · drag through the years · filter by theatre</p>
        </div>
        <MapExplorer w={MAP_W} h={MAP_H} places={places} beyond={beyond} labels={labels}>
          <path d={dotsPath(dots.near, 1.7)} className="d-near" />
          <path d={dotsPath(dots.disputed, 1.9)} className="d-disputed" />
          <path d={dotsPath(dots.pk, 2.1)} className="d-pk" />
        </MapExplorer>
      </section>

      <main className="cd-below">
        <section className="cd-wrap cd-lead">
          <Link href={articleHref(lead.slug)} className="cd-lead-img">{lead.image && <Image src={lead.image.url} alt="" fill sizes="(max-width: 1023px) 100vw, 640px" />}</Link>
          <div>
            <p className="cd-eyebrow dark">Lead story · Karachi</p>
            <h2><Link href={articleHref(lead.slug)}>{lead.title}</Link></h2>
            <p>{lead.summary}</p>
            <p className="cd-meta">{lead.author.name} · {fmt(lead.publishedAt)}</p>
          </div>
        </section>

        <section className="cd-wrap cd-row">
          <h2 className="cd-h2">Following</h2>
          <div className="cd-trk">
            {trackers.map((t) => (
              <Link key={t.slug} href={`/trackers/${t.slug}`}>
                <span className={`cd-status s-${t.status.toLowerCase()}`}>{t.status}</span>
                <strong>{t.title}</strong>
                <span>{t.entries.length} updates · last {fmt(t.latestDate)}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="cd-wrap cd-row">
          <h2 className="cd-h2">PSF Research</h2>
          <div className="cd-papers">
            {papers.map((p) => (
              <Link key={p.slug} href={researchHref(`/papers/${p.slug}`)}>
                <span className="cd-p-type">{p.type} · Peer-reviewed</span>
                <strong>{p.title}</strong>
                <span>{p.authorNames.join(", ")}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="cd-foot">Pakistan Strategic Forum · Map shows approximate locations of archive stories (2020–2024). Disputed territory shown as disputed.</footer>
      <Switcher current="d" />
    </div>
  );
}
