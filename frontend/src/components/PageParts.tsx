import {preload} from "react-dom";
import {House} from "lucide-react";
import { ReportCard } from "./ReportCard";
import type { ArticleSummary } from "@psf/contracts";
import {StaticImage as Image} from "./StaticImage";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { contentHref } from "@/lib/site";
import { ArrowRight } from "./Icons";
import { Byline, Headline, Kicker, StoryImage } from "./Story";

export type Crumb = { name: string; href: string };

export function Breadcrumbs({ items, dark = false, ancestors = false }: { items: Crumb[]; dark?: boolean; ancestors?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={`breadcrumbs${dark ? " on-dark" : ""}`}>
      <ol role="list">
        {items.map((c, i) => (
          <li key={c.href}>
            {ancestors || i < items.length - 1 ? <Link href={c.href} aria-label={c.name==='Home'?'Home':undefined}>{c.name==='Home'?<House size={14} aria-hidden/>:c.name}</Link> : <span aria-current="page">{c.name}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Shared editorial header for section, author and utility pages. */
export function PageHero({
  crumbs,
  collection = false,
  narrow = false,
  plain = false,
  tone = "dark",
  illustration,
  eyebrow,
  title,
  accent,
  lede,
  metadata,
  actions,
  children,
}: {
  crumbs: Crumb[];
  collection?: boolean;
  narrow?: boolean;
  plain?: boolean;
  tone?: "dark" | "mint" | "paper";
  illustration?: React.ReactNode;
  eyebrow?: string;
  title: string;
  accent?: string;
  lede?: string;
  metadata?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  preload("/brand/v2-contours.svg", {as:"image",fetchPriority:"high"});
  if (collection) return <section className="container collection-hero">
    <div className={"collection-hero-panel hero-tone-"+tone}>
    <Breadcrumbs items={crumbs} dark={tone==="dark"}/>
    <div className="collection-hero-layout"><div className="collection-hero-copy">
      {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
      <h1 className="page-title">{title}{accent && <> <em>{accent}</em></>}</h1>
      {lede && <p className="page-lede">{lede}</p>}
      {metadata && <p className="collection-hero-meta">{metadata}</p>}
      {actions&&<div className="collection-hero-actions btn-row">{actions}</div>}
    </div>{illustration&&<div className="collection-hero-illustration">{illustration}</div>}</div></div>
    {children && <div className="collection-hero-access">{children}</div>}
  </section>;
  return (
    <section className={"page-hero hero-tone-"+tone+(plain?" page-hero-plain":"")}>
      <div className="container page-hero-inner" data-narrow={narrow||undefined}>
        {crumbs.length>0&&<Breadcrumbs items={crumbs} dark={tone==="dark"} />}
        {eyebrow && <p className="page-eyebrow intro" style={{ "--d": 0 } as React.CSSProperties}>{eyebrow}</p>}
        <h1 className="page-title intro-solid" style={{ "--d": 1 } as React.CSSProperties}>
          {title} {accent && <em>{accent}</em>}
        </h1>
        {lede && <p className="page-lede intro" style={{ "--d": 2 } as React.CSSProperties}>{lede}</p>}
        {children && <div className="page-hero-extra intro" style={{ "--d": 3 } as React.CSSProperties}>{children}</div>}
      </div>
    </section>
  );
}

/** Vertical card: image, kicker, headline, summary, byline. */
export function ArticleCard({ article, as = "h3", sizes = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px" }: { article: ArticleSummary; as?: "h2" | "h3"; sizes?: string }) {
  return (
    <article className="card story">
      <StoryImage article={article} ratio="3x2" sizes={sizes} />
      <div className="card-body">
        <Kicker article={article} compact />
        <Headline article={article} as={as} size="md" />
        <p className="dek clamp-3">{article.summary}</p>
        <Byline article={article} short />
      </div>
    </article>
  );
}

/** Horizontal list row used in archives and search. */
export function RiverItem({ article, highlight, priority = false }: { article: ArticleSummary; highlight?: (s: string) => React.ReactNode; priority?: boolean }) {
  return (
    <li className="river-item story" data-reveal-item>
      <div className="river-date" aria-hidden="true">
        <span>{new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Asia/Karachi" }).format(new Date(article.publishedAt))}</span>
        <span>{new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date(article.publishedAt))}</span>
      </div>
      <div className="river-body">
        <Kicker article={article} compact />
        <h2 className="headline headline-md">
          <Link href={contentHref(article)}>
            <span className="headline-text">{highlight ? highlight(article.title) : article.title}</span>
          </Link>
        </h2>
        <p className="dek clamp-2">{highlight ? highlight(article.summary) : article.summary}</p>
        <Byline article={article} short />
      </div>
      <StoryImage article={article} ratio="3x2" sizes="(max-width: 639px) 100vw, 240px" className="river-media" priority={priority} />
    </li>
  );
}

export function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (p: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from(new Set([1, page - 1, page, page + 1, pageCount])).filter((p) => p > 0 && p <= pageCount).sort((a, b) => a - b);
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 ? (
        <Link className="btn btn-outline" href={hrefFor(page - 1)} rel="prev">← Previous</Link>
      ) : (
        <span />
      )}
      <div className="pagination-pages">{pages.map((p, i) => <span key={p}>{i > 0 && p - pages[i - 1] > 1 && <span className="pagination-gap">…</span>}<Link href={hrefFor(p)} aria-label={`Page ${p}`} aria-current={p === page ? "page" : undefined}>{p}</Link></span>)}</div>
      {page < pageCount ? (
        <Link className="btn btn-outline" href={hrefFor(page + 1)} rel="next">Next →</Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function FeaturedBand({ article,headingLevel="h2" }: { article: ArticleSummary;headingLevel?:"h2"|"h3" }) {
  if(article.publicationKind==="report"||!article.publicationKind&&article.format==="Report") return <ReportCard article={article} featured headingLevel={headingLevel}/>;
  const readLabel=article.publicationKind==="research"?"the paper":article.format==="News"?"the story":`the ${article.format.toLowerCase()}`;
  return (
    <article className="featured-band story" data-reveal-item>
      <StoryImage article={article} ratio="16x9" sizes="(max-width: 1023px) 100vw, 760px" priority />
      <div className="featured-band-body">
        <p className="featured-label">Featured</p>
        <Kicker article={article} compact />
        <Headline article={article} as={headingLevel} size="lg" />
        <p className="dek">{article.summary}</p>
        <Byline article={article} />
        <Link href={contentHref(article)} className="btn btn-primary arrow-link featured-cta">
          Read {readLabel} <ArrowRight />
        </Link>
      </div>
    </article>
  );
}

export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="empty-state">
      <Image src="/brand/psf-emblem-300.png" alt="" width={72} height={72} className="empty-emblem" />
      <h2>{title}</h2>
      <div className="empty-copy">{children}</div>
    </div>
  );
}

export function dateLabel(iso: string) {
  return formatDate(iso);
}
