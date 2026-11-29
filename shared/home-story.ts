import type { ArticleSummary } from '../backend/contracts/src/index';

/** Archive editions with the same headline occupy one place on Home. Each source URL stays available. */
export function homeStoryKey(article: Pick<ArticleSummary, 'slug' | 'title' | 'provenance'>) {
  return article.provenance?.source === 'pakstrategic-archive'
    ? 'archive:' + article.title.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
    : 'slug:' + article.slug;
}
