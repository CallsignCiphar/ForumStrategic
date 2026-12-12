import {isIP} from 'node:net';
import {INBOX_ATTACHMENT_MAX_BYTES,ADVERTISING_INDUSTRY_MAX,isInternationalPhone} from '../../../shared/enquiry-rules';
import {inboxContextCutoff,inboxContextProjection,presentInboxContext} from './inbox-context';
import {researchPublicSql} from './public-visibility';
import {researchEnabled} from './research-module';
import {postFamily} from './publication-family';
import {TablePageSize} from "@/server/list-controls";
import {LegalVersions,checkLegalAcceptance} from './legal-versions';
import {templateFields} from './email-templates';
import { appendAudit } from "@/server/audit";
import {createHash,randomUUID} from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {and,asc,desc,eq,gte,inArray,isNull,lte,or,sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {TERMS_VERSION} from "@/lib/legal";
import {accessFor} from "./access";
import {accountIsAvailable} from "./account-state";
import {audit} from "./audit";
import {safeEqual,signValue} from "./crypto";
import {checkFileHeader} from "./document-format";
import {geographyForIp} from "./geoip";
import {bad,clientIp,conflict,forbidden,HttpError,notFound} from "./http";
import {deliverQueuedEmail,mailConfigured} from "./mail";
import {MEDIA_DIR} from "./media";
import {notify,notifyStaff} from "./notifications";
import type {Role} from "./permissions";
import {readUpload} from "./private-files";
import {lockRoleManagement} from "./role-management";
import {limit} from "./rate-limit";
import type {AuthUser} from "./session";
import {validateChallenge} from "./signup-security";
import {isPsfPublicationAddress} from "./inbox-publication-url";

export const INBOX_SOURCES=["contact","corrections","advertise","copyright"] as const;
export const INBOX_STATUSES=["new","open","replied","closed","spam"] as const;
type Source=typeof INBOX_SOURCES[number];
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Thread=typeof schema.inboxThreads.$inferSelect;
const labels:Record<Source,string>={contact:"Contact",corrections:"Corrections",advertise:"Advertise",copyright:"Copyright"};
export const CONTACT_REASONS=["General enquiry","Editorial","Research and peer review","Partnerships and events","Media request","Technical issue","Other"] as const;
export {AD_SLOTS} from "./ads-registry";
import {AD_SLOTS} from "./ads-registry";
const single=(min:number,max:number)=>z.string().max(max).refine(v=>v.trim().length>=min,`Use at least ${min} characters.`).refine(v=>!/[\x00-\x1f\x7f]/.test(v),"Use a single line of text.");
const multi=(min:number,max:number)=>z.string().max(max).refine(v=>v.trim().length>=min,`Use at least ${min} characters.`).refine(v=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v),"Remove unsupported control characters.");
const email=z.string().max(254).refine(v=>z.email().safeParse(v.trim()).success,"Enter a valid email address.");
const web=z.string().max(2000).refine(v=>{try{const u=new URL(v.trim());return ['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password&&!/[\x00-\x20\x7f\\]/.test(v.trim());}catch{return false;}},"Enter a full HTTP or HTTPS web address.");
const optionalWeb=z.union([z.literal(""),web]).default("");
const names={firstName:single(2,50),lastName:single(2,50),email};
const consent=z.literal(true,{error:"Agree to processing your details so we can respond."});
const Contact=z.object({...names,reason:z.enum(CONTACT_REASONS),subject:single(5,120),message:multi(20,3000),consent}).strict();
const Correction=z.object({...names,itemUrl:web,message:multi(20,2000),suggestion:multi(0,2000).default(""),supportingUrl:optionalWeb}).strict();
const Advert=z.object({...names,phone:z.string().trim().max(30).refine(isInternationalPhone,'Use an international phone number starting with + and containing 7–15 digits.'),company:single(2,160),website:optionalWeb,industry:single(2,ADVERTISING_INDUSTRY_MAX),message:multi(20,2000),consent}).strict();
const Copyright=z.object({name:single(2,101),email,owner:single(2,200),itemUrl:web,originalUrl:web,message:multi(20,3000),goodFaith:z.literal(true,{error:"Confirm your good-faith statement."}),signature:single(2,101)}).strict();
const FormInput=z.discriminatedUnion("source",[
 z.object({source:z.literal("contact"),fields:Contact}),z.object({source:z.literal("corrections"),fields:Correction}),z.object({source:z.literal("advertise"),fields:Advert}),z.object({source:z.literal("copyright"),fields:Copyright}),
]).and(z.object({legalVersions:LegalVersions.optional(),requestId:z.uuid(),challengeToken:z.string().max(2048).optional(),websiteTrap:z.string().max(1000).default("")}));
const normalEmail=(v:string)=>v.trim().toLowerCase();
const hash=(kind:string,v:string)=>signValue("inbox-"+kind,v);
const code=(row:{number:number})=>"MSG-"+String(row.number).padStart(6,"0");
const site=()=> (process.env.SITE_URL||"https://www.forumstrategic.com").replace(/\/$/,"");
/** Set only after the editorial mailbox/alias is provisioned and monitored. */
export function inboxReplyAddress(){const value=process.env.MAIL_INBOX_REPLY_FROM?.trim();return value&&z.email().safeParse(value).success?value:null;}
export function sourceAddress(source:Source){const value=process.env["MAIL_FORM_"+source.toUpperCase()+"_FROM"]?.trim();return value&&z.email().safeParse(value).success?value:null;}
export const formConfirmation=(source:Source)=>source==="corrections"?"Thank you. Our editors will review your request and reply by email if we need more information.":source==="copyright"?"Thank you. Your request has been received for editorial review.":source==="advertise"?"Thank you. We have received your advertising enquiry and will review the details.":"Thank you. We have received your message. We aim to reply within 3 working days.";
function psfUrl(value:string){
 if(!isPsfPublicationAddress(value,{siteUrl:process.env.SITE_URL,production:process.env.NODE_ENV==="production",localOrigins:(process.env.APP_ORIGINS||"").split(",")}))throw bad("Use the full address of a PSF publication.","fields.itemUrl");
}

/** Bounded multipart input: never buffer an unbounded anonymous upload. */
export async function receiveEnquiry(req:Request){
 const ip=clientIp(req),ipKey=hash("ip",ip);
 await limit("inbox:intake-minute:"+ipKey,12,60);await limit("inbox:intake-day:"+ipKey,60,86400);
 const contentType=req.headers.get("content-type")||"";
 if(!contentType.startsWith("multipart/form-data;"))throw bad("Submit the form with its attachments.");
 const bytes=await readUpload(req,INBOX_ATTACHMENT_MAX_BYTES+30000);let form:FormData;
 try{form=await new Response(new Uint8Array(bytes),{headers:{"Content-Type":contentType}}).formData();}catch{throw bad("The form could not be read. Please try again.");}
 if([...form.keys()].some(k=>!["payload","file"].includes(k))||form.getAll("payload").length!==1||form.getAll("file").length>1)throw bad("Invalid form fields.");
 const raw=form.get("payload");if(typeof raw!=="string"||raw.length>20000)throw bad("The form is too large.");
 let parsed:unknown;try{parsed=JSON.parse(raw);}catch{throw bad("The form could not be read.");}
 const input=FormInput.parse(parsed),fields=input.fields as Record<string,unknown>,source=input.source;
 if("itemUrl" in fields)psfUrl(String(fields.itemUrl));
 const attachment=form.get("file");let fileBytes:Buffer|undefined,fileName:string|undefined,fileInfo:ReturnType<typeof checkFileHeader>|undefined;
 if(attachment!==null){
  if(typeof attachment==="string"||source!=="corrections")throw bad("This form does not accept that attachment.","file");
  if(fields.supportingUrl)throw bad("Provide a supporting link or a file, rather than both.","file");
  fileName=attachment.name.replace(/[\x00-\x1f\x7f/\\]/g,"_").slice(0,200);
  fileBytes=Buffer.from(await attachment.arrayBuffer());fileInfo=checkFileHeader(fileName,"inbox_attachment",fileBytes);
 }
 const requestHash=hash("request",JSON.stringify({source,fields,file:fileBytes?{name:fileName,sha:createHash("sha256").update(fileBytes).digest("hex")}:null}));
 const existing=await db.select({requestHash:schema.inboxThreads.requestHash}).from(schema.inboxThreads).where(eq(schema.inboxThreads.requestId,input.requestId));
 if(existing.length){if(!safeEqual(existing[0].requestHash,requestHash))throw conflict("This form was already sent with different details. Start a new message.");return {message:formConfirmation(source)};}
 if(input.websiteTrap)return {message:formConfirmation(source)};
 await validateChallenge(input.challengeToken,"form-"+source);
 const address=normalEmail(String(fields.email)),emailHash=hash("email",address);
 await limit("inbox:sender:"+emailHash,3,3600);await limit("inbox:sender-day:"+emailHash,10,86400);
 const rawIp=ip.replace(/^::ffff:/i,''),validIp=isIP(rawIp)&&!rawIp.includes('%')?rawIp:null,geography=await geographyForIp(rawIp),attachmentId=fileBytes?randomUUID():null,sourceKey=attachmentId?`documents/${attachmentId}/source.${fileInfo!.extension}`:null;
 let stored=false,mailId:string|undefined;
 try{
  await db.transaction(async tx=>{
   await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-inbox-intake'))`);
   const [dupe]=await tx.select().from(schema.inboxThreads).where(eq(schema.inboxThreads.requestId,input.requestId));
   if(dupe){if(!safeEqual(dupe.requestHash,requestHash))throw conflict("This form was already sent with different details. Start a new message.");return;}
   const [blocked]=await tx.select({id:schema.inboxBlocks.id}).from(schema.inboxBlocks).where(and(eq(schema.inboxBlocks.active,true),or(and(eq(schema.inboxBlocks.kind,"email"),eq(schema.inboxBlocks.hash,emailHash)),ip!=="unknown"?and(eq(schema.inboxBlocks.kind,"ip"),eq(schema.inboxBlocks.hash,ipKey)):sql`false`))).limit(1);
   if(blocked)return;
   const legal=await checkLegalAcceptance(tx,input.legalVersions,source==='advertise'?'terms_privacy':'privacy');
   if(fileBytes&&attachmentId&&sourceKey){
    const full=path.join(MEDIA_DIR,sourceKey);await fs.mkdir(path.dirname(full),{recursive:true});await fs.writeFile(full,fileBytes,{flag:"wx",mode:0o600});stored=true;
    await tx.insert(schema.privateFiles).values({id:attachmentId,purpose:"inbox_attachment",originalName:fileName!,mime:fileInfo!.mime,bytes:fileBytes.length,sourceKey,sha256:createHash("sha256").update(fileBytes).digest("hex")});
   }
   const name=source==="copyright"?String(fields.name).trim():`${String(fields.firstName).trim()} ${String(fields.lastName).trim()}`;
   const subject=source==="contact"?String(fields.subject).trim():source==="advertise"?"Advertising enquiry: "+String(fields.company).trim():source==="corrections"?"Correction request":"Copyright / takedown request";
   const [thread]=await tx.insert(schema.inboxThreads).values({source,pageUrl:site()+"/"+source,name,email:address,subject,fields,attachmentId,country:geography.country,region:geography.region,city:geography.city,ip:validIp,termsVersion:source==='advertise'?legal.terms:null,ipHash:ip!=="unknown"?ipKey:null,emailHash,requestId:input.requestId,requestHash,privacyVersion:legal.privacy}).returning();
   const fromAddress=sourceAddress(source);
   // No echoed message, links or signature in acknowledgements to an unverified address.
   if(fromAddress){const [mail]=await tx.insert(schema.emailOutbox).values({...templateFields({key:"form_autoreply",variables:{reason:labels[source],refId:code(thread),days:""}}),to:address,kind:"inbox_acknowledgement",subject:`PSF · ${labels[source]} enquiry received (${code(thread)})`,body:`${formConfirmation(source)}\n\nReference: ${code(thread)}\n\nThis is an acknowledgement of receipt, not an editorial decision.`,fromAddress,replyToAddress:fromAddress}).returning({id:schema.emailOutbox.id});mailId=mail.id;await tx.update(schema.inboxThreads).set({acknowledgementId:mail.id,acknowledgementState:"queued"}).where(eq(schema.inboxThreads.id,thread.id));}
   await notifyStaff(tx,"inbox.view",{kind:"inbox_received",category:"inbox",title:`New ${labels[source]} enquiry`,body:`${code(thread)} is ready for staff review. Open the protected inbox to read it.`,href:"/admin/inbox/"+thread.id,dedupeKey:"inbox:"+thread.id});
   // Submitted content/contact details are stored once, not copied into the audit trail.
   await appendAudit(null,{action:"inbox.received",targetType:"inbox",targetId:thread.id,after:{source,attachment:!!attachmentId,country:geography.country}},tx);
  });
 }catch(e){if(stored&&attachmentId)await fs.rm(path.join(MEDIA_DIR,"documents",attachmentId),{recursive:true,force:true});throw e;}
 if(mailId)await deliverQueuedEmail(mailId);
 return {message:formConfirmation(source)};
}

export const InboxQuery=z.object({source:z.enum(["all",...INBOX_SOURCES]).default("all"),status:z.enum(["all",...INBOX_STATUSES]).default("all"),assigned:z.union([z.enum(["all","me","unassigned"]),z.uuid()]).default("all"),q:z.string().trim().max(120).default(""),ip:z.string().trim().max(45).refine(v=>!v||!!isIP(v)&&!v.includes('%'),'Enter a valid network address.').default(''),pageSize:TablePageSize,page:z.coerce.number().int().min(1).max(100000).default(1)});
export async function listInbox(u:AuthUser,query:z.infer<typeof InboxQuery>){
 const t=schema.inboxThreads,cutoff=await inboxContextCutoff(),network=query.ip||(isIP(query.q)?query.q:''),search=network?'':query.q;if(network&&!u.permissions.has('users.view_ip'))throw forbidden('Network address search requires additional permission.');const where=and(query.source!=="all"?eq(t.source,query.source):undefined,query.status!=="all"?eq(t.status,query.status):undefined,query.assigned==="all"?undefined:query.assigned==="unassigned"?isNull(t.assignedTo):eq(t.assignedTo,query.assigned==="me"?u.id:query.assigned),network?and(gte(t.createdAt,cutoff),eq(t.ip,network)):undefined,search?sql`position(lower(${search}) in lower(${t.name}||' '||${t.email}||' '||${t.subject}||' MSG-'||lpad(${t.number}::text,6,'0'))) > 0`:undefined);
 const [{total}]=await db.select({total:sql<number>`count(*)::int`}).from(t).where(where),pageCount=Math.max(1,Math.ceil(total/query.pageSize)),page=Math.min(pageCount,query.page);
 const items=await db.select({id:t.id,number:t.number,source:t.source,pageUrl:t.pageUrl,name:t.name,email:t.email,subject:t.subject,preview:sql<string>`left(coalesce(${t.fields}->>'message',''),160)`,status:t.status,assignedTo:t.assignedTo,assignedName:schema.users.name,createdAt:t.createdAt,updatedAt:t.updatedAt,version:t.version,...inboxContextProjection(u,cutoff)}).from(t).leftJoin(schema.users,eq(t.assignedTo,schema.users.id)).where(where).orderBy(desc(t.createdAt),desc(t.id)).limit(query.pageSize).offset((page-1)*query.pageSize);
 const counts=await db.select({source:t.source,total:sql<number>`count(*)::int`,unread:sql<number>`count(*) filter(where ${t.status}='new')::int`}).from(t).groupBy(t.source);
 return {items:items.map(i=>({...i,code:code(i)})),total,page,pageCount,pageSize:query.pageSize,counts,replyFrom:inboxReplyAddress()};
}
async function eligibleStaff(tx:Pick<typeof db,"select">,id:string){
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id));if(!user||!accountIsAvailable(user)||!user.mfaEnabled)return null;
 const roles=await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,id)),access=await accessFor(id,["reader",...roles.map(r=>r.role)] as Role[],tx);
 return access.permissions.has("inbox.view")?{id:user.id,name:user.name,email:user.email}:null;
}
export async function inboxStaff(){const ids=await db.select({id:schema.users.id}).from(schema.users).where(eq(schema.users.mfaEnabled,true));const all=[];for(const {id} of ids){const user=await eligibleStaff(db,id);if(user)all.push(user);}return all.sort((a,b)=>a.name.localeCompare(b.name));}

