import {pageStatistics} from './public-page-statistics';
import {TablePageSize,LIST_EXPORT_ROW_LIMIT} from './list-controls';
import {and,desc,eq,inArray,lt,sql} from 'drizzle-orm';
import {z} from 'zod';
import {LOGO_ZOOM,CMS_SECTION_PREVIEW_PATHS,BLOCK_TYPES,blockFields,customPageKey,customTemplate,PAGE_TEMPLATES,isCMSCataloguePage,completePageDocument,pageImageKey,pageMediaRefs,pageEditPermission,pageTemplate,copyDocument,pageMediaIds,changedPageFields,type ContentField,type PageDocument,type PageSnapshot} from '@psf/site-content';
import {db,schema} from '@/db/client';
import {audit} from './audit';
import {bad,conflict,forbidden,notFound} from './http';
import {requireUser,type AuthUser} from './session';
import {lockRoleManagement} from './role-management';
import {signValue,safeEqual} from './crypto';
import {mediaUrl,mediaVersion,versionsAt} from './media';
import {IMAGE_RULES,imageMatchesRule,pageImageKind} from '../../../shared/image-rules';
import {readConfig,CONFIG_DEFAULTS} from './platform-config';
import {limit} from './rate-limit';
import {revalidateSite} from './revalidate';
import {consumeReauthentication} from './reauthentication';
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
const reason=z.string().trim().min(5).max(1000);
export const PageChange=z.object({version:z.number().int().positive(),content:z.unknown(),reason}).strict();
export const PageAction=z.object({version:z.number().int().positive(),reason,policyReviewed:z.boolean().optional(),revisionId:z.uuid().optional()}).strict();
export const PagePreview=z.object({version:z.number().int().positive(),path:z.string().max(100).optional()}).strict();
const plain=(min=0,max=300)=>z.string().trim().min(min).max(max).refine(s=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s),'Unsupported control character.');
/** Links are rendered by React, never interpolated into HTML or fetched by the API. */
export function safePageLink(value:string){
 if(!value||/[\s\\<>\x00-\x1f\x7f]/.test(value)||/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value))return false;
 if(value.startsWith('/')&&!value.startsWith('//'))return !new URL(value,'https://psf.invalid').searchParams.has('cmsPreview');
 if(/^#[a-z][a-z0-9-]{0,100}$/i.test(value))return true;
 if(/^mailto:[^?@\s]+@[^?@\s]+\.[^?@\s]+$/.test(value))return true;
 try{const u=new URL(value);return !u.searchParams.has('cmsPreview')&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&!/^(?:localhost|127\.|0\.|\[)/.test(u.hostname)&&!u.hostname.endsWith('.local');}catch{return false;}
}
const imageReference=z.object({mediaId:z.uuid(),alt:plain(3,300),mediaVersion:z.number().int().positive().optional()}).strict();
const image=imageReference.nullable();
const logoFrame=z.object({zoom:z.number().int().min(LOGO_ZOOM.min).max(LOGO_ZOOM.max),x:z.number().int().min(0).max(100),y:z.number().int().min(0).max(100)}).strict();
const collaboratorLogo=imageReference.extend({frame:logoFrame.optional()}).nullable();
function richTextSafe(value:string){if(/<\/?[a-z][^>]*>|<!--|!\[[^\]]*\]\(/i.test(value.replace(/<(?:id|account|draft)>/g,'')))return false;for(const match of value.matchAll(/\[[^\]\n]*\]\(([^)\n]*)\)/g))if(!safePageLink(match[1]))return false;return true;}
function fieldSchema(f:ContentField):z.ZodType{switch(f.kind){
 case 'toggle':return z.boolean();
 case 'select':return z.enum((f.options||[]).map(option=>option.value) as [string,...string[]]);
 case 'blocks':{const kinds=[...BLOCK_TYPES.map(kind=>kind.value),...(f.aboutSections?['ABOUT_SECTION' as const]:[])],variants=kinds.map(kind=>z.object({id:z.uuid(),kind:z.literal(kind),...Object.fromEntries(blockFields(kind).map(field=>[field.key,fieldSchema(field)]))}).strict());return z.array(z.union([variants[0],variants[1],...variants.slice(2)])).min(f.min||0).max(f.max||40);}
 case 'number':return z.number().int().min(f.min??0).max(f.max??1000000);
 case 'image':return f.key==='logo'?collaboratorLogo:image;
 case 'link':return z.object({label:plain(1,100),href:plain(1,500).refine(safePageLink,'Use a local path or a valid HTTPS link.')}).strict();
 case 'list':return z.array(z.object(Object.fromEntries((f.fields||[]).map(v=>[v.key,fieldSchema(v)]))).strict()).min(f.min??0).max(f.max??30);
 case 'richtext':return plain(f.min??0,f.max??30000).refine(richTextSafe,'Use supported text formatting and safe links. HTML, scripts and embedded images are not allowed.');
 default:return plain(f.min??0,f.max??300).refine(v=>!/[\r\n]/.test(v),'Use a single line of text.').refine(v=>f.key!=='href'&&!f.key.endsWith('Href')||!v||safePageLink(v),'Use a local path or a valid HTTPS link.');
}}
export function validatePage(key:string,value:unknown):PageDocument{
 const t=pageTemplate(key);if(!t)throw notFound('Unknown page template.');
 const parsed=z.object({seo:z.object({title:plain(1,160),description:plain(10,500),shareImage:image}).strict(),fields:z.object(Object.fromEntries(t.sections.flatMap(s=>s.fields).map(f=>[f.key,fieldSchema(f)]))).strict()}).strict().parse(value) as PageDocument;
 if(t.policy&&!t.custom){const sections=parsed.fields.sections as {id:string}[],ids=sections.map(v=>v.id);if(ids.some(id=>!/^[a-z][a-z0-9-]{0,79}$/.test(id))||new Set(ids).size!==ids.length)throw bad('Policy section anchors must be unique lowercase words separated by hyphens.','content.fields.sections');}
 for(const section of t.sections.filter(s=>s.optional)){const enabled=section.fields.find(f=>f.kind==='toggle');if(enabled&&parsed.fields[enabled.key])for(const f of section.fields.filter(f=>f.kind==='list'))if(!(parsed.fields[f.key] as unknown[]).length)throw bad('Add content before showing this section.','content.fields.'+f.key);}
 for(const field of t.sections.flatMap(section=>section.fields).filter(field=>field.kind==='blocks')){const blocks=parsed.fields[field.key] as Record<string,unknown>[];if(new Set(blocks.map(block=>block.id)).size!==blocks.length)throw bad('Block IDs must be unique.');if(blocks.filter(block=>block.kind==='HERO'||block.kind==='ABOUT_SECTION'&&block.section==='hero').length>1)throw bad('Use at most one hero block.');const native=blocks.filter(block=>block.kind==='ABOUT_SECTION').map(block=>block.section);if(new Set(native).size!==native.length)throw bad('Each native About section can appear only once.');}
 if(key==='collaborators')for(const item of parsed.fields.items as Record<string,unknown>[])if(item.visible&&!item.logo)throw bad('Add a logo before showing this collaborator.');
 if(key==='about'&&parsed.fields.showTimeline&&!(parsed.fields.timeline as unknown[]).length)throw bad('Add verified milestones before showing the timeline.','content.fields.timeline');
 if(key==='about'&&parsed.fields.showFunding&&!String(parsed.fields.fundingBody).trim())throw bad('Add the approved funding statement before showing it.','content.fields.fundingBody');
 if(key==='advertise'&&parsed.fields.showStatistics&&!parsed.fields.liveStatistics){for(const field of ['statisticsPeriod','statisticsSource'])if(!String(parsed.fields[field]).trim())throw bad('Provide the reporting period and source before publishing manual figures.','content.fields.'+field);if(!(parsed.fields.statistics as unknown[]).length)throw bad('Add verified figures before showing this section.','content.fields.statistics');}
 return parsed;
}
async function pageRow(reader:Pick<typeof db,'select'>,key:string){const [row]=await reader.select().from(schema.sitePages).where(eq(schema.sitePages.key,key));return row;}
async function lockedPage(tx:Tx,key:string,version:number){const template=pageTemplate(key);if(!template)throw notFound();if(!template.custom)await tx.insert(schema.sitePages).values({key}).onConflictDoNothing();const [row]=await tx.select().from(schema.sitePages).where(eq(schema.sitePages.key,key)).for('update');if(!row||row.purgedAt)throw notFound();if(row.deletedAt)throw conflict('Restore this page from Deleted before editing.');if(row.version!==version)throw conflict('This page changed. Reload the latest version before continuing.');return row;}
async function pinPageImages(value:PageDocument,at:Date,reader:Tx){const content=structuredClone(value),versions=await versionsAt(pageMediaIds(content),at,reader);const walk=(v:unknown)=>{if(!v||typeof v!=='object')return;if('mediaId'in v&&typeof v.mediaId==='string'&&!('mediaVersion'in v)&&versions.has(v.mediaId))Object.assign(v,{mediaVersion:versions.get(v.mediaId)});Object.values(v).forEach(walk);};walk(content);return content;}
async function mediaProjection(content:PageDocument,reader:Pick<typeof db,'select'>=db):Promise<PageSnapshot['media']>{
 const entries=await Promise.all(pageMediaRefs(content).map(async ref=>{const m=await mediaVersion(ref.mediaId,ref.mediaVersion,reader);if(!m?.isPublic)throw conflict('A page image is no longer available.');return [pageImageKey(ref),{url:mediaUrl(m),width:m.width,height:m.height,focalPoint:m.processing.edits?.focalPoint}] as const;}));return Object.fromEntries(entries);
}
async function references(tx:Tx,key:string,stage:string,content:PageDocument|null,prior?:PageDocument|null){
 const ids=content?pageMediaIds(content):[];
 if(ids.length){const assets=await tx.select().from(schema.media).where(inArray(schema.media.id,ids)).orderBy(schema.media.id).for('update');if(assets.length!==ids.length||assets.some(m=>!m.isPublic))throw bad('Choose existing public images from the media library.');
 const check=async(f:ContentField,v:unknown,old:unknown,path:string):Promise<void>=>{if(f.kind==='image'&&v){const ref=v as import('@psf/site-content').ImageValue,parent=assets.find(a=>a.id===ref.mediaId)!,m=ref.mediaVersion?await mediaVersion(ref.mediaId,ref.mediaVersion,tx):parent;if(!m?.isPublic)throw bad('This image version is not public.',path);const existing=old as import('@psf/site-content').ImageValue|undefined,same=existing&&pageImageKey(existing)===pageImageKey(ref);if(!same&&(!imageMatchesRule(m,IMAGE_RULES[pageImageKind(f)])||f.exactWidth&&m.width!==f.exactWidth||f.exactHeight&&m.height!==f.exactHeight))throw bad('Choose an image matching the required format, crop ratio, dimensions and size.',path);}if(f.kind==='blocks')for(const [i,block] of ((v||[]) as Record<string,unknown>[]).entries()){const priorBlock=((old||[]) as Record<string,unknown>[]).find(item=>item.id===block.id);for(const child of blockFields(block.kind as import('@psf/site-content').BlockKind))await check(child,block[child.key],priorBlock?.[child.key],path+'.'+i+'.'+child.key);}
 if(f.kind==='list')for(const [i,row] of ((v||[]) as Record<string,unknown>[]).entries())for(const sub of f.fields||[])await check(sub,row[sub.key],(old as Record<string,unknown>[]|undefined)?.[i]?.[sub.key],path+'.'+i+'.'+sub.key);};
 await check({key:'shareImage',label:'Share image',kind:'image',minWidth:1200,minHeight:630},content?.seo.shareImage,prior?.seo.shareImage,'content.seo.shareImage');for(const f of pageTemplate(key)!.sections.flatMap(s=>s.fields))await check(f,content?.fields[f.key],prior?.fields[f.key],'content.fields.'+f.key);}
 await tx.delete(schema.sitePageMedia).where(and(eq(schema.sitePageMedia.pageKey,key),eq(schema.sitePageMedia.stage,stage)));
 if(ids.length)await tx.insert(schema.sitePageMedia).values(ids.map(mediaId=>({pageKey:key,stage,mediaId})));
}

