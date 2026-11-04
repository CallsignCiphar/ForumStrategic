/** Initial managed labels. Historical editions retain their original stored label. */
export const DEFAULT_ARTICLE_LABELS=['Analysis','Explainer','Opinion','Commentary','Interview','Investigation','Profile','Book review','News analysis','Case study','Event report','OSINT brief','Fact check','Q&A'] as const;
export const LEGACY_ARTICLE_LABELS=['News','Book Review','News Analysis'] as const;
export const RESERVED_PUBLICATION_TYPES=['Research paper','Policy brief','Emerging Scholars','Report','OSINT report'] as const;
export const labelKey=(value:string)=>value.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const reservedLabel=(name:string)=>RESERVED_PUBLICATION_TYPES.some(type=>labelKey(type)===labelKey(name));
