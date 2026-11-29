/** Normalize escaped apostrophes in display text recovered from the old CMS. */
export const archivePlainText = (text: string) => text.replace(/&(?:amp;)*(?:#0*39|#x0*27|apos);/gi, "'");
