import {isCurrentAuthoring} from '../../../shared/authoring-rules';
import {requireResearchEnabled,researchEnabled} from './research-module';
import {createHash} from "node:crypto";
import {and,asc,desc,eq,ilike,inArray,ne,notInArray,or,sql} from "drizzle-orm";
import {z} from "zod";
import {db,schema} from "@/db/client";
import {accessFor} from "./access";
import {accountIsAvailable} from "./account-state";
import {audit} from "./audit";
import {bad,conflict,forbidden,notFound} from "./http";
import {notify} from "./notifications";
import {lockRoleManagement} from "./role-management";
import {canReadAll,contentFamily,PEER_REVIEWED} from "./submission-access";
import {snapshotMetadata} from "./submission-document";
import type {Role} from "./permissions";
import type {AuthUser} from "./session";
type Tx=Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader=Pick<typeof db,"select">;
type Sub=typeof schema.submissions.$inferSelect;
const stable=(value:unknown):string=>JSON.stringify(value,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const editable=(s:Sub)=>["draft","revisions_requested","returned_formatting","minor_edits"].includes(s.status)&&!s.publishedPostId;
const managed=(s:Pick<Sub,"details">)=>isCurrentAuthoring(s.details);
const supported=(s:Sub)=>!PEER_REVIEWED.has(s.type)||managed(s);
const canAuthor=(u:{permissions:Set<unknown>},s:Sub)=>u.permissions.has(contentFamily(s.type)+".submit");
const authorLimit=(s:Sub)=>PEER_REVIEWED.has(s.type)&&managed(s)?6:4;
const contributor=(u:{permissions:Set<unknown>})=>["articles.submit","reports.submit","research.submit"].some(p=>u.permissions.has(p));
async function eligible(id:string,tx:Reader,type?:string){
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id));
 if(!user||!accountIsAvailable(user)||!user.emailVerifiedAt)return null;
 const roles=await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,id));
 const access=await accessFor(id,["reader",...roles.map(r=>r.role)] as Role[],tx);
 if(!contributor(access)||type&&PEER_REVIEWED.has(type)&&!access.permissions.has("research.submit"))return null;
 const [profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,id));
 return {id:user.id,name:user.name,email:user.email,institution:profile?.isPublic?profile.affiliation||"":"",...(profile?.isPublic&&profile.orcid?{orcid:profile.orcid}:{})};
}
export async function coauthorState(s:Sub,tx:Reader=db){
 const rows=await tx.select({r:schema.coauthorInvitations,name:schema.users.name}).from(schema.coauthorInvitations).innerJoin(schema.users,eq(schema.users.id,schema.coauthorInvitations.userId)).where(and(eq(schema.coauthorInvitations.submissionId,s.id),ne(schema.coauthorInvitations.status,"removed"))).orderBy(asc(schema.coauthorInvitations.position),asc(schema.coauthorInvitations.id));
 const [history]=rows.length?[{id:rows[0].r.id}]:await tx.select({id:schema.coauthorInvitations.id}).from(schema.coauthorInvitations).where(eq(schema.coauthorInvitations.submissionId,s.id)).limit(1);
 const resolved=await Promise.all(rows.map(async({r,name})=>({r,name,user:await eligible(r.userId,tx,s.type)})));
 const state=createHash("sha256").update(stable([s.type,managed(s),resolved.map(({r,user})=>[r.id,r.version,r.position,r.status,user?{id:user.id,name:user.name,institution:user.institution,orcid:user.orcid}:null])])).digest("hex");
 return {state,model:managed(s)?"add_and_notify" as const:"invitation" as const,limit:authorLimit(s),hasHistory:!!history,editable:editable(s),items:resolved.filter(x=>x.r.status!=="removed").map(({r,name,user})=>({id:r.id,userId:r.userId,name,institution:user?.institution||"",status:r.status,eligible:!!user,position:r.position,version:r.version,invitedAt:r.invitedAt,respondedAt:r.respondedAt})),accepted:resolved.filter(x=>x.r.status==="accepted"&&x.user).map(({r,user})=>({...user!,requestId:r.id,requestVersion:r.version,corresponding:false}))};
}
export async function coauthorPanel(u:AuthUser,id:string){
 const [s]=await db.select().from(schema.submissions).where(eq(schema.submissions.id,id));
 if(!s||!supported(s)||["deleted","removed_ban"].includes(s.status)||s.authorId!==u.id&&!(canReadAll(u,s.type)&&u.mfaEnabled&&(!PEER_REVIEWED.has(s.type)||u.permissions.has("research.see_identities"))))throw notFound();
 if(PEER_REVIEWED.has(s.type))await requireResearchEnabled();
 const {accepted,...state}=await coauthorState(s);return {...state,editable:state.editable&&s.authorId===u.id};
}
export async function coauthorCandidates(u:AuthUser,id:string,q:string){
 const [s]=await db.select().from(schema.submissions).where(eq(schema.submissions.id,id));
 if(!s||s.authorId!==u.id||!supported(s)||!editable(s))throw notFound();
 if(PEER_REVIEWED.has(s.type))await requireResearchEnabled();
 if(!canAuthor(u,s))throw forbidden();if(q.trim().length<2)return {items:[]};
 const query=q.trim().slice(0,80).replace(/[\%_]/g,"\\$&");
 const users=await db.select({id:schema.users.id}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(and(ne(schema.users.id,u.id),eq(schema.users.status,"active"),sql`${schema.users.emailVerifiedAt} is not null and (exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=${schema.users.id} and r.permissions && array['articles.submit','reports.submit','research.submit']::text[]) or exists(select 1 from user_roles ur where ur.user_id=${schema.users.id} and ur.role in ('contributor','editor','admin','super_admin')))`,or(ilike(schema.users.name,`%${query}%`),ilike(schema.profiles.slug,`%${query}%`)))).orderBy(asc(schema.users.name),asc(schema.users.id)).limit(15);
 const current=await coauthorState(s),existing=new Set(current.items.map(i=>i.userId));
 const found=await Promise.all(users.filter(x=>!existing.has(x.id)).map(x=>eligible(x.id,db,s.type)));
 return {items:found.filter(x=>!!x).slice(0,10).map(x=>({id:x!.id,name:x!.name,institution:x!.institution}))};
}
export const CoauthorInput=z.discriminatedUnion("action",[
 z.object({action:z.literal("invite"),state:z.string().length(64),userId:z.uuid()}).strict(),
 z.object({action:z.literal("add"),state:z.string().length(64),userId:z.uuid()}).strict(),
 z.object({action:z.literal("remove"),state:z.string().length(64),id:z.uuid()}).strict(),
 z.object({action:z.literal("reorder"),state:z.string().length(64),ids:z.array(z.uuid()).max(6)}).strict(),
]);
export async function manageCoauthors(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CoauthorInput>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"submission.own"),[s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
 if(!s||s.authorId!==u.id||!supported(s))throw notFound();if(!canAuthor(u,s))throw forbidden("Your contributor access changed.");if(PEER_REVIEWED.has(s.type))await requireResearchEnabled(tx);if(!editable(s))throw conflict("Co-authors can only be changed in an unpublished draft or when changes have been requested.");
 const current=await coauthorState(s,tx);if(current.state!==input.state)throw conflict("The co-author list changed. Reload it before continuing.");
 let target:string|undefined,kind:string;
 if(input.action==="invite"||input.action==="add"){
  if(managed(s)!==(input.action==="add"))throw bad(managed(s)?"Use Add co-author for this manuscript.":"This manuscript retains its co-author invitation process.");
  if(current.items.length>=authorLimit(s))throw bad("You can include up to "+authorLimit(s)+" co-authors.");if(input.userId===u.id)throw bad("You are already the primary author.");
  const recipient=await eligible(input.userId,tx,s.type);if(!recipient)throw bad("Choose an active, approved contributor.");
  if(current.items.some(i=>i.userId===input.userId))throw conflict("This contributor is already on the co-author list.");
  const [prior]=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.submissionId,id),eq(schema.coauthorInvitations.userId,input.userId)));
  const values={position:Math.max(0,...current.items.map(i=>i.position))+1,status:managed(s)?"accepted" as const:"pending" as const,invitedAt:new Date(),respondedAt:null,updatedAt:new Date()};
  const [row]=prior?await tx.update(schema.coauthorInvitations).set({...values,version:prior.version+1}).where(eq(schema.coauthorInvitations.id,prior.id)).returning():await tx.insert(schema.coauthorInvitations).values({...values,submissionId:id,userId:recipient.id}).returning();
  target=row.id;kind=managed(s)?"coauthor_added":"coauthor_invited";
  await notify(tx,{userId:recipient.id,kind,template:{key:managed(s)?"coauthor_added":"coauthor_request",variables:{authorName:u.name,title:s.title,itemTitle:s.title}},category:"coauthors",title:managed(s)?`${u.name} added you as a co-author`:`${u.name} invited you to co-author`,body:managed(s)?`You have been listed as a co-author of “${s.title}”. The primary author manages the manuscript. Contact them or the editorial team if this attribution is incorrect.`:`Review the draft and decide whether to be listed as a co-author of “${s.title}”.`,href:`/portal/coauthors/${row.id}`,permission:"submission.own",dedupeKey:`coauthor:${row.id}:${row.version}:invited`});
 }else if(input.action==="remove"){
  const row=current.items.find(i=>i.id===input.id);if(!row)throw notFound();target=row.id;kind="coauthor_removed";
  await tx.update(schema.coauthorInvitations).set({status:"removed",version:row.version+1,updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,row.id));
  await notify(tx,{userId:row.userId,kind,category:"coauthors",template:{key:managed(s)?"coauthor_removed":"coauthor_request"},title:managed(s)?"Removed from a co-author list":"Co-author invitation removed",body:`You are no longer included as a co-author of “${s.title}”.`,href:"/portal/coauthors",permission:"submission.own",dedupeKey:`coauthor:${row.id}:${row.version+1}:removed`});
 }else{
  if(new Set(input.ids).size!==input.ids.length||input.ids.length!==current.items.length||input.ids.some(id=>!current.items.some(i=>i.id===id)))throw bad("Include each current co-author exactly once.");
  for(const [i,id] of input.ids.entries())await tx.update(schema.coauthorInvitations).set({position:i+1,version:sql`${schema.coauthorInvitations.version}+1`,updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,id));kind="coauthors_reordered";
 }
 await audit(req,u,"submission."+kind,{type:"submission",id},{order:current.items.map(i=>i.id)},{invitationId:target,order:input.action==="reorder"?input.ids:undefined},tx);
 await tx.insert(schema.submissionEvents).values({submissionId:id,actorId:u.id,kind,note:input.action==="add"?"The primary author added a registered co-author and queued a notification; no acceptance response was recorded.":input.action==="invite"?"A co-author invitation was sent.":input.action==="remove"?"A co-author was removed from the draft.":"The co-author order changed."});
 const {accepted,...state}=await coauthorState(s,tx);return state;
});}
export async function incomingCoauthors(u:AuthUser,tx:Reader=db){
 if(!contributor(u))return [];
 const enabled=await researchEnabled(tx);
 const rows=await tx.select({r:schema.coauthorInvitations,s:schema.submissions,author:schema.users.name,authorStatus:schema.users.status}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.userId,u.id),ne(schema.coauthorInvitations.status,"removed"),inArray(schema.submissions.status,["draft","revisions_requested","returned_formatting","minor_edits","submitted","desk_review","in_review","editor_decision","awaiting_approval","approved","published","rejected","withdrawn"]),eq(schema.users.status,"active"))).orderBy(desc(schema.coauthorInvitations.updatedAt));
 const received=rows.filter(({s})=>supported(s)&&(!PEER_REVIEWED.has(s.type)||enabled)).map(({r,s,author})=>({direction:"received" as const,href:"/portal/coauthors/"+r.id,model:managed(s)?"add_and_notify":"invitation",id:r.id,title:s.title,code:s.code,type:s.type,author,withNames:[] as string[],status:r.status,version:r.version,editable:!managed(s)&&editable(s),invitedAt:r.invitedAt}));
 // Work you submitted and listed co-authors on also belongs here, so the list shows both directions.
 const sent=await tx.select({r:schema.coauthorInvitations,s:schema.submissions,name:schema.users.name}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.coauthorInvitations.userId)).where(and(eq(schema.submissions.authorId,u.id),ne(schema.coauthorInvitations.status,"removed"),notInArray(schema.submissions.status,["deleted","removed_ban"]))).orderBy(desc(schema.coauthorInvitations.updatedAt));
 const grouped=new Map<string,{s:Sub;names:string[];at:Date;status:string;id:string}>();
 for(const {r,s,name} of sent){if(!supported(s)||PEER_REVIEWED.has(s.type)&&!enabled)continue;const g=grouped.get(s.id);if(g){g.names.push(name);if(r.invitedAt>g.at)g.at=r.invitedAt;}else grouped.set(s.id,{s,names:[name],at:r.invitedAt,status:r.status,id:r.id});}
 const outgoing=[...grouped.values()].map(({s,names,at,status,id})=>({direction:"sent" as const,href:"/portal/"+contentFamily(s.type)+"/"+s.id,model:managed(s)?"add_and_notify":"invitation",id:"sent-"+s.id+"-"+id,title:s.title,code:s.code,type:s.type,author:u.name,withNames:names,status,version:1,editable:false,invitedAt:at}));
 return [...received,...outgoing].sort((a,b)=>+new Date(b.invitedAt)-+new Date(a.invitedAt));
}
export async function coauthorRequest(u:AuthUser,id:string,tx:Reader=db){
 if(!contributor(u))throw notFound();
 const [row]=await tx.select({r:schema.coauthorInvitations,s:schema.submissions,author:schema.users.name,authorStatus:schema.users.status}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.id,id),eq(schema.coauthorInvitations.userId,u.id),ne(schema.coauthorInvitations.status,"removed")));
 if(!row||!supported(row.s)||["deleted","removed_ban"].includes(row.s.status)||row.authorStatus!=="active")throw notFound();
 if(PEER_REVIEWED.has(row.s.type))await requireResearchEnabled(tx);
 const {s,r,author}=row,[v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
 // Only the manuscript is shared: never the editor's note, review feedback, files for identity verification or staff timeline.
 return {model:managed(s)?"add_and_notify" as const:"invitation" as const,publishedPostId:s.status==="published"&&r.status==="accepted"?s.publishedPostId:null,id:r.id,version:r.version,status:r.status,editable:!managed(s)&&editable(s),submissionId:s.id,editRevision:s.editRevision,title:s.title,abstract:s.abstract,type:s.type,code:s.code,author,body:v?.body||"",doc:v?.doc||null,reportFileId:contentFamily(s.type)==="reports"?s.details.reportFileId:null};
}
export const CoauthorResponse=z.object({action:z.enum(["accept","decline"]),version:z.number().int().positive(),editRevision:z.number().int().positive()}).strict();
export async function respondCoauthor(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CoauthorResponse>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"submission.own"),preview=await coauthorRequest(u,id,tx);
 const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,preview.submissionId)).for("update");
 const [row]=await tx.select().from(schema.coauthorInvitations).where(eq(schema.coauthorInvitations.id,id));
 if(!row||row.userId!==u.id||row.status==="removed")throw notFound();if(managed(s))throw conflict("This manuscript uses direct co-author attribution, not an invitation. Contact the primary author or editorial team about changes.");if(!editable(s))throw conflict("This manuscript is locked for review. Contact the editorial team if the byline needs a correction.");
 if(row.version!==input.version||s.editRevision!==input.editRevision)throw conflict("The invitation or draft changed. Read the current version before responding.");
 if(!await eligible(u.id,tx))throw forbidden("An active contributor account is required.");
 const status=input.action==="accept"?"accepted":"declined";if(row.status===status)return {status,version:row.version};
 await tx.update(schema.coauthorInvitations).set({status,version:row.version+1,respondedAt:new Date(),updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,id));
 await audit(req,u,"submission.coauthor_"+status,{type:"submission",id:s.id},{invitationId:id,status:row.status},{status,manuscriptVersion:s.currentVersion,editRevision:s.editRevision},tx);
 await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:u.id,kind:"coauthor_"+status,note:`${u.name} ${status} the co-author invitation.`});
 await notify(tx,{userId:s.authorId,kind:"coauthor_"+status,category:"coauthors",title:`${u.name} ${status} your co-author invitation`,body:`The co-author list for “${s.title}” has been updated.`,href:`/portal/${contentFamily(s.type)}/${s.id}/edit`,permission:"submission.own",dedupeKey:`coauthor:${id}:${row.version+1}:${status}`});
 return {status,version:row.version+1};
});}
/** Client metadata never grants an authenticated byline. Historical external research authors remain supported. */
export function checkManagedCoauthors(type:string,details:Record<string,unknown>,previous:Record<string,unknown>={},current=isCurrentAuthoring(previous)){
 const list=details.coauthors;
 if(PEER_REVIEWED.has(type)&&!current){if(Array.isArray(list)&&list.some(a=>a.userId||a.requestId||a.requestVersion))throw bad("Research co-authors must be entered using research author fields.","coauthors");return;}
 if(Array.isArray(list)&&list.length&&stable(list)!==stable(previous.coauthors||[]))throw bad("Use the registered co-author panel to manage this byline.","coauthors");
}
export async function freezeCoauthors(tx:Tx,req:Request,u:AuthUser,s:Sub,opts:{coauthorState?:string;removeUnaccepted?:boolean}){
 if(!supported(s))return;
 const state=await coauthorState(s,tx);
 if(state.items.length>authorLimit(s))throw conflict("This submission type permits up to "+authorLimit(s)+" co-authors. Update the list before submitting.","coauthors");
 if(state.hasHistory&&opts.coauthorState!==state.state)throw conflict("Review the current co-author list before submitting.","coauthors");
 const excluded=state.items.filter(i=>i.status!=="accepted"||!i.eligible);
 if(excluded.length&&!opts.removeUnaccepted)throw conflict(managed(s)?"Some co-authors are no longer eligible. Review and remove them before submitting.":"Some co-authors have not accepted or are no longer eligible. Confirm that they will be removed before submitting.","coauthors");
 if(!state.hasHistory&&Array.isArray(s.details.coauthors)&&s.details.coauthors.length)throw conflict("The saved byline has no authenticated co-author list. Review it before submitting.","coauthors");
 if(excluded.length){
  await tx.update(schema.coauthorInvitations).set({status:"removed",version:sql`${schema.coauthorInvitations.version}+1`,updatedAt:new Date()}).where(inArray(schema.coauthorInvitations.id,excluded.map(i=>i.id)));
  await audit(req,u,"submission.unaccepted_coauthors_removed",{type:"submission",id:s.id},undefined,{invitationIds:excluded.map(i=>i.id)},tx);
 }
 const coauthors=state.accepted.map(({id,...a})=>({...a,...managed(s)?{email:"",orcid:undefined}:{},userId:id}));
 if(stable(s.details.coauthors||[])===stable(coauthors))return;
 s.details={...s.details,coauthors};
 const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
 if(!v)throw conflict("Save the draft before submitting.");
 if(v.frozenAt){s.currentVersion++;await tx.insert(schema.submissionVersions).values({submissionId:s.id,version:s.currentVersion,body:v.body,doc:v.doc,coverNote:v.coverNote,metadata:snapshotMetadata(s)});}
 else await tx.update(schema.submissionVersions).set({metadata:snapshotMetadata(s)}).where(eq(schema.submissionVersions.id,v.id));
 await tx.update(schema.submissions).set({details:s.details,currentVersion:s.currentVersion}).where(eq(schema.submissions.id,s.id));
}

/** Publication rechecks registered attribution; legacy invitations also require the recipient’s recorded acceptance. */
export async function assertCoauthorConsent(tx:Reader,s:{id:string;type:string;details:Record<string,unknown>}){
 if(PEER_REVIEWED.has(s.type)&&!managed(s))return;
 const authors=Array.isArray(s.details.coauthors)?s.details.coauthors:[];
 for(const a of authors){
  if(!a.userId||!a.requestId)throw conflict("A co-author is missing authenticated attribution. Return this manuscript for revision.");
  const [row]=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.id,a.requestId),eq(schema.coauthorInvitations.submissionId,s.id),eq(schema.coauthorInvitations.userId,a.userId),eq(schema.coauthorInvitations.status,"accepted")));
  if(!row||!await eligible(a.userId,tx,s.type))throw conflict("A co-author is no longer eligible. Return the manuscript for revision before publishing.");
 }
}
