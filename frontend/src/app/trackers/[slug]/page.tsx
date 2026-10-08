import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/PageParts";
import { FollowButton } from "@/components/FollowButton";
import { articleMap } from "@/lib/demo";
import { formatDate } from "@/lib/format";
import { graph } from "@/lib/schema";
import { articleHref, siteUrl } from "@/lib/site";
import { entity } from "@/mock/knowledge";
import { osint } from "@/mock/osint";
import { TRACKERS, tracker } from "@/mock/trackers";
import { previewOnly, SHOW_PREVIEW } from "@/lib/preview";

export const revalidate = 300;
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  if (!SHOW_PREVIEW) return [];
  return TRACKERS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = tracker((await params).slug);
  if (!t) return {};
  return { title: `${t.title} — tracker`, description: t.summary, alternates: { canonical: `/trackers/${t.slug}` } };
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });

export default async function TrackerPage({ params }: Props) {
  previewOnly();
  const t = tracker((await params).slug);
  if (!t) notFound();
  const map = await articleMap();
  const cover = map.get(t.coverSlug);
  const entries = t.entries.map((e) => {
    const a = e.articleSlug ? map.get(e.articleSlug) : undefined;
    const o = e.osintSlug ? osint(e.osintSlug) : undefined;
    return {
      ...e,
      date: a?.publishedAt ?? e.date,
      title: a?.title ?? e.headline ?? "",
      text: a?.summary ?? e.note ?? "",
      href: a ? articleHref(a.slug) : o ? `/osint/${o.slug}` : undefined,
      source: a ? `${a.author.name} · Pakistan Strategic Forum` : "PSF OSINT Desk",
    };
  });
  const lastUpdated = entries[0]?.date;

  return (
    <article className="tracker-page">
      <header className="tracker-hero grain">
        <div className="tracker-hero-media duo duo-deep" aria-hidden="true">
          {cover?.image && <Image src={cover.image.url} alt="" fill priority sizes="100vw" />}
        </div>
        <div className="container tracker-hero-inner">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Trackers", href: "/trackers" }, { name: t.title, href: `/trackers/${t.slug}` }]} dark />
          <div className="tracker-hero-meta">
            <span className={`status-pill status-${t.status.toLowerCase()}`}><span className="status-dot" />{t.status}</span>
            <span>{t.topic}</span>
            {lastUpdated && <span>Last updated {formatDate(lastUpdated)}</span>}
          </div>
          <h1 className="tracker-title intro-solid">{t.title}</h1>
          <p className="tracker-summary">{t.summary}</p>
          <div className="tracker-actions">
            <FollowButton label="Follow this tracker" />
            <a href="#timeline" className="btn btn-light btn-sm arrow-link">Jump to timeline <ArrowRight size={14} /></a>
          </div>
        </div>
      </header>

      <div className="container tracker-layout">
        <aside className="tracker-aside" aria-label="Summary">
          <section className="know-box">
            <h2>What we know</h2>
            <ul role="list">{t.whatWeKnow.map((w) => <li key={w}>{w}</li>)}</ul>
          </section>
          <dl className="fact-grid">
            {t.keyFacts.map((f) => (
              <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
            ))}
          </dl>
          <section className="legend">
            <h2>How we label updates</h2>
            <p><span className="conf conf-confirmed">Confirmed</span> Verified by documents, official statements or multiple independent sources.</p>
            <p><span className="conf conf-likely">Likely</span> Strong evidence, not yet independently confirmed.</p>
            <p><span className="conf conf-unverified">Unverified</span> Reported, still being checked.</p>
          </section>
          {t.entities.length > 0 && (
            <section className="related-entities">
              <h2>In the knowledge base</h2>
              <ul role="list">
                {t.entities.map((s) => {
                  const e = entity(s);
                  return e ? <li key={s}><Link href={`/knowledge/${s}`}>{e.name}<span>{e.kind}</span></Link></li> : null;
                })}
              </ul>
            </section>
          )}
        </aside>

        <section id="timeline" className="timeline" aria-label="Timeline">
          <h2 className="timeline-heading">Timeline <span>{entries.length} updates · newest first</span></h2>
          <ol role="list">
            {entries.map((e, i) => (
              <li key={i} className="timeline-entry" data-kind={e.kind}>
                <div className="timeline-time">
                  <time dateTime={e.date}>{timeFmt.format(new Date(e.date))}</time>
                </div>
                <div className="timeline-card">
                  <div className="timeline-tags">
                    <span className="entry-kind">{e.kind}</span>
                    <span className={`conf conf-${e.confidence.toLowerCase()}`}>{e.confidence}</span>
                  </div>
                  <h3>{e.href ? <Link href={e.href}>{e.title}</Link> : e.title}</h3>
                  <p>{e.text}</p>
                  <p className="timeline-source">Source: {e.source}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <JsonLd
        data={graph({
          "@type": "LiveBlogPosting",
          headline: t.title,
          description: t.summary,
          url: siteUrl(`/trackers/${t.slug}`),
          coverageStartTime: entries[entries.length - 1]?.date,
          dateModified: lastUpdated,
          liveBlogUpdate: entries.map((e) => ({ "@type": "BlogPosting", headline: e.title, datePublished: e.date, ...(e.href ? { url: siteUrl(e.href) } : {}) })),
        })}
      />
    </article>
  );
}
