import {isSuperAdmin,isDeskOwner} from './publication-authors';
import {postFamily} from './publication-family';
import {eq,sql} from 'drizzle-orm';
import {db,schema} from '@/db/client';
import {requireContentAccess,type ContentFamily} from './content-management';
import {contentFamily,isCoauthor} from './submission-access';
import {conflict,forbidden,notFound} from './http';
import type {AuthUser} from './session';
import type {Post} from './publication-snapshots';
type Reader=Pick<typeof db,'select'>;
export async function publicationContext(reader:Reader,p:Post){
 const [submission]=await reader.select().from(schema.submissions).where(eq(schema.submissions.publishedPostId,p.id)).limit(1);
 const authors=await reader.select().from(schema.postAuthors).where(eq(schema.postAuthors.postId,p.id));
 const family:ContentFamily=postFamily(p,submission?.type);
 return {submission,authors,family};
}
/** The legacy CMS and replacement Admin use the same current, per-family access boundaries. */
export async function assertPublicationAccess(reader:Reader,u:AuthUser,p:Post,action:'read'|'edit'|'publish'|'correct'='read'){
 if(p.purgedAt||p.status==='removed_ban'&&!isSuperAdmin(u))throw notFound('Publication not found.');
 const context=await publicationContext(reader,p),{submission,authors,family}=context;
 requireContentAccess(u,family);
 if(family==='research'&&!u.permissions.has('research.see_identities'))throw forbidden('Research identity access is required to open the full publication record.');
 if(action==='read')return context;
 if(action==='publish'&&!p.active)throw conflict('Use the availability controls to review reactivation of this inactive edition.');
 if(p.reactivationRequestedAt||['deleted','removed_ban','under_review'].includes(p.status)||p.retraction&&action!=='correct')throw conflict('This publication is read-only in its current state.');
 const permission=action==='publish'?`${family}.publish` as const:family==='research'?'research.final_decide':`${family}.edit_any` as const;
 if(!u.permissions.has(permission))throw forbidden();
 const own=p.authorId===u.id||p.createdBy===u.id||submission?.authorId===u.id,keepsAuthority=own&&family!=='research'&&u.permissions.has(`${family}.view_all` as never);
 const author=!isDeskOwner(u,p,submission,family)&&(own&&!keepsAuthority||!own&&(isCoauthor(submission?.details,u.email,u.id)||authors.some(a=>a.userId===u.id)));
 if((action!=='edit'||p.publishedAt||submission)&&author||family==='research'&&submission?.editorId===u.id)throw forbidden('A separate editor must manage this publication.');
 if(family==='research'&&action==='edit')throw conflict('Research text is preserved with its reviewed manuscript. Use the research workflow for revisions and publication details for identifiers.');
 return context;
}
/** Apply family scope before counts, paging and presence lookup; a guessed legacy URL grants no extra access. */
export function cmsVisiblePosts(u:AuthUser){
 const p=sql`posts`,explicit=sql`coalesce(${p}.publication->>'kind',${p}.live->'publication'->>'kind')`,label=sql`coalesce((select s.type from submissions s where s.published_post_id=${p}.id limit 1),${p}.format)`;
 const kind=sql`case when ${p}.source='archive' then 'articles' when ${explicit}='article' then 'articles' when ${explicit}='research' then 'research' when ${explicit}='report' then 'reports' when ${label} in('Research paper','Policy brief','Emerging Scholars') then 'research' when ${label} in('Report','OSINT report') then 'reports' else 'articles' end`;
 return sql`${!u.permissions.has('research.review')}::boolean and (case ${kind} when 'research' then ${u.permissions.has('research.view_all')&&u.permissions.has('research.see_identities')}::boolean when 'reports' then ${u.permissions.has('reports.view_all')}::boolean else ${u.permissions.has('articles.view_all')}::boolean end)`;
}