export async function publicPage(key:string):Promise<PageSnapshot>{if(!pageTemplate(key))throw notFound();return db.transaction(async tx=>{const row=await pageRow(tx,key);if(row&&(row.deletedAt||!row.isActive||row.purgedAt)||pageTemplate(key)?.custom&&!row?.published)throw notFound();const content=completePageDocument(key,row?.published);return{key,version:row?.publishedAt?await publishedVersion(key,tx):0,content,publishedAt:row?.publishedAt?.toISOString()||null,preview:false,statistics:await pageStatistics(key,content),media:await mediaProjection(content,tx)};},{isolationLevel:'repeatable read',accessMode:'read only'});}
export async function publishedVersion(key:string,reader:Pick<typeof db,'select'>=db){const [r]=await reader.select({version:schema.sitePageRevisions.version}).from(schema.sitePageRevisions).where(eq(schema.sitePageRevisions.pageKey,key)).orderBy(desc(schema.sitePageRevisions.version)).limit(1);return r?.version||0;}
const PAGE_LAYOUTS=['About','Policy','Landing','Simple','Form','Section page'] as const;
/** The template names shown in the page catalogue. */
const pageLayout=(key:string,policy:boolean,custom:boolean):typeof PAGE_LAYOUTS[number]=>custom?policy?'Policy':'Section page':key==='about'?'About':['contact','corrections'].includes(key)?'Form':policy?'Policy':['publish-with-us','peer-review','submit-paper'].includes(key)?'Section page':key==='collaborations'?'Simple':'Landing';
export async function pageList(req:Request,exportAll=false){
 const u=await requireUser(req),sp=new URL(req.url).searchParams;
 const q=z.object({q:z.string().trim().max(100).default(''),kind:z.enum(['all','policy','content']).default('all'),template:z.enum(['all',...PAGE_LAYOUTS]).default('all'),status:z.enum(['all','draft','published','inactive','deleted']).default('all'),sort:z.enum(['name','updated']).default('name'),page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:TablePageSize}).parse(Object.fromEntries(sp));
 if(exportAll)q.pageSize=LIST_EXPORT_ROW_LIMIT+1;
 return db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,u,u.permissions.has('cms.edit')?'cms.edit':'navigation.manage');
  const rows=await tx.select({page:schema.sitePages,name:schema.users.name}).from(schema.sitePages).leftJoin(schema.users,eq(schema.users.id,schema.sitePages.updatedBy));
  const templates=[...PAGE_TEMPLATES,...rows.filter(r=>!r.page.purgedAt).map(r=>customTemplate(r.page.key)).filter((t):t is NonNullable<typeof t>=>!!t)];
  const items=templates.filter(t=>isCMSCataloguePage(t.key)&&actor.permissions.has(pageEditPermission(t.key))).map(t=>{
   const row=rows.find(r=>r.page.key===t.key);return{key:t.key,template:pageLayout(t.key,!!t.policy,!!t.custom),name:t.custom?String((row?.page.draft||row?.page.published)?.fields.title||t.name):t.name,path:t.path,policy:!!t.policy,custom:!!t.custom,isActive:row?.page.isActive!==false,deletedAt:row?.page.deletedAt?.toISOString()||null,version:row?.page.version||1,hasDraft:!!row?.page.draft,updatedAt:row?.page.updatedAt.toISOString()||null,updatedBy:row?.name||null,publishedAt:row?.page.publishedAt?.toISOString()||null};
  }).filter(p=>{
   if(q.q&&![p.name,p.path].join(' ').toLowerCase().includes(q.q.toLowerCase()))return false;
   if(q.kind!=='all'&&p.policy!==(q.kind==='policy'))return false;
   if(q.template!=='all'&&p.template!==q.template)return false;
   if(q.status==='deleted')return !!p.deletedAt;if(p.deletedAt)return false;
   return q.status==='all'||q.status==='inactive'&&!p.isActive||q.status==='published'&&p.isActive&&!p.hasDraft&&(!p.custom||!!p.publishedAt)||q.status==='draft'&&(p.hasDraft||p.custom&&!p.publishedAt);
  }).sort((a,b)=>(q.sort==='updated'?+(new Date(b.updatedAt||0))-+(new Date(a.updatedAt||0)):0)||a.name.localeCompare(b.name)||a.key.localeCompare(b.key));
  const pageCount=Math.max(1,Math.ceil(items.length/q.pageSize)),page=Math.min(q.page,pageCount);return{items:items.slice((page-1)*q.pageSize,page*q.pageSize),total:items.length,page,pageCount,pageSize:q.pageSize};
 });
}
export async function adminPage(req:Request,key:string){const u=await requireUser(req,pageEditPermission(key)),template=pageTemplate(key);if(!template)throw notFound();return db.transaction(async tx=>{const actor=await lockRoleManagement(tx,u,pageEditPermission(key));const row=await pageRow(tx,key);if(template.custom&&!row||row?.purgedAt)throw notFound();const published=completePageDocument(key,row?.published),content=completePageDocument(key,row?.draft||published);const history=await revisionPage(tx,key);let publishable=false;if(row?.draft)try{validatePage(key,content);publishable=changedPageFields(published,content).length>0;}catch{}return{key,publishable,template:{...template,name:template.custom?String(content.fields.title||template.name):template.name},isActive:row?.isActive!==false,deletedAt:row?.deletedAt?.toISOString()||null,version:row?.version||1,content,published,hasDraft:!!row?.draft,publishedAt:row?.publishedAt?.toISOString()||null,revisions:history.items,revisionCursor:history.nextCursor,canUpload:actor.permissions.has('media.manage'),media:await mediaProjection(content,tx)};});}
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
function previewPagePath(key:string,path?:string){const template=pageTemplate(key);if(!template)throw notFound();if(path===undefined||path===template.path)return template.path;if(key==='section-images'&&CMS_SECTION_PREVIEW_PATHS.some(option=>option.value===path))return path;throw bad('Choose an allowed public preview page.','path');}
const PreviewPayload=z.object({key:z.string().max(80),path:z.string().max(100).optional(),version:z.number().int().positive(),expires:z.number().int().positive()}).strict();
export async function issuePagePreview(req:Request,key:string,input:z.infer<typeof PagePreview>){const actor=await requireUser(req,pageEditPermission(key)),path=previewPagePath(key,input.path);return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(key));const row=await pageRow(tx,key),template=pageTemplate(key);if(!template)throw notFound();if(!row?.draft||row.deletedAt||row.purgedAt||row.version!==input.version)throw conflict('Save the latest draft before opening a preview.');const payload=Buffer.from(JSON.stringify({key,path,version:row.version,expires:Date.now()+10*60000})).toString('base64url'),token=payload+'.'+signValue('page-preview:'+actor.sessionId,payload);return{url:path+'?cmsPreview='+token,expiresIn:600};});}
export async function readPagePreview(req:Request,token:string):Promise<PageSnapshot&{path:string}>{
 const actor=await requireUser(req);if(token.length>600||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]{32}$/.test(token))throw forbidden('Invalid preview link.');
 const [payload,signature]=token.split('.');if(!safeEqual(signature,signValue('page-preview:'+actor.sessionId,payload)))throw forbidden('This preview belongs to a different staff session.');let data:z.infer<typeof PreviewPayload>;try{data=PreviewPayload.parse(JSON.parse(Buffer.from(payload,'base64url').toString()));}catch{throw forbidden('Invalid preview link.');}
 if(data.expires<=Date.now()||data.expires>Date.now()+10*60000)throw forbidden('This preview has expired. Open a new preview from the CMS.');
 return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(data.key));const template=pageTemplate(data.key),row=await pageRow(tx,data.key);if(!template||!row?.draft||row.deletedAt||row.purgedAt||row.version!==data.version)throw conflict('This draft changed. Open a new preview from the CMS.');return{key:data.key,path:previewPagePath(data.key,data.path),version:row.version,content:completePageDocument(data.key,row.draft),publishedAt:row.publishedAt?.toISOString()||null,preview:true,statistics:await pageStatistics(data.key,completePageDocument(data.key,row.draft)),media:await mediaProjection(row.draft,tx)};});
}

