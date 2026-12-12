/** PSF Fact Check: shared constants, helpers and types used by the API and both web apps. */
export const FACT_VERDICTS = ['False', 'Misleading', 'Partly true', 'Missing context'] as const;
export type FactVerdict = (typeof FACT_VERDICTS)[number];
export const FACT_MIN_WORDS = 50;
export const FACT_TITLE_MIN = 15;
export const FACT_SUMMARY_MIN = 40;
export const FACT_STATUSES = ['draft', 'scheduled', 'published', 'unpublished', 'deleted'] as const;
export type FactStatus = (typeof FACT_STATUSES)[number];
export type FactStamp = { x: number; y: number; scale: number };
/** Default stamp: top left of the image, about a third of its width. */
export const DEFAULT_STAMP: FactStamp = { x: 4, y: 5, scale: 34 };
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
export const factCheckSlug = (title: string) => title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/g, '');
/** Verdict colours, shared so cards, pages and the share image agree. */
export const VERDICT_TONE: Record<FactVerdict, { bg: string; fg: string }> = {
  'False': { bg: '#fdecea', fg: '#b42318' },
  'Misleading': { bg: '#FBF1E6', fg: '#9A4A0B' },
  'Partly true': { bg: '#f1edfc', fg: '#5b3fc4' },
  'Missing context': { bg: '#e9f1fc', fg: '#1d5fb8' },
};
export type FactImage = { url: string; width: number; height: number; alt: string; id?: string };
export type FactSource = { label: string | null; url: string | null };
export type FactCheckCard = {
  slug: string; title: string; summary: string; verdict: FactVerdict; topic: { slug: string; name: string } | null;
  byline: string; publishedAt: string; mythImage: FactImage | null; truthImage: FactImage | null;
};
export type FactCheckDetail = FactCheckCard & {
  mythText: string; truthText: string; mythStamp: FactStamp; truthStamp: FactStamp;
  mythSource: FactSource; truthSource: FactSource; spreadOn: string | null; firstSeen: string | null;
  relatedPath: string | null; seoTitle: string | null; seoDescription: string | null; updatedAt: string;
  more: FactCheckCard[];
};
export type FactCheckFeed = { items: FactCheckCard[]; total: number; page: number; pageSize: number; verdicts: Record<string, number> };
export type FactCheckAdminItem = {
  id: string; slug: string; title: string; summary: string; verdict: FactVerdict; topicSlug: string | null;
  mythText: string; truthText: string; mythImage: (FactImage & { id: string }) | null; truthImage: (FactImage & { id: string }) | null;
  mythStamp: FactStamp; truthStamp: FactStamp; mythSource: FactSource; truthSource: FactSource;
  spreadOn: string | null; firstSeen: string | null; relatedPath: string | null; byline: string;
  seoTitle: string | null; seoDescription: string | null; status: FactStatus; publishedAt: string | null;
  version: number; updatedAt: string; publicPath: string | null; ready: string[];
};
export type FactCheckAdminList = {
  items: FactCheckAdminItem[]; total: number; page: number; pageSize: number;
  counts: Record<FactStatus, number>; canDelete: boolean;
};
