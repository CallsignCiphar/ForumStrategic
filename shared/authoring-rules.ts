/** New drafts use this contract; unmarked historical editions retain their report requirements. */
export const AUTHORING_MODEL='november_2026' as const;
export const isCurrentAuthoring=(details:{authoringModel?:unknown}|null|undefined)=>details?.authoringModel===AUTHORING_MODEL;
export const isEventReportCategory=(slug:string|undefined)=>['conference','roundtable','seminar'].includes((slug||'').split('/').at(-1)||'');
export const REPORT_SUMMARY_MIN=40,REPORT_SUMMARY_MAX=300,REPORT_FILE_MAX_MB=20;

export const ARTICLE_REPORT_REFERENCE_MAX=40;