async function revisionPage(reader:Pick<typeof db,'select'>,key:string,before?:number){const rows=await reader.select({id:schema.sitePageRevisions.id,version:schema.sitePageRevisions.version,createdAt:schema.sitePageRevisions.createdAt,createdBy:schema.users.name,reason:schema.sitePageRevisions.reason,changedFields:schema.sitePageRevisions.changedFields}).from(schema.sitePageRevisions).leftJoin(schema.users,eq(schema.users.id,schema.sitePageRevisions.createdBy)).where(and(eq(schema.sitePageRevisions.pageKey,key),before?lt(schema.sitePageRevisions.version,before):undefined)).orderBy(desc(schema.sitePageRevisions.version)).limit(21);return{items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].version:null};}
export async function pageHistory(req:Request,key:string){const actor=await requireUser(req,pageEditPermission(key));if(!pageTemplate(key))throw notFound();const query=z.object({before:z.coerce.number().int().positive().optional()}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));return db.transaction(async tx=>{await lockRoleManagement(tx,actor,pageEditPermission(key));return revisionPage(tx,key,query.before);});}

const RESERVED_PAGE_ROOTS=new Set(['admin','portal','api','share','og','policies','verify','sign-in','join','forgot-password','reset-password','set-password','verify-email','application-status','sign-out','_next','articles','authors','photographers','gallery','topics','reports','research','newsroom','global-watch','search','latest','atlas','publication-preview','cms-state','content-unavailable','where-we-are','publish-with-us','health','opengraph-image','sitemap.xml','robots.txt',...PAGE_TEMPLATES.map(t=>t.path.split('/')[1]).filter(Boolean)]);
const InitialPageSettings=z.object({
 metaTitle:plain(1,160).optional(),metaDescription:plain(10,500).optional(),
 showInHeader:z.boolean(),showInFooter:z.boolean(),
}).strict();
export const NewPage=z.object({
 template:z.enum(['POLICY','SECTIONS']),title:plain(1,160),slug:z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/).max(55),reason,
 initialSettings:InitialPageSettings.optional(),
 initialContent:z.union([z.object({blocks:z.array(z.unknown()).min(1).max(40)}).strict(),z.object({body:plain(1,30000)}).strict()]).optional(),
 copyFrom:z.object({key:z.string().max(82),version:z.number().int().positive()}).strict().optional(),
}).strict().refine(input=>!((input.initialSettings||input.initialContent)&&input.copyFrom),'Set initial page details or duplicate an existing page.');
export async function createPage(req:Request,input:z.infer<typeof NewPage>){
 const actor=await requireUser(req,'cms.edit');
 if(RESERVED_PAGE_ROOTS.has(input.slug))throw conflict('This URL is reserved for an existing platform page. Choose another address.');
 await limit('cms:new-page:'+actor.id,20,3600);
 const key=customPageKey(input.template,input.slug);
 return db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'cms.edit');
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-custom-page-paths'))`);
  const [{count}]=await tx.select({count:sql<number>`count(*)::int`}).from(schema.sitePages).where(sql`${schema.sitePages.key} like 'custom-%'`);
  if(count>=500)throw bad('The custom-page limit has been reached.');
  const [existing]=await tx.select({key:schema.sitePages.key}).from(schema.sitePages).where(sql`regexp_replace(${schema.sitePages.key}, '^custom-(policy|sections)..', '')=${input.slug}`);
  if(existing)throw conflict('This URL is already reserved by a page, including deleted pages.');
  let content=copyDocument(key);
  if(input.copyFrom){
   const sourceKey=input.copyFrom.key,sourceTemplate=customTemplate(sourceKey);
   if(!sourceTemplate||sourceTemplate.policy!==(input.template==='POLICY'))throw bad('Choose a custom page with the same template.');
   const source=await lockedPage(tx,sourceKey,input.copyFrom.version);
   content=completePageDocument(sourceKey,source.draft||source.published);
   if('showInHeader' in content.fields)content.fields.showInHeader=false;
   if('showInFooter' in content.fields)content.fields.showInFooter=false;
  }
  content.fields.title=input.title;
  content.seo.title=input.initialSettings?.metaTitle||input.title;
  if(input.initialSettings){
   content.fields.showInHeader=input.initialSettings.showInHeader;
   content.fields.showInFooter=input.initialSettings.showInFooter;
   if(input.initialSettings.metaDescription)content.seo.description=input.initialSettings.metaDescription;
  }
  if(input.initialContent){
   if(('blocks' in input.initialContent)!==(input.template==='SECTIONS'))throw bad('The initial content must match the selected template.');
   content=validatePage(key,{...content,fields:{...content.fields,...input.initialContent}});
  }
  await tx.insert(schema.sitePages).values({key,draft:content,updatedBy:current.id});
  if(input.initialContent)await references(tx,key,'draft',content);
  if(input.copyFrom)await references(tx,key,'draft',content,content);
  await audit(req,current,input.copyFrom?'cms.page_duplicated':'cms.page_created',{type:'page',id:key},undefined,{template:input.template,path:'/'+input.slug,title:input.title,reason:input.reason,...(input.copyFrom?{sourceKey:input.copyFrom.key}:{})},tx);
  return {key,path:'/'+input.slug};
 });
}
export const PageLifecycle=z.object({action:z.enum(['deactivate','reactivate','delete','restore']),version:z.number().int().positive(),reason}).strict();
export async function pageLifecycle(req:Request,key:string,input:z.infer<typeof PageLifecycle>){
 const actor=await requireUser(req),permission=input.action==='deactivate'||input.action==='reactivate'?'cms.deactivate':'cms.delete';
 await db.transaction(async tx=>{const current=await lockRoleManagement(tx,actor,permission);if(!current.permissions.has('cms.edit'))throw forbidden();if(!customTemplate(key))throw forbidden('Built-in pages and required policies cannot be removed.');const [row]=await tx.select().from(schema.sitePages).where(eq(schema.sitePages.key,key)).for('update');if(!row||row.purgedAt)throw notFound();if(row.version!==input.version)throw conflict('This page changed. Reload before continuing.');
 let values:Partial<typeof schema.sitePages.$inferInsert>={version:row.version+1,updatedBy:current.id,updatedAt:new Date()};
 if(input.action==='delete'){if(row.deletedAt)throw conflict('This page is already in Deleted.');values={...values,isActive:false,deletedAt:new Date(),deletedBy:current.id,deletedFromActive:row.isActive};}
 else if(input.action==='restore'){if(!row.deletedAt)throw conflict('This page is not in Deleted.');values={...values,isActive:row.deletedFromActive??false,deletedAt:null,deletedBy:null,deletedFromActive:null};}
 else {if(row.deletedAt)throw conflict('Restore the deleted page first.');const active=input.action==='reactivate';if(row.isActive===active)throw conflict(active?'This page is already active.':'This page is already inactive.');values.isActive=active;}
 await tx.update(schema.sitePages).set(values).where(eq(schema.sitePages.key,key));await audit(req,current,'cms.page_'+input.action,{type:'page',id:key},{version:row.version,isActive:row.isActive,deleted:!!row.deletedAt},{version:row.version+1,isActive:values.isActive,deleted:input.action==='delete'?true:input.action==='restore'?false:undefined,reason:input.reason},tx);
 });await revalidateSite(['pages','home','policies','navigation','sitemap']);return adminPage(req,key);
}
export async function publicCustomPage(slug:string){if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)||slug.length>55)throw notFound();const [row]=await db.select({key:schema.sitePages.key}).from(schema.sitePages).where(inArray(schema.sitePages.key,[customPageKey('POLICY',slug),customPageKey('SECTIONS',slug)]));if(!row)throw notFound();return publicPage(row.key);}
export async function publicPageLinks(){const rows=await db.select({key:schema.sitePages.key,content:schema.sitePages.published}).from(schema.sitePages).where(and(eq(schema.sitePages.isActive,true),sql`${schema.sitePages.deletedAt} is null and ${schema.sitePages.purgedAt} is null and ${schema.sitePages.published} is not null`));return{items:rows.flatMap(row=>{const template=pageTemplate(row.key);if(!template||template.path==='/'||template.path.startsWith('/cms-state/')||template.path==='/maintenance'||!row.content)return[];return[{label:String(row.content.fields.title),href:template.path,header:row.content.fields.showInHeader===true,footer:row.content.fields.showInFooter===true}];}).sort((a,b)=>a.label.localeCompare(b.label))};}

