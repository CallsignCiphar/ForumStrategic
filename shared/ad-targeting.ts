export const CONTEXTUAL_AD_SLOTS=['topic_banner','article_inline','article_sidebar'] as const;
export const isContextualAdSlot=(key:string)=>CONTEXTUAL_AD_SLOTS.some(value=>value===key);
export type AdTargets={topicScope?:'all'|'selected';topicSlugs?:string[];subtopicPaths?:string[]};
export function adTargetFields(v:AdTargets):Required<AdTargets>{return{topicScope:v.topicScope||'all',topicSlugs:[...(v.topicSlugs||[])],subtopicPaths:[...(v.subtopicPaths||[])]};}
/** Values are current canonical paths when used by clients; the server resolves aliases first. */
export function adTargetsOverlap(a:AdTargets,b:AdTargets){
 if(a.topicScope!=='selected'||b.topicScope!=='selected')return true;
 const at=new Set(a.topicSlugs||[]),bt=new Set(b.topicSlugs||[]),as=new Set(a.subtopicPaths||[]),bs=new Set(b.subtopicPaths||[]);
 return [...at].some(t=>bt.has(t))||[...as].some(p=>bt.has(p.split('/')[0])||bs.has(p))||[...bs].some(p=>at.has(p.split('/')[0]));
}
