export const CONTRIBUTOR_TRACKS = ['article', 'research', 'photographer'] as const;
export type ContributorTrack = typeof CONTRIBUTOR_TRACKS[number];
export const CONTRIBUTOR_NAMES: Record<ContributorTrack, string> = {article:'Article Writer',research:'Research Writer',photographer:'Photographer'};
export const CONTRIBUTOR_PERMISSIONS = {article:'articles.submit',research:'research.submit',photographer:'gallery.submit'} as const;
export const NOVEMBER_APPLICATION = 'november_2026' as const;
export function contributorTracks(permissions: Iterable<string>): ContributorTrack[] {
 const set = new Set(permissions);
 return CONTRIBUTOR_TRACKS.filter(track => set.has(CONTRIBUTOR_PERMISSIONS[track]));
}
export const PHOTO_PLATFORMS = ['instagram','facebook','x','other'] as const;
export const PHOTO_DECLARATIONS = {
 ownWork:'I will only upload photographs I took myself and hold the rights to.',
 noSensitiveContent:'My photographs will show no operational details, restricted sites or personnel in sensitive roles.',
 licenceToPublish:'I license Pakistan Strategic Forum to publish my photographs with the site frame and my name, and to let readers download them for personal use.',
 contributorAgreement:'I agree to the Contributor Agreement.',
} as const;