export const PagePurge=z.object({version:z.number().int().positive(),confirmation:z.literal('DELETE'),reason}).strict();
/** Owner-approved narrow database capability; all current authority and proof checks stay in this transaction. */
export async function purgePage(req:Request,key:string,input:z.infer<typeof PagePurge>){
 const actor=await requireUser(req,'cms.hard_delete');
 if(!customTemplate(key))throw forbidden('Built-in pages and required policies cannot be permanently removed.');
 await limit('cms:purge:'+actor.id,10,3600);
 const result=await db.transaction(async tx=>{
  const current=await lockRoleManagement(tx,actor,'cms.hard_delete');if(!current.permissions.has('cms.edit'))throw forbidden();
  const [row]=await tx.select().from(schema.sitePages).where(eq(schema.sitePages.key,key)).for('update');if(!row||row.purgedAt)throw notFound();
  if(row.version!==input.version)throw conflict('This page changed. Reload it before permanently deleting it.');
  if(!row.deletedAt||row.isActive)throw conflict('Move the page to Deleted before permanently removing it.');
  await consumeReauthentication(tx,req,current,'bulk-hard-delete:cms');
  const content=row.draft||row.published,title=String(content?.fields.title||'Custom page').slice(0,160),path=customTemplate(key)!.path;
  await audit(req,current,'cms.page_hard_deleted',{type:'page',id:key},{title,path,version:row.version,deletedAt:row.deletedAt.toISOString()},{permanent:true,retainedUrl:true,reason:input.reason,version:row.version+1},tx);
  const removed=await tx.execute<{revisions_deleted:string|number;media_refs_deleted:string|number}>(sql`select * from public.psf_purge_custom_page(${key},${input.version})`);
  return{revisionsRemoved:Number(removed.rows[0].revisions_deleted),mediaReferencesRemoved:Number(removed.rows[0].media_refs_deleted)};
 });
 await revalidateSite(['pages','home','policies','navigation','sitemap']);return{ok:true,permanent:true,retainedUrl:true,...result};
}
