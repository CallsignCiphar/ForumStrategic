import type { ArticleSummary } from "@psf/contracts";
import Image from "next/image";
import Link from "next/link";
import { formatDate, formatShortDate } from "@/lib/format";
import { articleHref, authorHref, topicHref } from "@/lib/site";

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
      <Link href={topicHref(topic.slug, sub?.slug)} title={sub ? `${topic.name} · ${sub.name}` : undefined}>{label}</Link>
      {showFormat && <span className="format">{article.format}</span>}
    </p>
  );
}

export function Byline({ article, short = false, readTime = true, author = true }: { article: ArticleSummary; short?: boolean; readTime?: boolean; author?: boolean }) {
  return (
    <p className="byline">
      {author && (
        <span>
          By <Link href={authorHref(article.author.slug)}>{article.author.name}</Link>
        </span>
      )}
      <time dateTime={article.publishedAt}>{short ? formatShortDate(article.publishedAt) : formatDate(article.publishedAt)}</time>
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
  tone = "duo",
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
      href={articleHref(article.slug)}
      className={`media ratio-${ratio} ${tone === "none" || !article.image ? "" : tone} ${className}`}
      tabIndex={-1}
      aria-hidden="true"
      data-cursor="Read"
    >
      {article.image ? (
        <Image
          src={article.image.url}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          quality={priority ? 80 : 72}
        />
      ) : (
        <span className="media-fallback">
          <Image src="/brand/psf-emblem-300.png" alt="" width={120} height={120} />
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
      <Link href={articleHref(article.slug)}>
        <span className="headline-text">{article.title}</span>
      </Link>
    </Tag>
  );
}
