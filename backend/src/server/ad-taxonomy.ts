import {CONTEXTUAL_AD_SLOTS} from '../../../shared/ad-targeting';
import {and,eq,inArray,isNull,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import type {TaxonomySnapshot} from './taxonomy';
import {campaignReservesWindows} from './ad-reservations';
import {canonicalAdTargets} from './ad-targeting';
import {conflict} from './http';
/** A rename preserves aliases. Moving or merging a booked audience must be deliberate. */
export async function guardBookedTaxonomyChange(tx:Pick<typeof db,'select'>,t:TaxonomySnapshot,ids:string[],extraParentIds:string[]=[]){
 const roots=new Set(extraParentIds),children=new Set<string>();
 for(const id of ids){const node=t.canonical(id);if(node?.kind==='topic'){roots.add(node.id);for(const c of t.rows)if(t.canonical(c.parentId)?.id===node.id)children.add(t.canonical(c.id)?.id||c.id);}else if(node?.kind==='subtopic'){children.add(node.id);if(node.parentId)roots.add(t.canonical(node.parentId)?.id||node.parentId);}}
 if(!roots.size&&!children.size)return;
 const p=schema.adPlacements,c=schema.adCampaigns,rows=await tx.select({topicScope:p.topicScope,topicSlugs:p.topicSlugs,subtopicPaths:p.subtopicPaths}).from(p).innerJoin(c,eq(c.id,p.campaignId)).where(and(inArray(p.slotKey,[...CONTEXTUAL_AD_SLOTS]),eq(p.topicScope,'selected'),isNull(p.removedAt),campaignReservesWindows(),sql`${p.endsAt}>now()`)).limit(1001);
 if(rows.length>1000)throw conflict('Too many reserved audiences to verify safely. Archive or shorten their booking windows before changing taxonomy.');
 for(const row of rows){const v=canonicalAdTargets(t,row),rootIds=v.topicSlugs.map(s=>t.resolve('/topics/'+s)?.id),childIds=v.subtopicPaths.map(s=>t.resolve('/topics/'+s)?.id);if(rootIds.some(id=>id&&roots.has(id))||childIds.some(id=>id&&children.has(id)))throw conflict('This taxonomy change affects a reserved advertising audience. Archive or retarget the affected campaigns before moving, merging or deleting the category.');}
}
