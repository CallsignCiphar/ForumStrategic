import {sitemapPart} from '@/lib/discovery';
export const dynamic='force-dynamic';
/** Retain the old research sitemap URL for existing subscribers/crawlers. */
export const GET=()=>sitemapPart('research.xml');
