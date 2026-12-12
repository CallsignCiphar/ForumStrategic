import {and,eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {lockRoleManagement} from './role-management';
import {contentFamily,PEER_REVIEWED,isCoauthor,mayDecideOwn} from './submission-access';
import {requireContentAccess} from './content-management';
import {bad,conflict,forbidden,notFound} from './http';
import {checkEditorialLink,reviewLinkURL} from './editorial-links';
import type {AuthUser} from './session';
import type {RichNode} from '@/lib/richtext';
export function manuscriptChecks(doc:RichNode|null,body:string,details:Record<string,unknown>){
 const urls=new Set<string>();let images=0,missingAlt=0;
 const add=(value:unknown)=>{if(typeof value==='string'&&/^https?:\/\//i.test(value)&&value.length<=2000)urls.add(value);};
 const walk=(n:RichNode)=>{if(n.type==='image'){images++;if(!String(n.attrs?.alt||'').trim())missingAlt++;}for(const mark of n.marks||[])if(mark.type==='link')add(mark.attrs?.href);if(n.type==='embed')add(n.attrs?.url);n.content?.forEach(walk);};if(doc)walk(doc);
 for(const field of ['card','cover'])if(details[field+'ImageId']){images++;if(!String(details[field+'Alt']||'').trim())missingAlt++;}
 for(const references of [details.references,doc?.attrs?.references])if(Array.isArray(references))for(const ref of references)if(ref&&typeof ref==='object')add(ref.url);
 return {wordCount:body.trim().split(/\s+/).filter(Boolean).length,images,missingAlt,links:[...urls].map(url=>({url,checkable:!!reviewLinkURL(url)}))};
}
export async function editorialInspection(initial:AuthUser,id:string){return db.transaction(async tx=>{
 const actor=await lockRoleManagement(tx,initial,'account.self'),[s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for('share');if(!s)throw notFound();
 const family=contentFamily(s.type);requireContentAccess(actor,family);if((s.authorId===actor.id&&!mayDecideOwn(actor,s.type))||(s.authorId!==actor.id&&isCoauthor(s.details,actor.email,actor.id)))throw forbidden('Use the contributor view for your own manuscript.');
 const identities=!PEER_REVIEWED.has(s.type)||actor.permissions.has('research.see_identities'),[v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,id),eq(schema.submissionVersions.version,s.currentVersion)));if(!v)throw notFound('The saved manuscript is unavailable.');
 const duplicates=(await tx.execute<{id:string;code:string;title:string;status:string;kind:'submission'|'publication'}>(sql`select id,code,title,status,kind from (
  select id,code,title,status::text status,'submission' kind,created_at from submissions where id<>${id} and status not in('deleted','removed_ban') and lower(regexp_replace(trim(title),'\\s+',' ','g'))=lower(regexp_replace(trim(${s.title}),'\\s+',' ','g')) and (case when type in('Research paper','Policy brief','Emerging Scholars') then 'research' when type in('Report','OSINT report') then 'reports' else 'articles' end)=${family}
  union all select p.id,p.slug code,p.title,p.status::text status,'publication' kind,p.created_at from posts p where p.purged_at is null and p.status not in('deleted','removed_ban') and not exists(select 1 from submissions linked where linked.published_post_id=p.id) and lower(regexp_replace(trim(p.title),'\\s+',' ','g'))=lower(regexp_replace(trim(${s.title}),'\\s+',' ','g')) and (case when p.source='archive' then 'articles' when coalesce(p.publication->>'kind',p.live->'publication'->>'kind')='research' then 'research' when coalesce(p.publication->>'kind',p.live->'publication'->>'kind')='report' or p.format in('Report','OSINT report') then 'reports' else 'articles' end)=${family}
 ) matches order by created_at desc,id limit 10`)).rows;
 const stats=identities?(await tx.execute<{published:number;pending:number;rejected:number}>(sql`select count(*) filter(where status='published')::int published,count(*) filter(where status in('submitted','desk_review','in_review','awaiting_approval','approved','editor_decision','revisions_requested','returned_formatting','minor_edits'))::int pending,count(*) filter(where status='rejected')::int rejected from submissions where author_id=${s.authorId} and (case when type in('Research paper','Policy brief','Emerging Scholars') then 'research' when type in('Report','OSINT report') then 'reports' else 'articles' end)=${family}`)).rows[0]:null;
 return {revision:s.editRevision,version:s.currentVersion,checks:manuscriptChecks(v.doc as RichNode|null,v.body,s.details),duplicates,authorStats:stats,context:identities&&actor.permissions.has('users.view_ip')?s.submissionContext:null,contextRestricted:!identities||!actor.permissions.has('users.view_ip'),similarity:'Not configured' as const};
});}
export async function inspectEditorialLinks(initial:AuthUser,id:string,revision:number,offset:number){
 const inspected=await editorialInspection(initial,id);if(inspected.revision!==revision)throw conflict('The saved manuscript changed. Reload the checks before continuing.');
 if(offset>inspected.checks.links.length)throw bad('Choose a page of links from this manuscript.');
 const selected=inspected.checks.links.slice(offset,offset+12),results=Array<Awaited<ReturnType<typeof checkEditorialLink>>>(selected.length);let index=0;
 await Promise.all(Array.from({length:Math.min(4,selected.length)},async()=>{while(index<selected.length){const at=index++;results[at]=await checkEditorialLink(selected[at].url);}}));
 const current=await editorialInspection(initial,id);if(current.revision!==revision)throw conflict('The manuscript changed during the checks. Reload the current record.');
 return {revision,results,nextOffset:offset+selected.length<current.checks.links.length?offset+selected.length:null};
}
