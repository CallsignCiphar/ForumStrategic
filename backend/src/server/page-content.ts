import {pageStatistics} from './public-page-statistics';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {and,desc,eq,inArray,lt,sql} from 'drizzle-orm';
import {z} from 'zod';
import {PAGE_TEMPLATES,completePageDocument,pageImageKey,pageMediaRefs,pageEditPermission,pageTemplate,copyDocument,pageMediaIds,changedPageFields,type ContentField,type PageDocument,type PageSnapshot} from '@psf/site-content';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {requireUser,type AuthUser} from './session';
import {lockRoleManagement} from './role-management';
import {signValue,safeEqual} from './crypto';
import {mediaUrl,mediaVersion,versionsAt} from './media';
import {IMAGE_RULES,imageMatchesRule,pageImageKind} from '../../../shared/image-rules';
import {readConfig,CONFIG_DEFAULTS} from './platform-config';
import {revalidateSite} from './revalidate';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const reason=z.string().trim().min(20).max(1000);
export const PageChange=z.object({version:z.number().int().positive(),content:z.unknown(),reason}).strict();
export const PageAction=z.object({version:z.number().int().positive(),reason,policyReviewed:z.boolean().optional(),revisionId:z.uuid().optional()}).strict();
export const PagePreview=z.object({version:z.number().int().positive()}).strict();
const plain=(min=0,max=300)=>z.string().trim().min(min).max(max).refine(s=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s),'Unsupported control character.');
/** Links are rendered by React, never interpolated into HTML or fetched by the API. */
export function safePageLink(value:string){
 if(!value||/[\s\\<>\x00-\x1f\x7f]/.test(value)||/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value))return false;
 if(value.startsWith('/')&&!value.startsWith('//'))return !new URL(value,'https://psf.invalid').searchParams.has('cmsPreview');
 if(/^#[a-z][a-z0-9-]{0,100}$/i.test(value))return true;
 if(/^mailto:[^?@\s]+@[^?@\s]+\.[^?@\s]+$/.test(value))return true;
 try{const u=new URL(value);return !u.searchParams.has('cmsPreview')&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!/^(?:localhost|127\.|0\.|\[)/.test(u.hostname)&&!u.hostname.endsWith('.local');}catch{return false;}
}
const image=z.object({mediaId:z.uuid(),alt:plain(3,300),mediaVersion:z.number().int().positive().optional()}).strict().nullable();
function richTextSafe(value:string){if(/<\/?[a-z][^>]*>|<!--|!\[[^\]]*\]\(/i.test(value.replace(/<(?:id|account|draft)>/g,'')))return false;for(const match of value.matchAll(/\[[^\]\n]*\]\(([^)\n]*)\)/g))if(!safePageLink(match[1]))return false;return true;}
function fieldSchema(f:ContentField):z.ZodType{switch(f.kind){
 case 'toggle':return z.boolean();
 case 'number':return z.number().int().min(f.min??0).max(f.max??1000000);
 case 'image':return image;
 case 'link':return z.object({label:plain(1,100),href:plain(1,500).refine(safePageLink,'Use a local path or a valid HTTPS link.')}).strict();
 case 'list':return z.array(z.object(Object.fromEntries((f.fields||[]).map(v=>[v.key,fieldSchema(v)]))).strict()).min(f.min??0).max(f.max??30);
 case 'richtext':return plain(f.min??0,f.max??30000).refine(richTextSafe,'Use supported text formatting and safe links. HTML, scripts and embedded images are not allowed.');
 default:return plain(f.min??0,f.max??300).refine(v=>!/[\r\n]/.test(v),'Use a single line of text.').refine(v=>f.key!=='href'||safePageLink(v),'Use a local path or a valid HTTPS link.');
}}
export function validatePage(key:string,value:unknown):PageDocument{
 const t=pageTemplate(key);if(!t)throw notFound('Unknown page template.');
 const parsed=z.object({seo:z.object({title:plain(1,160),description:plain(10,500),shareImage:image}).strict(),fields:z.object(Object.fromEntries(t.sections.flatMap(s=>s.fields).map(f=>[f.key,fieldSchema(f)]))).strict()}).strict().parse(value) as PageDocument;
 if(t.policy){const sections=parsed.fields.sections as {id:string}[],ids=sections.map(v=>v.id);if(ids.some(id=>!/^[a-z][a-z0-9-]{0,79}$/.test(id))||new Set(ids).size!==ids.length)throw bad('Policy section anchors must be unique lowercase words separated by hyphens.','content.fields.sections');}
 for(const section of t.sections.filter(s=>s.optional)){const enabled=section.fields.find(f=>f.kind==='toggle');if(enabled&&parsed.fields[enabled.key])for(const f of section.fields.filter(f=>f.kind==='list'))if(!(parsed.fields[f.key] as unknown[]).length)throw bad('Add content before showing this section.','content.fields.'+f.key);}
 if(key==='about'&&parsed.fields.showTimeline&&!(parsed.fields.timeline as unknown[]).length)throw bad('Add verified milestones before showing the timeline.','content.fields.timeline');
 if(key==='about'&&parsed.fields.showFunding&&!String(parsed.fields.fundingBody).trim())throw bad('Add the approved funding statement before showing it.','content.fields.fundingBody');
 if(key==='advertise'&&parsed.fields.showStatistics&&!parsed.fields.liveStatistics){for(const field of ['statisticsPeriod','statisticsSource'])if(!String(parsed.fields[field]).trim())throw bad('Provide the reporting period and source before publishing manual figures.','content.fields.'+field);if(!(parsed.fields.statistics as unknown[]).length)throw bad('Add verified figures before showing this section.','content.fields.statistics');}
 return parsed;
}
async function pageRow(reader:Pick<typeof db,'select'>,key:string){const [row]=await reader.select().from(schema.sitePages).where(eq(schema.sitePages.key,key));return row;}
async function lockedPage(tx:Tx,key:string,version:number){if(!pageTemplate(key))throw notFound();await tx.insert(schema.sitePages).values({key}).onConflictDoNothing();const [row]=await tx.select().from(schema.sitePages).where(eq(schema.sitePages.key,key)).for('update');if(row.version!==version)throw conflict('This page changed. Reload the latest version before continuing.');return row;}
async function pinPageImages(value:PageDocument,at:Date,reader:Tx){const content=structuredClone(value),versions=await versionsAt(pageMediaIds(content),at,reader);const walk=(v:unknown)=>{if(!v||typeof v!=='object')return;if('mediaId'in v&&typeof v.mediaId==='string'&&!('mediaVersion'in v)&&versions.has(v.mediaId))Object.assign(v,{mediaVersion:versions.get(v.mediaId)});Object.values(v).forEach(walk);};walk(content);return content;}
async function mediaProjection(content:PageDocument,reader:Pick<typeof db,'select'>=db):Promise<PageSnapshot['media']>{
 const entries=await Promise.all(pageMediaRefs(content).map(async ref=>{const m=await mediaVersion(ref.mediaId,ref.mediaVersion,reader);if(!m?.isPublic)throw conflict('A page image is no longer available.');return [pageImageKey(ref),{url:mediaUrl(m),width:m.width,height:m.height,focalPoint:m.processing.edits?.focalPoint}] as const;}));return Object.fromEntries(entries);
}
async function references(tx:Tx,key:string,stage:string,content:PageDocument|null,prior?:PageDocument|null){
 const ids=content?pageMediaIds(content):[];
 if(ids.length){const assets=await tx.select().from(schema.media).where(inArray(schema.media.id,ids)).orderBy(schema.media.id).for('update');if(assets.length!==ids.length||assets.some(m=>!m.isPublic))throw bad('Choose existing public images from the media library.');
 const check=async(f:ContentField,v:unknown,old:unknown,path:string):Promise<void>=>{if(f.kind==='image'&&v){const ref=v as import('@psf/site-content').ImageValue,parent=assets.find(a=>a.id===ref.mediaId)!,m=ref.mediaVersion?await mediaVersion(ref.mediaId,ref.mediaVersion,tx):parent;if(!m?.isPublic)throw bad('This image version is not public.',path);const existing=old as import('@psf/site-content').ImageValue|undefined,same=existing&&pageImageKey(existing)===pageImageKey(ref);if(!same&&(!imageMatchesRule(m,IMAGE_RULES[pageImageKind(f)])||f.exactWidth&&m.width!==f.exactWidth||f.exactHeight&&m.height!==f.exactHeight))throw bad('Choose an image matching the required format, crop ratio, dimensions and size.',path);}if(f.kind==='list')for(const [i,row] of ((v||[]) as Record<string,unknown>[]).entries())for(const sub of f.fields||[])await check(sub,row[sub.key],(old as Record<string,unknown>[]|undefined)?.[i]?.[sub.key],path+'.'+i+'.'+sub.key);};
 await check({key:'shareImage',label:'Share image',kind:'image',minWidth:1200,minHeight:630},content?.seo.shareImage,prior?.seo.shareImage,'content.seo.shareImage');for(const f of pageTemplate(key)!.sections.flatMap(s=>s.fields))await check(f,content?.fields[f.key],prior?.fields[f.key],'content.fields.'+f.key);}
 await tx.delete(schema.sitePageMedia).where(and(eq(schema.sitePageMedia.pageKey,key),eq(schema.sitePageMedia.stage,stage)));
 if(ids.length)await tx.insert(schema.sitePageMedia).values(ids.map(mediaId=>({pageKey:key,stage,mediaId})));
}

