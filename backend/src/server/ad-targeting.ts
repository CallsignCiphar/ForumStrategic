import {sql,type SQL} from 'drizzle-orm';import {z} from 'zod';
import {schema} from '@/db/client';import {bad} from './http';import {adTargetFields,adTargetsOverlap,type AdTargets} from '../../../shared/ad-targeting';
import type {TaxonomySnapshot} from './taxonomy';
const slug=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
export const TargetFields={topicScope:z.enum(['all','selected']).optional(),topicSlugs:z.array(slug).max(100).optional(),subtopicPaths:z.array(z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/).max(161)).max(300).optional()};
type TargetRecord=Omit<AdTargets,'topicScope'>&{topicScope?:string};
export function canonicalAdTargets(t:TaxonomySnapshot,value:TargetRecord,requireActive=false):Required<AdTargets>{
 if(value.topicScope!==undefined&&!['all','selected'].includes(value.topicScope))throw bad('Choose a valid topic targeting mode.','placements');
 const input=adTargetFields({...value,topicScope:value.topicScope as AdTargets['topicScope']});if(input.topicScope==='all'){if(input.topicSlugs.length||input.subtopicPaths.length)throw bad('All topics cannot contain selected targets.','placements');return input;}
 const topics:string[]=[],subs:string[]=[];
 for(const slug of input.topicSlugs){const found=t.resolve('/topics/'+slug);if(!found||found.kind!=='topic'||requireActive&&!t.enabled(found)){if(requireActive)throw bad('Choose current active topics.','placements');topics.push(slug);continue;}topics.push(found.slug);}
 for(const path of input.subtopicPaths){const found=t.resolve('/topics/'+path),parent=found?t.canonical(found.parentId):null;if(!found||found.kind!=='subtopic'||!parent||requireActive&&!t.enabled(found)){if(requireActive)throw bad('Choose current active subtopics.','placements');subs.push(path);continue;}subs.push(parent.slug+'/'+found.slug);}
 const parents=[...new Set(topics)].sort(),children=[...new Set(subs)].filter(p=>!parents.includes(p.split('/')[0])).sort();
 if(requireActive&&!parents.length&&!children.length)throw bad('Choose at least one topic or subtopic.','placements');
 return {topicScope:'selected',topicSlugs:parents,subtopicPaths:children};
}
export function targetSpacesOverlap(t:TaxonomySnapshot,a:TargetRecord,b:TargetRecord){return adTargetsOverlap(canonicalAdTargets(t,a),canonicalAdTargets(t,b));}
/** Match historical aliases too, so a taxonomy rename never loses a booked audience. */
export function publicAdTargetMatch(t:TaxonomySnapshot,topic:string,subtopic=''):SQL<boolean>|null{
 if(!/^[a-z0-9-]{1,80}$/.test(topic)||subtopic&&!/^[a-z0-9-]{1,80}$/.test(subtopic))return null;
 const parent=t.resolve('/topics/'+topic),child=subtopic?t.resolve('/topics/'+topic+'/'+subtopic):null;
 if(!parent||parent.kind!=='topic'||!t.enabled(parent)||subtopic&&(!child||child.kind!=='subtopic'||t.canonical(child.parentId)?.id!==parent.id||!t.enabled(child)))return null;
 const roots=[...new Set([parent.slug,...t.aliases.filter(a=>/^\/topics\/[^/]+$/.test(a.path)&&t.canonical(a.categoryId)?.id===parent.id).map(a=>a.path.slice(8))])];
 const children=child?[...new Set([parent.slug+'/'+child.slug,...t.aliases.filter(a=>/^\/topics\/[^/]+\/[^/]+$/.test(a.path)&&t.canonical(a.categoryId)?.id===child.id).map(a=>a.path.slice(8))])]:[];
 const rootsSql=sql`array[${sql.join(roots.map(v=>sql`${v}`),sql`, `)}]::text[]`,childrenSql=sql`array[${sql.join(children.map(v=>sql`${v}`),sql`, `)}]::text[]`,p=schema.adPlacements;return sql<boolean>`(${p.topicScope}='all' or (${p.topicScope}='selected' and (${p.topicSlugs} && ${rootsSql} or ${p.subtopicPaths} && ${childrenSql})))`;
}