function fileLink(u:AuthUser,thread:Thread){const expires=Math.floor(Date.now()/1000)+300;const value=[u.id,u.sessionId,thread.id,thread.attachmentId,expires].join(":");return `/api/v1/admin/inbox/${thread.id}/attachment?expires=${expires}&signature=${signValue("inbox-file",value)}`;}
export async function inboxDetail(u:AuthUser,id:string,before?:string){
 const [t]=await db.select().from(schema.inboxThreads).where(eq(schema.inboxThreads.id,id));if(!t)throw notFound("Message not found.");
 const entries=await db.select({id:schema.inboxEntries.id,kind:schema.inboxEntries.kind,body:schema.inboxEntries.body,actorName:schema.inboxEntries.actorName,createdAt:schema.inboxEntries.createdAt,fromAddress:schema.inboxEntries.fromAddress,delivery:schema.inboxEntries.deliveryState}).from(schema.inboxEntries).where(and(eq(schema.inboxEntries.threadId,id),before?sql`(${schema.inboxEntries.createdAt} < (select created_at from inbox_entries where id=${before}::uuid and thread_id=${id}::uuid) or (${schema.inboxEntries.createdAt}=(select created_at from inbox_entries where id=${before}::uuid and thread_id=${id}::uuid) and ${schema.inboxEntries.id}<${before}::uuid))`:undefined)).orderBy(desc(schema.inboxEntries.createdAt),desc(schema.inboxEntries.id)).limit(51);
 const [file]=t.attachmentId?await db.select().from(schema.privateFiles).where(eq(schema.privateFiles.id,t.attachmentId)):[];

 const [assigned]=t.assignedTo?await db.select({name:schema.users.name}).from(schema.users).where(eq(schema.users.id,t.assignedTo)):[];
 const blocks=await db.select({kind:schema.inboxBlocks.kind}).from(schema.inboxBlocks).where(and(eq(schema.inboxBlocks.threadId,id),eq(schema.inboxBlocks.active,true)));
 let linkedItem:{title:string;url:string;manageUrl:string|null}|null=null;
 if(typeof t.fields.itemUrl==="string"){
  const url=new URL(t.fields.itemUrl.trim()),match=url.pathname.match(/^\/(articles|reports|research)\/([^/]+)\/?$/);
  if(match){const [p]=await db.select().from(schema.posts).where(and(eq(schema.posts.slug,decodeURIComponent(match[2])),eq(schema.posts.status,"published"),isNull(schema.posts.purgedAt),researchPublicSql(),or(isNull(schema.posts.publishedAt),lte(schema.posts.publishedAt,new Date()))));
   if(p){const family=postFamily({...p,...p.live});linkedItem={title:p.live?.title||p.title,url:`/${family}/${p.slug}`,manageUrl:u.permissions.has(`${family}.view_all`)?`/admin/${family}/published/${p.id}`:null};}}
 }
 return {id:t.id,code:code(t),source:t.source,pageUrl:t.pageUrl,name:t.name,email:t.email,subject:t.subject,fields:t.fields,placementLabels:Object.fromEntries(AD_SLOTS.map(s=>[s.key,s.name])),status:t.status,assignedTo:t.assignedTo,assignedName:assigned?.name||null,createdAt:t.createdAt,updatedAt:t.updatedAt,version:t.version,...presentInboxContext(u,t,await inboxContextCutoff()),privacyVersion:t.privacyVersion,termsVersion:t.termsVersion,canViewIp:u.permissions.has('users.view_ip'),acknowledgement:t.acknowledgementState,blocked:blocks.map(b=>b.kind),linkedItem,
  replyFrom:inboxReplyAddress(),replyAvailable:mailConfigured()&&!!inboxReplyAddress(),
  attachment:file&&!file.deletedAt?{name:file.originalName,mime:file.mime,bytes:file.bytes,status:file.status,error:file.rejectionReason,url:file.status==="ready"?fileLink(u,t):null}:null,
  entries:entries.slice(0,50).map(e=>({id:e.id,kind:e.kind,body:e.body,actorName:e.actorName,createdAt:e.createdAt,fromAddress:e.fromAddress,delivery:e.delivery})),nextBefore:entries.length>50?entries[49].id:null};
}
export const InboxAction=z.discriminatedUnion("action",[
 z.object({action:z.literal("status"),version:z.number().int().positive(),status:z.enum(["open","closed","spam"]),reason:single(5,500)}).strict(),
 z.object({action:z.literal("assign"),version:z.number().int().positive(),userId:z.uuid().nullable()}).strict(),
 z.object({action:z.literal("note"),version:z.number().int().positive(),text:multi(5,5000),requestId:z.uuid()}).strict(),
 z.object({action:z.literal("reply"),version:z.number().int().positive(),text:multi(10,5000),requestId:z.uuid()}).strict(),
 z.object({action:z.literal("unblock"),version:z.number().int().positive(),reason:single(5,500)}).strict(),
]);
export async function changeInbox(req:Request,user:AuthUser,id:string,input:z.infer<typeof InboxAction>){
 let mailId:string|undefined;
 await db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,user,"inbox.manage");if(!u.permissions.has("inbox.view"))throw forbidden();
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('psf-inbox-intake'))`);
  const [t]=await tx.select().from(schema.inboxThreads).where(eq(schema.inboxThreads.id,id)).for("update");if(!t)throw notFound();
  if("requestId" in input){const [previous]=await tx.select().from(schema.inboxEntries).where(and(eq(schema.inboxEntries.threadId,id),eq(schema.inboxEntries.requestId,input.requestId)));if(previous){if(previous.actorId!==u.id||previous.kind!==input.action||previous.body!==input.text)throw conflict("This action was already used. Refresh the thread.");return;}}
  if(t.version!==input.version)throw conflict("This message changed in another tab. Reload it before saving; your draft will be kept.");
  let status=t.status,assignedTo=t.assignedTo,body="";
  if(input.action==="status"){
   if(t.status===input.status)throw conflict("The message already has this status. Refresh the thread.");
   status=input.status;body=`${t.status} → ${status}: ${input.reason}`;
   if(status==="spam")for(const [kind,value] of [["email",t.emailHash],["ip",t.ipHash]])if(value)await tx.insert(schema.inboxBlocks).values({threadId:id,kind:kind!,hash:value}).onConflictDoUpdate({target:[schema.inboxBlocks.threadId,schema.inboxBlocks.kind],set:{active:true}});
  }else if(input.action==="assign"){
   if(input.userId&&!await eligibleStaff(tx,input.userId))throw bad("Choose an active staff member with Inbox access and two-factor authentication.","userId");
   if(t.assignedTo===input.userId)throw conflict("That assignment is already saved. Refresh the thread.");
   assignedTo=input.userId;body=input.userId?"Assigned to "+(await eligibleStaff(tx,input.userId))!.name:"Assignment removed";
   if(input.userId&&input.userId!==u.id)await notify(tx,{userId:input.userId,kind:"inbox_assigned",category:"inbox",title:"Enquiry assigned to you",body:`${code(t)} · ${labels[t.source as Source]}`,href:"/admin/inbox/"+id,permission:"inbox.view",dedupeKey:`inbox-assign:${id}:${t.version+1}`});
  }else if(input.action==="unblock"){
   const changed=await tx.update(schema.inboxBlocks).set({active:false}).where(and(eq(schema.inboxBlocks.threadId,id),eq(schema.inboxBlocks.active,true))).returning({id:schema.inboxBlocks.id});if(!changed.length)throw conflict("These blocks have already been cleared.");
   body="Cleared the email/network blocks created by this message: "+input.reason;
  }else{
   body=input.text;
   if(input.action==="reply"){
    if(t.status==="spam"||t.status==="closed")throw conflict("Reopen this message before replying.");
    const fromAddress=inboxReplyAddress();if(!fromAddress||!mailConfigured())throw new HttpError(503,"email_unavailable","A verified sender and email provider must be configured before replies can be sent.");
    const [mail]=await tx.insert(schema.emailOutbox).values({to:t.email,kind:"inbox_reply",subject:`PSF · ${code(t)} · ${t.subject}`,body:input.text,fromAddress,replyToAddress:fromAddress}).returning({id:schema.emailOutbox.id});mailId=mail.id;status=t.status==="new"?"open":t.status;
   }
  }
  await tx.insert(schema.inboxEntries).values({threadId:id,kind:input.action==="assign"?"assignment":input.action,body,actorId:u.id,actorName:u.name,mailId,deliveryState:mailId?"queued":null,threadVersion:t.version+1,fromAddress:mailId?inboxReplyAddress():null,requestId:"requestId" in input?input.requestId:null});
  await tx.update(schema.inboxThreads).set({status,assignedTo,version:t.version+1,updatedAt:new Date()}).where(eq(schema.inboxThreads.id,id));
  await audit(req,u,"inbox."+input.action,{type:"inbox",id},{status:t.status,assignedTo:t.assignedTo,version:t.version},{status,assignedTo,version:t.version+1,...input.action==="status"||input.action==="unblock"?{reason:input.reason}:{}},tx);
 });
 if(mailId)await deliverQueuedEmail(mailId);
 return inboxDetail(user,id);
}
export async function inboxAttachment(req:Request,user:AuthUser,id:string){
 const q=z.object({expires:z.coerce.number().int().positive(),signature:z.string().regex(/^[A-Za-z0-9_-]{32}$/)}).strict().parse(Object.fromEntries(new URL(req.url).searchParams));
 return db.transaction(async tx=>{
  const u=await lockRoleManagement(tx,user,"inbox.view");
  const [thread]=await tx.select().from(schema.inboxThreads).where(eq(schema.inboxThreads.id,id));if(!thread?.attachmentId)throw notFound();
  const value=[u.id,u.sessionId,thread.id,thread.attachmentId,q.expires].join(":"),now=Math.floor(Date.now()/1000);
  if(q.expires<now||q.expires>now+300||!safeEqual(q.signature,signValue("inbox-file",value)))throw forbidden("This attachment link expired. Refresh the message to open it again.");
  const [file]=await tx.select().from(schema.privateFiles).where(and(eq(schema.privateFiles.id,thread.attachmentId),eq(schema.privateFiles.purpose,"inbox_attachment"),isNull(schema.privateFiles.deletedAt)));
  if(!file)throw notFound();if(file.status!=="ready"||!file.storageKey)throw conflict("The attachment has not passed its security checks.");
  const bytes=await fs.readFile(path.join(MEDIA_DIR,file.storageKey)).catch(()=>null);if(!bytes)throw notFound();
  await audit(req,u,"inbox.attachment_read",{type:"inbox",id},undefined,{fileId:file.id},tx);
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":file.mime,"Content-Length":String(bytes.length),"Content-Disposition":`attachment; filename="supporting-document${path.extname(file.originalName).replace(/[^.a-z0-9]/gi,"")}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox; default-src 'none'","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"}});
 });
}
export async function publicFormOptions(){
 const [active,research]=await Promise.all([db.select({key:schema.adSlots.key}).from(schema.adSlots).where(eq(schema.adSlots.active,true)),researchEnabled()]);
 return {placements:AD_SLOTS.filter(s=>active.some(a=>a.key===s.key)).map(s=>!research&&s.key==='home_sponsor_carousel'?{...s,location:'Home, below the editorial sections'}:s),reasons:CONTACT_REASONS.filter(reason=>research||reason!=='Research and peer review')};
}