export async function publicPage(key:string):Promise<PageSnapshot>{if(!pageTemplate(key))throw notFound();return db.transaction(async tx=>{const row=await pageRow(tx,key),content=completePageDocument(key,row?.published);return{key,version:row?.publishedAt?await publishedVersion(key,tx):0,content,publishedAt:row?.publishedAt?.toISOString()||null,preview:false,statistics:await pageStatistics(key,content),media:await mediaProjection(content,tx)};},{isolationLevel:'repeatable read',accessMode:'read only'});}
export async function publishedVersion(key:string,reader:Pick<typeof db,'select'>=db){const [r]=await reader.select({version:schema.sitePageRevisions.version}).from(schema.sitePageRevisions).where(eq(schema.sitePageRevisions.pageKey,key)).orderBy(desc(schema.sitePageRevisions.version)).limit(1);return r?.version||0;}
export async function pageList(req:Request,exportAll=false){
 const u=await requireUser(req),sp=new URL(req.url).searchParams,q=z.object({q:z.string().trim().max(100).default(''),kind:z.enum(['all','policy','content']).default('all'),status:z.enum(['all','draft','published']).default('all'),sort:z.enum(['name','updated']).default('name'),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:TablePageSize}).parse(Object.fromEntries(sp));
 if(exportAll)q.pageSize=LIST_EXPORT_ROW_LIMIT+1;
 return db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,u.permissions.has('cms.edit')?'cms.edit':'navigation.manage');const rows=await tx.select({page:schema.sitePages,name:schema.users.name}).from(schema.sitePages).leftJoin(schema.users,eq(schema.users.id,schema.sitePages.updatedBy));const items=PAGE_TEMPLATES.filter(t=>actor.permissions.has(pageEditPermission(t.key))).map(t=>{const row=rows.find(r=>r.page.key===t.key);return{key:t.key,name:t.name,path:t.path,policy:!!t.policy,version:row?.page.version||1,hasDraft:!!row?.page.draft,updatedAt:row?.page.updatedAt.toISOString()||null,updatedBy:row?.name||null,publishedAt:row?.page.publishedAt?.toISOString()||null};}).filter(p=>(!q.q||[p.name,p.path].join(' ').toLowerCase().includes(q.q.toLowerCase()))&&(q.kind==='all'||p.policy===(q.kind==='policy'))&&(q.status==='all'||p.hasDraft===(q.status==='draft'))).sort((a,b)=>(q.sort==='updated'?+(new Date(b.updatedAt||0))-+(new Date(a.updatedAt||0)):0)||a.name.localeCompare(b.name)||a.key.localeCompare(b.key));const pageCount=Math.max(1,Math.ceil(items.length/q.pageSize)),page=Math.min(q.page,pageCount);return{items:items.slice((page-1)*q.pageSize,page*q.pageSize),total:items.length,page,pageCount,pageSize:q.pageSize};});
}
export async function adminPage(req:Request,key:string){const u=await requireUser(req,pageEditPermission(key)),template=pageTemplate(key);if(!template)throw notFound();return db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,pageEditPermission(key));const row=await pageRow(tx,key),published=completePageDocument(key,row?.published),content=completePageDocument(key,row?.draft||published);const history=await revisionPage(tx,key);return{key,template,version:row?.version||1,content,published,hasDraft:!!row?.draft,publishedAt:row?.publishedAt?.toISOString()||null,revisions:history.items,revisionCursor:history.nextCursor,canUpload:actor.permissions.has('media.manage'),media:await mediaProjection(content,tx)};});}
export async function savePage(req:Request,actor:AuthUser,key:string,input:z.infer<typeof PageChange>){const content=validatePage(key,input.content);await db.transaction(async tx=>{actor=await lockRoleManagement(tx,actor,pageEditPermission(key));const row=await lockedPage(tx,key,input.version);await references(tx,key,'draft',content,row.draft||row.published);await tx.update(schema.sitePages).set({draft:content,version:row.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.sitePages.key,key));await audit(req,actor,'cms.page_draft_saved',{type:'page',id:key},{version:row.version},{version:row.version+1,fields:changedPageFields(row.draft||row.published||copyDocument(key),content),reason:input.reason},tx);});return adminPage(req,key);}
export async function actOnPage(req:Request,actor:AuthUser,key:string,action:'publish'|'discard'|'restore',input:z.infer<typeof PageAction>){
 await db.transaction(async tx=>{
  actor=await lockRoleManagement(tx,actor,action==='publish'?'cms.publish':pageEditPermission(key));if(!actor.permissions.has(pageEditPermission(key)))throw forbidden();
  const row=await lockedPage(tx,key,input.version),version=row.version+1;
  if(action==='publish'){
   if(!row.draft)throw conflict('There is no saved draft to publish.');const t=pageTemplate(key)!;if(t.policy&&!input.policyReviewed)throw bad('Confirm that the policy claims match the platform and have been reviewed.','policyReviewed');
   if(t.policy)await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-legal-publication'))`);
   const content=validatePage(key,completePageDocument(key,row.draft)),changedFields=changedPageFields(row.published||copyDocument(key),content);
   if(!changedFields.length)throw bad('The draft has no changes to publish. Discard it instead.');
   const [revision]=await tx.insert(schema.sitePageRevisions).values({pageKey:key,version,content:await pinPageImages(content,new Date(),tx),changedFields,reason:input.reason,createdBy:actor.id,policyReviewed:!!input.policyReviewed}).returning();
   await references(tx,key,'published',content,row.draft);await references(tx,key,'revision:'+revision.id,revision.content,revision.content);await references(tx,key,'draft',null);
   await tx.update(schema.sitePages).set({published:content,draft:null,version,updatedBy:actor.id,updatedAt:new Date(),publishedBy:actor.id,publishedAt:new Date()}).where(eq(schema.sitePages.key,key));
   if(key==='cookies'){await tx.insert(schema.platformSettings).values({key:'consent',value:CONFIG_DEFAULTS.consent}).onConflictDoNothing();const old=await readConfig('consent',tx);await tx.update(schema.platformSettings).set({value:{...old.value,revision:old.value.revision+1},version:old.version+1,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.platformSettings.key,'consent'));}
   await audit(req,actor,'cms.page_published',{type:'page',id:key},{version:row.version},{version,changedFields,reason:input.reason,policyReviewed:!!input.policyReviewed},tx);
  }else if(action==='discard'){
   if(!row.draft)throw conflict('There is no saved draft to discard.');await references(tx,key,'draft',null);await tx.update(schema.sitePages).set({draft:null,version,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.sitePages.key,key));await audit(req,actor,'cms.page_draft_discarded',{type:'page',id:key},{version:row.version},{version,reason:input.reason},tx);
  }else{
   if(!input.revisionId)throw bad('Select a published revision.');const [revision]=await tx.select().from(schema.sitePageRevisions).where(and(eq(schema.sitePageRevisions.id,input.revisionId),eq(schema.sitePageRevisions.pageKey,key)));if(!revision)throw notFound('Revision not found.');const content=validatePage(key,await pinPageImages(completePageDocument(key,revision.content),revision.createdAt,tx));await references(tx,key,'draft',content,content);await tx.update(schema.sitePages).set({draft:content,version,updatedBy:actor.id,updatedAt:new Date()}).where(eq(schema.sitePages.key,key));await audit(req,actor,'cms.page_revision_restored',{type:'page',id:key},{version:row.version},{version,revisionId:revision.id,reason:input.reason},tx);
  }
 });
 if(action==='publish')await revalidateSite(['pages','home','policies']);return adminPage(req,key);
}
const PreviewPayload=z.object({key:z.string().max(80),version:z.number().int().positive(),expires:z.number().int().positive()}).strict();
export async function issuePagePreview(req:Request,key:string,input:z.infer<typeof PagePreview>){const actor=await requireUser(req,pageEditPermission(key));return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(key));const row=await pageRow(tx,key),template=pageTemplate(key);if(!template)throw notFound();if(!row?.draft||row.version!==input.version)throw conflict('Save the latest draft before opening a preview.');const payload=Buffer.from(JSON.stringify({key,version:row.version,expires:Date.now()+10*60000})).toString('base64url'),token=payload+'.'+signValue('page-preview:'+actor.sessionId,payload);return{url:template.path+'?cmsPreview='+token,expiresIn:600};});}
export async function readPagePreview(req:Request,token:string):Promise<PageSnapshot&{path:string}>{
 const actor=await requireUser(req);if(token.length>600||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]{32}$/.test(token))throw forbidden('Invalid preview link.');
 const [payload,signature]=token.split('.');if(!safeEqual(signature,signValue('page-preview:'+actor.sessionId,payload)))throw forbidden('This preview belongs to a different staff session.');let data:z.infer<typeof PreviewPayload>;try{data=PreviewPayload.parse(JSON.parse(Buffer.from(payload,'base64url').toString()));}catch{throw forbidden('Invalid preview link.');}
 if(data.expires<=Date.now()||data.expires>Date.now()+10*60000)throw forbidden('This preview has expired. Open a new preview from the CMS.');
 return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(data.key));const template=pageTemplate(data.key),row=await pageRow(tx,data.key);if(!template||!row?.draft||row.version!==data.version)throw conflict('This draft changed. Open a new preview from the CMS.');return{key:data.key,path:template.path,version:row.version,content:completePageDocument(data.key,row.draft),publishedAt:row.publishedAt?.toISOString()||null,preview:true,statistics:await pageStatistics(data.key,completePageDocument(data.key,row.draft)),media:await mediaProjection(row.draft,tx)};});
}

async function revisionPage(reader:Pick<typeof db,'select'>,key:string,before?:number){const rows=await reader.select({id:schema.sitePageRevisions.id,version:schema.sitePageRevisions.version,createdAt:schema.sitePageRevisions.createdAt,createdBy:schema.users.name,reason:schema.sitePageRevisions.reason,changedFields:schema.sitePageRevisions.changedFields}).from(schema.sitePageRevisions).leftJoin(schema.users,eq(schema.users.id,schema.sitePageRevisions.createdBy)).where(and(eq(schema.sitePageRevisions.pageKey,key),before?lt(schema.sitePageRevisions.version,before):undefined)).orderBy(desc(schema.sitePageRevisions.version)).limit(21);return{items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].version:null};}
export async function pageHistory(req:Request,key:string){const actor=await requireUser(req,pageEditPermission(key));if(!pageTemplate(key))throw notFound();const query=z.object({before:z.coerce.number().int().positive().optional()}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(key));return revisionPage(tx,key,query.before);});}
