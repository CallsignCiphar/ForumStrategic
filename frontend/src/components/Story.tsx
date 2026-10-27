import {PublicationDate} from '@/components/PublicationSettings';
import { Fragment } from "react";
import type { ArticleSummary } from "@psf/contracts";
import {StaticImage as Image} from "./StaticImage";
import Link from "next/link";
import { formatDate, formatShortDate } from "@/lib/format";
import { contentHref, authorHref, topicHref } from "@/lib/site";

export function Kicker({
  article,
  showSub = true,
  showFormat = true,
  compact = false,
}: {
  article: ArticleSummary;
  showSub?: boolean;
  showFormat?: boolean;
  /** Compact kickers name only the most specific section, e.g. "Sea" rather than "Defence · Sea". */
  compact?: boolean;
}) {
  const { topic } = article;
  const sub = showSub ? topic.subtopic : undefined;
  const label = sub ? (compact ? sub.name : `${topic.name} · ${sub.name}`) : topic.name;
  return (
    <p className="kicker">
      {article.retraction&&<span className="retracted-label">Retracted</span>}
      {showFormat && <span className="format">{article.publicationLabel || (article.publicationKind === "research" ? "Research" : article.format)}</span>}
      <Link href={topicHref(topic.slug, sub?.slug)} title={sub ? `${topic.name} · ${sub.name}` : undefined}>{label}</Link>
    </p>
  );
}

export function Byline({ article, short = false, readTime = true, author = true }: { article: ArticleSummary; short?: boolean; readTime?: boolean; author?: boolean }) {
  return (
    <p className="byline">
      {author && (
        <span>
          By {article.publicationAuthors?.length ? article.publicationAuthors.map((a,i)=><Fragment key={i}>{i>0&&", "}{a.profileSlug?<Link href={authorHref(a.profileSlug)}>{a.name}</Link>:a.name}</Fragment>) : <Link href={authorHref(article.author.slug)}>{article.author.name}</Link>}
        </span>
      )}
      <time dateTime={article.publishedAt}><PublicationDate value={article.publishedAt} compact={short}/></time>
      {readTime && <span>{article.readingMinutes} min read</span>}
    </p>
  );
}

type Ratio = "16x9" | "3x2" | "4x3" | "4x5" | "1x1" | "21x9";

export function StoryImage({
  article,
  ratio = "3x2",
  sizes,
  priority = false,
  className = "",
  tone = "none",
}: {
  article: ArticleSummary;
  ratio?: Ratio;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** "duo" = navy duotone that blooms to colour on hover; "mono" = black and white; "none" = original colour. */
  tone?: "duo" | "mono" | "none";
}) {
  return (
    <Link
      href={contentHref(article)}
      className={`media ratio-${ratio} ${tone === "none" || !article.image ? "" : tone} ${className}`}
      tabIndex={-1}
      aria-hidden="true"
      data-cursor="Read"
    >
      {article.image ? (
        <Image
          src={article.image.url}
          style={article.image.focalPoint?{objectPosition:`${article.image.focalPoint.x*100}% ${article.image.focalPoint.y*100}%`}:undefined}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          quality={priority ? 80 : 72}
        />
      ) : (
        <span className="media-fallback">
          <strong>{article.topic.name.slice(0, 1)}</strong><small>{article.topic.name}</small>
        </span>
      )}
    </Link>
  );
}

export function Headline({
  article,
  as: Tag = "h3",
  size = "md",
}: {
  article: ArticleSummary;
  as?: "h2" | "h3" | "h4";
  size?: "xl" | "lg" | "md" | "sm";
}) {
  return (
    <Tag className={`headline headline-${size}`}>
      <Link href={contentHref(article)}>
        <span className="headline-text">{article.title}</span>
      </Link>
    </Tag>
  );
}
