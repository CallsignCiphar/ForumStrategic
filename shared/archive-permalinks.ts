/** The 571 capture exists under its numeric key in older archive imports. */
const missileArsenalSlug = 'exclusive-report-on-pakistans-missile-arsenal-land-air-sea-both-conventional-nuclear';
export const publicArchiveSlug = (slug: string) => slug === '571' ? missileArsenalSlug : slug;
export const archiveLookupSlugs = (slug: string) =>
  publicArchiveSlug(slug) === missileArsenalSlug ? [missileArsenalSlug, '571'] : [slug];
