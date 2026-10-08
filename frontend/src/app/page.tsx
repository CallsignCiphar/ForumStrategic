import type { ArticleSummary, HomeFeed } from "@psf/contracts";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/Icons";
import { AtlasPreview } from "@/components/atlas/AtlasPreview";
import { JsonLd } from "@/components/JsonLd";
import { NewsletterForm } from "@/components/NewsletterForm";
import { api, PUBLIC_API } from "@/lib/api";
import { loadAtlas } from "@/lib/atlas";
import { articleMap, PORTAL_URL } from "@/lib/demo";
import { formatDate, formatShortDate } from "@/lib/format";
import { graph, homeSchema } from "@/lib/schema";
import { articleHref, researchHref, topicHref, SHOW_PREVIEW } from "@/lib/site";
import { person } from "@/mock/people";
import { PAPERS } from "@/mock/research";
import { TRACKERS } from "@/mock/trackers";

export const revalidate = 120;

export default async function HomePage() {
  let feed: HomeFeed;
  try {
    feed = await api.home();
  } catch (err) {
    console.error("[home] failed to load feed:", err);
    return (
      <section className="container page-body">
        <div className="empty-state"><h1>We’ll be right back</h1><p>The latest coverage couldn’t be loaded. Please refresh in a moment.</p></div>
      </section>
    );
  }
  const [map, atlas] = await Promise.all([articleMap(), loadAtlas()]);
  const lead = feed.lead;
  const top = [...feed.secondary, feed.latest[0]];
  const [bigLatest, ...restLatest] = feed.latest.slice(1).concat(feed.geopolitics.stories).slice(0, 5);

  return (
    <>
      <h1 className="sr-only">Pakistan Strategic Forum — defence, geopolitics and national security</h1>

      {/* 1. Front page — navy band */}
      <section className="front" aria-label="Top stories">
        <div className="container">
          <div className="front-grid">
            <div className="front-copy">
              <p className="front-kicker intro" style={{ "--d": 0 } as React.CSSProperties}>
                <span className="front-dot" aria-hidden="true" /> Lead story · <Topic a={lead} dark />
              </p>
              <h2 className="front-title intro-solid" style={{ "--d": 1 } as React.CSSProperties}>
                <Link href={articleHref(lead.slug)}>{lead.title}</Link>
              </h2>
              <p className="front-dek intro" style={{ "--d": 2 } as React.CSSProperties}>{lead.summary}</p>
              <div className="front-meta intro" style={{ "--d": 3 } as React.CSSProperties}>
                <Link href={articleHref(lead.slug)} className="btn btn-gold">Read the story <ArrowRight size={16} /></Link>
                <span>{lead.author.name} · {formatDate(lead.publishedAt)} · {lead.readingMinutes} min read</span>
              </div>
            </div>
            <Link href={articleHref(lead.slug)} className="front-img story" tabIndex={-1} aria-hidden="true">
              {lead.image && <Image src={lead.image.url} alt="" fill priority fetchPriority="high" sizes="(max-width: 1023px) 100vw, 620px" />}
            </Link>
          </div>
          <ol className="front-rail" role="list">
            {top.map((a, i) => (
              <li key={a.slug} className="intro" style={{ "--d": 4 + i } as React.CSSProperties}>
                <span className="rail-n">{String(i + 2).padStart(2, "0")}</span>
                <div>
                  <Topic a={a} dark />
                  <h3><Link href={articleHref(a.slug)}>{a.title}</Link></h3>
                  <span className="rail-date">{formatShortDate(a.publishedAt)}</span>
                </div>
              </li>
            ))}
          </ol>
          <p className="front-note">Includes articles from the PakStrategic archive ({formatShortDate(feed.stats.earliest)} – {formatShortDate(feed.stats.latest)}), shown with their original dates.</p>
        </div>
      </section>

      {/* 2. Live trackers (preview content: hidden unless enabled) */}
      {SHOW_PREVIEW && (<>
      <section className="trackers-band" aria-labelledby="trk-h">
        <div className="container trackers-band-inner">
          <div className="band-head">
            <h2 id="trk-h"><span className="live-dot" aria-hidden="true" /> Live trackers</h2>
            <Link href="/trackers" className="see-all">All trackers <ArrowRight size={14} /></Link>
          </div>
          <ul role="list" className="trk-list">
            {TRACKERS.map((t) => {
              const e = t.entries[0];
              const a = e.articleSlug ? map.get(e.articleSlug) : undefined;
              return (
                <li key={t.slug}>
                  <Link href={`/trackers/${t.slug}`} className="trk">
                    <span className={`trk-status s-${t.status.toLowerCase()}`}>{t.status}</span>
                    <strong>{t.title}</strong>
                    <span className="trk-meta">Updated {formatShortDate(a?.publishedAt ?? e.date)} · {t.entries.length} updates</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      </>)}

      {/* 2b. Atlas — flashpoints map */}
      <AtlasPreview data={atlas} />

      {/* 3. Latest — asymmetric */}
      <Section id="latest" title="Latest analysis" href="/latest">
        <div className="mag">
          {bigLatest && (
            <article className="mag-big story" data-reveal-item>
              <Img a={bigLatest} className="mag-big-img" sizes="(max-width: 1023px) 100vw, 640px" />
              <Topic a={bigLatest} />
              <h3><Link href={articleHref(bigLatest.slug)}>{bigLatest.title}</Link></h3>
              <p>{bigLatest.summary}</p>
              <Meta a={bigLatest} long />
            </article>
          )}
          <ol role="list" className="mag-list">
            {restLatest.map((a, i) => (
              <li key={a.slug} className="story" data-reveal-item>
                <span className="mag-n">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <Topic a={a} />
                  <h3><Link href={articleHref(a.slug)}>{a.title}</Link></h3>
                  <Meta a={a} />
                </div>
                <Img a={a} className="mag-thumb" sizes="120px" />
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 4. Defence */}
      <Section id="defence" title="Defence" href={topicHref("defence")} lede={feed.defence.topic.description}>
        <div className="domains">
          {feed.defence.domains.map((d, i) => (
            <div key={d.subtopic.slug} className="domain story" data-reveal-item>
              <Link href={topicHref("defence", d.subtopic.slug)} className="domain-head">
                <span className="domain-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="domain-name">{d.subtopic.name}</span>
                <ArrowRight size={16} />
              </Link>
              {d.start && (
                <>
                  <Img a={d.start} className="domain-img" sizes="(max-width: 639px) 100vw, 300px" />
                  <h3><Link href={articleHref(d.start.slug)}>{d.start.title}</Link></h3>
                </>
              )}
              <p className="domain-count">{d.articleCount} {d.articleCount === 1 ? "article" : "articles"}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 5. In depth — cinematic */}
      <section className="cine" aria-labelledby="deep-h" data-reveal>
        <Link href={articleHref(feed.inDepth.slug)} className="cine-img" tabIndex={-1} aria-hidden="true">
          {feed.inDepth.image && <Image src={feed.inDepth.image.url} alt="" fill sizes="100vw" />}
        </Link>
        <div className="container cine-inner" data-reveal-item>
          <p className="cine-label" id="deep-h">In depth · {feed.inDepth.format === "Report" ? "Investigation" : feed.inDepth.format}</p>
          <h2><Link href={articleHref(feed.inDepth.slug)}>{feed.inDepth.title}</Link></h2>
          <p className="cine-dek">{feed.inDepth.summary}</p>
          <div className="cine-meta">
            <Link href={articleHref(feed.inDepth.slug)} className="btn btn-gold">Read the investigation <ArrowRight size={16} /></Link>
            <span>{feed.inDepth.author.name} · {formatDate(feed.inDepth.publishedAt)} · {feed.inDepth.readingMinutes} min read</span>
          </div>
        </div>
      </section>

      {/* 6. Geopolitics + National Affairs */}
      <div className="container split">
        {[feed.geopolitics, { topic: feed.nationalAffairs.topic, feature: feed.nationalAffairs.stories[0], stories: feed.nationalAffairs.stories.slice(1) }].map((col) => (
          <section key={col.topic.slug} className="split-col" aria-labelledby={`${col.topic.slug}-h`} data-reveal>
            <SecBar id={`${col.topic.slug}-h`} title={col.topic.name} href={topicHref(col.topic.slug)} />
            {col.feature && (
              <article className="split-feature story" data-reveal-item>
                <Img a={col.feature} className="split-img" sizes="(max-width: 1023px) 100vw, 600px" />
                <Topic a={col.feature} />
                <h3><Link href={articleHref(col.feature.slug)}>{col.feature.title}</Link></h3>
                <Meta a={col.feature} />
              </article>
            )}
            <ul role="list" className="text-list">
              {col.stories.map((a) => (
                <li key={a.slug}><Topic a={a} /><Link href={articleHref(a.slug)}>{a.title}</Link><Meta a={a} /></li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* 7. Research — journal covers (preview content: hidden unless enabled) */}
      {SHOW_PREVIEW && (<>
      <section className="research-band" aria-labelledby="research-h" data-reveal>
        <div className="container">
          <SecBar id="research-h" title="PSF Research" href={researchHref("/")} />
          <p className="sec-lede">Peer-reviewed papers and policy briefs, reviewed by senior academics.</p>
          <div className="covers">
            {PAPERS.map((p, i) => (
              <Link key={p.slug} href={researchHref(`/papers/${p.slug}`)} className="cover-card" data-reveal-item>
                <span className="cover-top"><span>PSF Research</span><span>No. {String(14 - i * 4).padStart(2, "0")}</span></span>
                <span className="cover-type">{p.type}</span>
                <strong className="cover-title">{p.title}</strong>
                <span className="cover-author">{p.authors.map((x) => person(x).name).join(", ")}</span>
                <span className="cover-foot">✓ Peer-reviewed · {p.pages} pp</span>
              </Link>
            ))}
            <div className="cover-cta" data-reveal-item>
              <strong>Publish your research with PSF</strong>
              <p>Double-blind peer review, a citable DOI and readers who matter.</p>
              <a href={`${PORTAL_URL}/apply`} className="btn btn-primary">Apply to contribute</a>
              <Link href="/write" className="see-all">How it works <ArrowRight size={14} /></Link>
            </div>
          </div>
        </div>
      </section>

      </>)}

      {/* 8. History */}
      <Section id="history" title="History & profiles" href={topicHref("history")}>
        <div className="history">
          {feed.history.stories.map((a) => (
            <article key={a.slug} className="hist story" data-reveal-item>
              <Link href={articleHref(a.slug)} className={`hist-img${a.image ? "" : " hist-ph"}`} tabIndex={-1} aria-hidden="true">
                {a.image ? <Image src={a.image.url} alt="" fill sizes="(max-width: 639px) 100vw, 300px" /> : <span>{a.tags[0] ?? a.topic.subtopic?.name}</span>}
              </Link>
              <Topic a={a} />
              <h3><Link href={articleHref(a.slug)}>{a.title}</Link></h3>
              <Meta a={a} />
            </article>
          ))}
        </div>
      </Section>

      {/* 9. Newsletter */}
      <section id="newsletter" className="nl-band" aria-labelledby="nl-h">
        <div className="container nl-inner">
          <div>
            <p className="nl-eyebrow">The PSF briefing</p>
            <h2 id="nl-h">Understand what moved — in one short email.</h2>
            <p>New reporting, analysis and research from PSF. No spam; unsubscribe any time.</p>
          </div>
          <NewsletterForm apiBase={PUBLIC_API} />
        </div>
      </section>

      <JsonLd data={graph(homeSchema(feed))} />
    </>
  );
}

/* ---------------------------------------------------------------- parts */

function SecBar({ id, title, href }: { id: string; title: string; href: string }) {
  return (
    <div className="sec-bar">
      <h2 id={id}>{title}</h2>
      <span className="sec-rule" aria-hidden="true" />
      <Link href={href} className="see-all">See all <ArrowRight size={14} /></Link>
    </div>
  );
}

function Section({ id, title, href, lede, children }: { id: string; title: string; href: string; lede?: string; children: React.ReactNode }) {
  return (
    <section className="container home-sec" aria-labelledby={`${id}-h`} data-reveal>
      <SecBar id={`${id}-h`} title={title} href={href} />
      {lede && <p className="sec-lede">{lede}</p>}
      {children}
    </section>
  );
}

function Topic({ a, dark = false }: { a: ArticleSummary; dark?: boolean }) {
  const sub = a.topic.subtopic;
  return <Link href={topicHref(a.topic.slug, sub?.slug)} className={`topic${dark ? " topic-dark" : ""}`}>{sub?.name ?? a.topic.name}</Link>;
}

function Meta({ a, long = false }: { a: ArticleSummary; long?: boolean }) {
  return (
    <p className="meta">
      {long && <span>{a.author.name}</span>}
      <time dateTime={a.publishedAt}>{long ? formatDate(a.publishedAt) : formatShortDate(a.publishedAt)}</time>
      {long && <span>{a.readingMinutes} min read</span>}
    </p>
  );
}

function Img({ a, className, sizes }: { a: ArticleSummary; className: string; sizes: string }) {
  return (
    <Link href={articleHref(a.slug)} className={`${className} img-box${a.image ? "" : " ph"}`} tabIndex={-1} aria-hidden="true">
      {a.image ? <Image src={a.image.url} alt="" fill sizes={sizes} /> : <span className="ph-label">{a.topic.subtopic?.name ?? a.topic.name}<em>{a.format}</em></span>}
    </Link>
  );
}
