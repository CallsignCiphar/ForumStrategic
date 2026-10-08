import type { ArticleDetail, ArticleSummary, Block } from "@psf/contracts";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportButton } from "@/components/ReportButton";
import { CopyLink } from "@/components/CopyLink";
import { ArrowRight, InfoIcon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { ArticleCard, Breadcrumbs, type Crumb } from "@/components/PageParts";
import { api, ApiRequestError } from "@/lib/api";
import { formatDate, wasUpdated } from "@/lib/format";
import { articleSchema, breadcrumbSchema, graph } from "@/lib/schema";
import { articleHref, authorHref, indexingAllowed, site, siteUrl, topicHref } from "@/lib/site";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  try {
    const { items } = await api.articles({ pageSize: 50 });
    return items.map((a) => ({ slug: a.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string): Promise<ArticleDetail | null> {
  try {
    return await api.article(slug);
  } catch (e) {
    if (e instanceof ApiRequestError && e.status === 404) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await load(slug);
  if (!a) return { title: "Article not found" };
  const url = articleHref(a.slug);
  const title = a.seo?.title || a.title;
  const description = a.seo?.description || a.summary;
  return {
    title,
    description,
    alternates: { canonical: url, types: { "text/markdown": `${url}.md` } },
    authors: [{ name: a.author.name, url: siteUrl(authorHref(a.author.slug)) }],
    openGraph: {
      type: "article",
      url: siteUrl(url),
      title,
      description,
      siteName: site.name,
      publishedTime: a.publishedAt,
      modifiedTime: a.modifiedAt,
      authors: [a.author.name],
      section: a.topic.name,
      tags: [a.topic.subtopic?.name, ...a.tags].filter(Boolean) as string[],
    },
    twitter: { card: "summary_large_image", title, description },
    // Pages whose full text is still being restored are useful to readers but too thin to index.
    robots: indexingAllowed() && a.status === "full" ? { index: true, follow: true } : { index: false, follow: true },
  };
}

function isHeading(b: Block): boolean {
  if (b.type !== "paragraph") return false;
  const html = b.html.trim();
  const text = b.text.trim();
  // Archive posts encode sub-headings as short paragraphs wrapped entirely in bold.
  return text.length > 0 && text.length < 90 && /^<(strong|b)>[\s\S]*<\/(strong|b)>$/i.test(html) && !/[.!?]$/.test(text.replace(/:$/, ""));
}

const slugId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function related(a: ArticleSummary): Promise<ArticleSummary[]> {
  try {
    const { items } = await api.articles({ topic: a.topic.slug, pageSize: 24 });
    const pool = items.filter((x) => x.slug !== a.slug);
    const score = (x: ArticleSummary) => (x.topic.subtopic?.slug === a.topic.subtopic?.slug ? 2 : 0) + (x.image ? 1 : 0) + x.tags.filter((t) => a.tags.includes(t)).length;
    return pool.sort((x, y) => score(y) - score(x)).slice(0, 3);
  } catch {
    return [];
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const a = await load(slug);
  if (!a) notFound();
  const more = await related(a);
  const url = siteUrl(articleHref(a.slug));
  const sub = a.topic.subtopic;
  const crumbs: Crumb[] = [
    { name: "Home", href: "/" },
    { name: a.topic.name, href: topicHref(a.topic.slug) },
    ...(sub ? [{ name: sub.name, href: topicHref(a.topic.slug, sub.slug) }] : []),
    { name: a.title, href: articleHref(a.slug) },
  ];
  const headings = a.blocks
    .filter((b): b is Extract<Block, { type: "paragraph" | "heading" }> => b.type === "heading" ? b.level === 2 : isHeading(b))
    .map((b) => ({ id: slugId(b.text), text: b.text.replace(/:\s*$/, "") }));
  const firstParagraph = a.blocks.findIndex((b) => b.type === "paragraph" && !isHeading(b));

  return (
    <article className="article">
      <header className="article-head container">
        <Breadcrumbs items={crumbs.slice(0, -1)} />
        <p className="kicker intro" style={{ "--d": 0 } as React.CSSProperties}>
          <Link href={topicHref(a.topic.slug, sub?.slug)}>{sub ? `${a.topic.name} · ${sub.name}` : a.topic.name}</Link>
          <span className="format">{a.format}</span>
        </p>
        <h1 className="article-title intro-solid" style={{ "--d": 1 } as React.CSSProperties}>{a.title}</h1>
        <p className="article-dek intro" style={{ "--d": 2 } as React.CSSProperties}>{a.summary}</p>
        <div className="article-meta intro" style={{ "--d": 3 } as React.CSSProperties}>
          <div className="author-chip">
            <span className="author-initials" aria-hidden="true">
              {a.author.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
            </span>
            <span>
              <Link href={authorHref(a.author.slug)} rel="author">{a.author.name}</Link>
              <span className="author-sub">
                <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
                {wasUpdated(a.publishedAt, a.modifiedAt) && (
                  <> · Updated <time dateTime={a.modifiedAt}>{formatDate(a.modifiedAt)}</time></>
                )}
                {" · "}
                {a.readingMinutes} min read
              </span>
            </span>
          </div>
          <CopyLink url={url} />
        </div>
      </header>

      {a.image && (
        <figure className="article-hero container intro" style={{ "--d": 4 } as React.CSSProperties}>
          <div className="article-hero-media">
            <Image src={a.image.url} alt={a.image.alt || ""} width={a.image.width} height={a.image.height} priority sizes="(max-width: 1100px) 100vw, 1100px" />
          </div>
          {(a.image.caption || a.image.credit) && (
            <figcaption>
              {a.image.caption}
              {a.image.caption && a.image.credit ? " · " : ""}
              {a.image.credit && <span className="credit-text">Image: {a.image.credit}</span>}
            </figcaption>
          )}
        </figure>
      )}

      <div className="container article-layout">
        <aside className="article-rail" aria-label="Article details">
          <dl className="rail-facts">
            <div><dt>Section</dt><dd><Link href={topicHref(a.topic.slug, sub?.slug)}>{sub?.name ?? a.topic.name}</Link></dd></div>
            <div><dt>Format</dt><dd>{a.format}</dd></div>
            <div><dt>Published</dt><dd>{formatDate(a.publishedAt)}</dd></div>
            <div><dt>Length</dt><dd>{a.wordCount.toLocaleString("en-GB")} words</dd></div>
          </dl>
          {headings.length > 1 && (
            <nav className="toc" aria-label="In this article">
              <p className="toc-title">In this article</p>
              <ol role="list">
                {headings.map((h) => (
                  <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>
                ))}
              </ol>
            </nav>
          )}
        </aside>

        <div className="article-main">
          {a.status === "full" ? (
            <div className="prose">
              {a.blocks.map((b, i) => {
                switch (b.type) {
                  case "image":
                    return (
                      <figure key={i}>
                        <Image src={b.image.url} alt={b.image.alt || ""} width={b.image.width} height={b.image.height} sizes="(max-width: 760px) 100vw, 720px" />
                        {b.image.caption && <figcaption>{b.image.caption}</figcaption>}
                      </figure>
                    );
                  case "gallery":
                    return (
                      <figure key={i} className={`prose-gallery n${Math.min(b.images.length, 4)}`}>
                        <div>
                          {b.images.map((g, j) => (
                            <Image key={j} src={g.url} alt={g.alt || g.caption || ""} width={g.width} height={g.height} sizes="(max-width: 760px) 50vw, 360px" />
                          ))}
                        </div>
                        {b.caption && <figcaption>{b.caption}</figcaption>}
                      </figure>
                    );
                  case "heading": {
                    const H = `h${b.level}` as "h2" | "h3" | "h4";
                    return <H key={i} id={b.level === 2 ? slugId(b.text) : undefined}>{b.text}</H>;
                  }
                  case "list": {
                    const L = b.ordered ? "ol" : "ul";
                    return <L key={i}>{b.items.map((it, j) => <li key={j} dangerouslySetInnerHTML={{ __html: it.html }} />)}</L>;
                  }
                  case "quote":
                    return <blockquote key={i} dangerouslySetInnerHTML={{ __html: b.html }} />;
                  case "table":
                    return (
                      <div key={i} className="prose-table" role="region" aria-label="Table" tabIndex={0}>
                        <table>
                          <tbody>
                            {b.rows.map((r, j) => (
                              <tr key={j}>{r.map((c, k) => { const C = c.header ? "th" : "td"; return <C key={k} colSpan={c.colspan} rowSpan={c.rowspan}>{c.text}</C>; })}</tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  case "embed":
                    return (
                      <p key={i} className="prose-embed">
                        <a href={`https://web.archive.org/web/2024/${b.url}`} rel="noopener nofollow" target="_blank">
                          {b.kind === "video" ? "▶ Video" : "Linked media"} from the original article{b.title ? `: ${b.title}` : ""} (archived copy)
                        </a>
                      </p>
                    );
                  case "divider":
                    return <hr key={i} />;
                  case "paragraph":
                    if (isHeading(b)) return <h2 key={i} id={slugId(b.text)}>{b.text.replace(/:\s*$/, "")}</h2>;
                    return <p key={i} className={i === firstParagraph ? "lead-para" : undefined} dangerouslySetInnerHTML={{ __html: b.html }} />;
                  default:
                    return null;
                }
              })}
            </div>
          ) : (
            <div className="restoring">
              <InfoIcon size={22} />
              <div>
                <h2>The full text is being restored</h2>
                <p>
                  This article is part of the PakStrategic archive and its full text is still being migrated. The summary above is from the original
                  publication. Until it is restored here, you can read the archived original.
                </p>
                <a className="btn btn-primary arrow-link" href={a.provenance.archiveUrl} rel="noopener nofollow" target="_blank">
                  Read the archived original <ArrowRight />
                </a>
              </div>
            </div>
          )}

          {!!a.corrections?.length && (
            <section className="corrections" aria-labelledby="corr-h" id="corrections">
              <h2 id="corr-h">Corrections and updates</h2>
              <ol role="list">
                {a.corrections.map((c, i) => (
                  <li key={i}>
                    <span className={`corr-kind k-${c.kind}`}>{c.kind[0].toUpperCase() + c.kind.slice(1)}</span>
                    <time dateTime={c.at}>{formatDate(c.at)}</time>
                    <p>{c.text}</p>
                  </li>
                ))}
              </ol>
              <p className="corr-policy">How we handle errors: <Link href="/corrections">Corrections policy</Link>.</p>
            </section>
          )}

          <section className="provenance" aria-label="About this article">
            <p>
              <strong>From the archive.</strong> Originally published on PakStrategic on {formatDate(a.publishedAt)} by {a.author.name}. Text,
              dates and image captions are reproduced as originally published.{" "}
              <a href={a.provenance.archiveUrl} rel="noopener nofollow" target="_blank">View the archived original</a>
              {a.pdfUrl && <> or <a href={a.pdfUrl} target="_blank" rel="noopener">download the archival PDF</a></>}.
            </p>
            <ReportButton slug={a.slug} />
          </section>

          <section className="author-box" aria-label="About the author">
            <span className="author-initials large" aria-hidden="true">
              {a.author.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
            </span>
            <div>
              <p className="author-box-label">Written by</p>
              <p className="author-box-name"><Link href={authorHref(a.author.slug)}>{a.author.name}</Link></p>
              <Link href={authorHref(a.author.slug)} className="arrow-link author-box-link">More from {a.author.name} <ArrowRight size={14} /></Link>
            </div>
          </section>
        </div>
      </div>

      {more.length > 0 && (
        <section className="related" aria-labelledby="related-h" data-reveal>
          <div className="container">
            <header className="sec-head">
              <span className="sec-num" aria-hidden="true">Next</span>
              <div className="sec-heading">
                <h2 id="related-h" className="sec-title">Keep <em>reading</em></h2>
              </div>
              <Link href={topicHref(a.topic.slug)} className="sec-link arrow-link">More {a.topic.name} <ArrowRight /></Link>
            </header>
            <div className="card-grid">
              {more.map((m) => (
                <div key={m.slug} data-reveal-item>
                  <ArticleCard article={m} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <JsonLd data={graph(articleSchema(a), breadcrumbSchema(crumbs))} />
    </article>
  );
}
