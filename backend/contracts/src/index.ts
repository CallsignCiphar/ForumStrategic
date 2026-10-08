/**
 * Public API contract for Pakistan Strategic Forum.
 * Shared by the web front end, the API, and any future mobile client.
 * Version: v1
 */

export const API_VERSION = "v1";

export type Format = "News" | "Analysis" | "Explainer" | "Report" | "Opinion" | "Profile";

export type Image = {
  /** Absolute URL served by the API. */
  url: string;
  width: number;
  height: number;
  alt: string;
  credit?: string;
  caption?: string;
};

export type TopicRef = {
  slug: string;
  name: string;
  subtopic?: { slug: string; name: string };
};

export type AuthorRef = {
  slug: string;
  name: string;
  kind: "person" | "desk";
};

export type ArticleSummary = {
  slug: string;
  title: string;
  summary: string;
  format: Format;
  topic: TopicRef;
  tags: string[];
  author: AuthorRef;
  /** ISO 8601, original publication time. Never the migration date. */
  publishedAt: string;
  modifiedAt: string;
  readingMinutes: number;
  wordCount: number;
  image: Image | null;
  /** "full" = migrated body available; "listing" = metadata only, body still being migrated. */
  status: "full" | "listing";
  provenance: {
    legacyUrl: string;
    archiveUrl: string;
    source: "pakstrategic-archive" | "psf";
  };
};

/**
 * Article body. `html` fields contain sanitised inline markup only (links, emphasis); `text` is plain.
 * Clients that don't know a block type should skip it.
 */
export type Block =
  | { type: "paragraph"; html: string; text: string }
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | { type: "list"; ordered: boolean; items: { html: string; text: string }[] }
  | { type: "quote"; html: string; text: string }
  | { type: "image"; image: Image }
  | { type: "gallery"; images: Image[]; caption?: string }
  | { type: "table"; rows: TableCell[][] }
  | { type: "embed"; kind: string; url: string; title: string }
  | { type: "divider" };

export type TableCell = { text: string; header: boolean; colspan?: number; rowspan?: number };



export type ArticleDetail = ArticleSummary & {
  blocks: Block[];
  hashtags: string[];
  /** Archival PDF of the original publication, when one was recovered. */
  pdfUrl?: string | null;
  /** Public correction notes, oldest first (Corrections policy). */
  corrections?: CorrectionNote[];
  /** Search/social overrides set in the CMS. */
  seo?: { title?: string | null; description?: string | null };
};

export type CorrectionNote = { at: string; kind: "correction" | "clarification" | "update"; text: string };

export type Subtopic = { slug: string; name: string; description: string };
export type Topic = { slug: string; name: string; description: string; subtopics: Subtopic[] };

export type DefenceDomain = {
  subtopic: Subtopic;
  articleCount: number;
  start: ArticleSummary | null;
  more: ArticleSummary[];
};

export type HomeFeed = {
  generatedAt: string;
  edition: {
    kind: "archive-preview" | "live";
    note: string;
    dateRange?: { from: string; to: string };
  };
  lead: ArticleSummary;
  secondary: ArticleSummary[];
  latest: ArticleSummary[];
  defence: { topic: Topic; domains: DefenceDomain[] };
  geopolitics: { topic: Topic; feature: ArticleSummary; stories: ArticleSummary[] };
  nationalAffairs: { topic: Topic; stories: ArticleSummary[] };
  inDepth: ArticleSummary;
  history: { topic: Topic; stories: ArticleSummary[] };
  stats: { articles: number; topics: number; earliest: string; latest: string };
};

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

export type SearchResponse = Paginated<ArticleSummary> & {
  query: string;
  terms: string[];
  sort: "relevance" | "newest";
};

export type NewsletterRequest = { email: string; consent: boolean; source?: string };
export type NewsletterResponse =
  | { status: "pending_confirmation"; message: string }
  | { status: "unavailable"; message: string };

export type ApiError = { error: { code: string; message: string; field?: string } };
