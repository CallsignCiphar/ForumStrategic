import {createHash} from "node:crypto";
import {and,asc,desc,eq,ilike,inArray,ne,or,sql} from "drizzle-orm";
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
const editable=(s:Sub)=>["draft","revisions_requested"].includes(s.status)&&!s.publishedPostId;
const contributor=(u:{permissions:Set<unknown>})=>["articles.submit","reports.submit","research.submit"].some(p=>u.permissions.has(p));
async function eligible(id:string,tx:Reader){
 const [user]=await tx.select().from(schema.users).where(eq(schema.users.id,id));
 if(!user||!accountIsAvailable(user)||!user.emailVerifiedAt)return null;
 const roles=await tx.select({role:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,id));
 if(!contributor(await accessFor(id,["reader",...roles.map(r=>r.role)] as Role[],tx)))return null;
 const [profile]=await tx.select().from(schema.profiles).where(eq(schema.profiles.userId,id));
 return {id:user.id,name:user.name,email:user.email,institution:profile?.isPublic?profile.affiliation||"":"",...(profile?.isPublic&&profile.orcid?{orcid:profile.orcid}:{})};
}
export async function coauthorState(s:Sub,tx:Reader=db){
 const rows=await tx.select({r:schema.coauthorInvitations,name:schema.users.name}).from(schema.coauthorInvitations).innerJoin(schema.users,eq(schema.users.id,schema.coauthorInvitations.userId)).where(and(eq(schema.coauthorInvitations.submissionId,s.id),ne(schema.coauthorInvitations.status,"removed"))).orderBy(asc(schema.coauthorInvitations.position),asc(schema.coauthorInvitations.id));
 const [history]=rows.length?[{id:rows[0].r.id}]:await tx.select({id:schema.coauthorInvitations.id}).from(schema.coauthorInvitations).where(eq(schema.coauthorInvitations.submissionId,s.id)).limit(1);
 const resolved=await Promise.all(rows.map(async({r,name})=>({r,name,user:await eligible(r.userId,tx)})));
 const state=createHash("sha256").update(stable(resolved.map(({r,user})=>[r.id,r.version,r.position,r.status,user]))).digest("hex");
 return {state,hasHistory:!!history,editable:editable(s),items:resolved.filter(x=>x.r.status!=="removed").map(({r,name,user})=>({id:r.id,userId:r.userId,name,institution:user?.institution||"",status:r.status,eligible:!!user,position:r.position,version:r.version,invitedAt:r.invitedAt,respondedAt:r.respondedAt})),accepted:resolved.filter(x=>x.r.status==="accepted"&&x.user).map(({r,user})=>({...user!,requestId:r.id,requestVersion:r.version,corresponding:false}))};
}
export async function coauthorPanel(u:AuthUser,id:string){
 const [s]=await db.select().from(schema.submissions).where(eq(schema.submissions.id,id));
 if(!s||PEER_REVIEWED.has(s.type)||["deleted","removed_ban"].includes(s.status)||s.authorId!==u.id&&!(canReadAll(u,s.type)&&u.mfaEnabled))throw notFound();
 const {accepted,...state}=await coauthorState(s);return {...state,editable:state.editable&&s.authorId===u.id};
}
export async function coauthorCandidates(u:AuthUser,id:string,q:string){
 const [s]=await db.select().from(schema.submissions).where(eq(schema.submissions.id,id));
 if(!s||s.authorId!==u.id||PEER_REVIEWED.has(s.type)||!editable(s))throw notFound();
 if(!contributor(u))throw forbidden();if(q.trim().length<2)return {items:[]};
 const query=q.trim().slice(0,80).replace(/[\%_]/g,"\\$&");
 const users=await db.select({id:schema.users.id}).from(schema.users).leftJoin(schema.profiles,eq(schema.profiles.userId,schema.users.id)).where(and(ne(schema.users.id,u.id),eq(schema.users.status,"active"),sql`${schema.users.emailVerifiedAt} is not null and (exists(select 1 from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=${schema.users.id} and r.permissions && array['articles.submit','reports.submit','research.submit']::text[]) or exists(select 1 from user_roles ur where ur.user_id=${schema.users.id} and ur.role in ('contributor','editor','admin','super_admin')))`,or(ilike(schema.users.name,`%${query}%`),ilike(schema.profiles.slug,`%${query}%`)))).orderBy(asc(schema.users.name),asc(schema.users.id)).limit(15);
 const current=await coauthorState(s),existing=new Set(current.items.map(i=>i.userId));
 const found=await Promise.all(users.filter(x=>!existing.has(x.id)).map(x=>eligible(x.id,db)));
 return {items:found.filter(x=>!!x).slice(0,10).map(x=>({id:x!.id,name:x!.name,institution:x!.institution}))};
}
export const CoauthorInput=z.discriminatedUnion("action",[
 z.object({action:z.literal("invite"),state:z.string().length(64),userId:z.uuid()}).strict(),
 z.object({action:z.literal("remove"),state:z.string().length(64),id:z.uuid()}).strict(),
 z.object({action:z.literal("reorder"),state:z.string().length(64),ids:z.array(z.uuid()).max(4)}).strict(),
]);
export async function manageCoauthors(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CoauthorInput>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"submission.own"),[s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,id)).for("update");
 if(!s||s.authorId!==u.id||PEER_REVIEWED.has(s.type))throw notFound();if(!editable(s))throw conflict("Co-authors can only be changed in an unpublished draft or when changes have been requested.");
 const current=await coauthorState(s,tx);if(current.state!==input.state)throw conflict("The co-author list changed. Reload it before continuing.");
 let target:string|undefined,kind:string;
 if(input.action==="invite"){
  if(current.items.length>=4)throw bad("You can invite up to four co-authors.");if(input.userId===u.id)throw bad("You are already the primary author.");
  const recipient=await eligible(input.userId,tx);if(!recipient)throw bad("Choose an active, approved contributor.");
  if(current.items.some(i=>i.userId===input.userId))throw conflict("This contributor already has an invitation.");
  const [prior]=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.submissionId,id),eq(schema.coauthorInvitations.userId,input.userId)));
  const values={position:Math.max(0,...current.items.map(i=>i.position))+1,status:"pending" as const,invitedAt:new Date(),respondedAt:null,updatedAt:new Date()};
  const [row]=prior?await tx.update(schema.coauthorInvitations).set({...values,version:prior.version+1}).where(eq(schema.coauthorInvitations.id,prior.id)).returning():await tx.insert(schema.coauthorInvitations).values({...values,submissionId:id,userId:recipient.id}).returning();
  target=row.id;kind="coauthor_invited";
  await notify(tx,{userId:recipient.id,kind,template:{key:"coauthor_request",variables:{authorName:u.name,title:s.title,itemTitle:s.title}},category:"coauthors",title:`${u.name} invited you to co-author`,body:`Review the draft and decide whether to be listed as a co-author of “${s.title}”.`,href:`/portal/coauthors/${row.id}`,permission:"submission.own",dedupeKey:`coauthor:${row.id}:${row.version}:invited`});
 }else if(input.action==="remove"){
  const row=current.items.find(i=>i.id===input.id);if(!row)throw notFound();target=row.id;kind="coauthor_removed";
  await tx.update(schema.coauthorInvitations).set({status:"removed",version:row.version+1,updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,row.id));
  await notify(tx,{userId:row.userId,kind,category:"coauthors",title:"Co-author invitation removed",body:`You are no longer included as a co-author of “${s.title}”.`,href:"/portal/coauthors",permission:"submission.own",dedupeKey:`coauthor:${row.id}:${row.version+1}:removed`});
 }else{
  if(new Set(input.ids).size!==input.ids.length||input.ids.length!==current.items.length||input.ids.some(id=>!current.items.some(i=>i.id===id)))throw bad("Include each current co-author exactly once.");
  for(const [i,id] of input.ids.entries())await tx.update(schema.coauthorInvitations).set({position:i+1,version:sql`${schema.coauthorInvitations.version}+1`,updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,id));kind="coauthors_reordered";
 }
 await audit(req,u,"submission."+kind,{type:"submission",id},{order:current.items.map(i=>i.id)},{invitationId:target,order:input.action==="reorder"?input.ids:undefined},tx);
 await tx.insert(schema.submissionEvents).values({submissionId:id,actorId:u.id,kind,note:input.action==="invite"?"A co-author invitation was sent.":input.action==="remove"?"A co-author was removed from the draft.":"The co-author order changed."});
 const {accepted,...state}=await coauthorState(s,tx);return state;
});}
export async function incomingCoauthors(u:AuthUser,tx:Reader=db){
 if(!contributor(u))return [];
 const rows=await tx.select({r:schema.coauthorInvitations,s:schema.submissions,author:schema.users.name,authorStatus:schema.users.status}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.userId,u.id),ne(schema.coauthorInvitations.status,"removed"),inArray(schema.submissions.status,["draft","revisions_requested","submitted","desk_review","awaiting_approval","approved","published","rejected"]),eq(schema.users.status,"active"))).orderBy(desc(schema.coauthorInvitations.updatedAt));
 return rows.map(({r,s,author})=>({id:r.id,title:s.title,code:s.code,type:s.type,author,status:r.status,version:r.version,editable:editable(s),invitedAt:r.invitedAt}));
}
export async function coauthorRequest(u:AuthUser,id:string,tx:Reader=db){
 if(!contributor(u))throw notFound();
 const [row]=await tx.select({r:schema.coauthorInvitations,s:schema.submissions,author:schema.users.name,authorStatus:schema.users.status}).from(schema.coauthorInvitations).innerJoin(schema.submissions,eq(schema.submissions.id,schema.coauthorInvitations.submissionId)).innerJoin(schema.users,eq(schema.users.id,schema.submissions.authorId)).where(and(eq(schema.coauthorInvitations.id,id),eq(schema.coauthorInvitations.userId,u.id),ne(schema.coauthorInvitations.status,"removed")));
 if(!row||PEER_REVIEWED.has(row.s.type)||["deleted","removed_ban"].includes(row.s.status)||row.authorStatus!=="active")throw notFound();
 const {s,r,author}=row,[v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
 // Only the manuscript is shared: never the editor's note, review feedback, files for identity verification or staff timeline.
 return {publishedPostId:s.status==="published"&&r.status==="accepted"?s.publishedPostId:null,id:r.id,version:r.version,status:r.status,editable:editable(s),submissionId:s.id,editRevision:s.editRevision,title:s.title,abstract:s.abstract,type:s.type,code:s.code,author,body:v?.body||"",doc:v?.doc||null,reportFileId:contentFamily(s.type)==="reports"?s.details.reportFileId:null};
}
export const CoauthorResponse=z.object({action:z.enum(["accept","decline"]),version:z.number().int().positive(),editRevision:z.number().int().positive()}).strict();
export async function respondCoauthor(req:Request,actor:AuthUser,id:string,input:z.infer<typeof CoauthorResponse>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,"submission.own"),preview=await coauthorRequest(u,id,tx);
 const [s]=await tx.select().from(schema.submissions).where(eq(schema.submissions.id,preview.submissionId)).for("update");
 const [row]=await tx.select().from(schema.coauthorInvitations).where(eq(schema.coauthorInvitations.id,id));
 if(!row||row.userId!==u.id||row.status==="removed")throw notFound();if(!editable(s))throw conflict("This manuscript is locked for review. Contact the editorial team if the byline needs a correction.");
 if(row.version!==input.version||s.editRevision!==input.editRevision)throw conflict("The invitation or draft changed. Read the current version before responding.");
 if(!await eligible(u.id,tx))throw forbidden("An active contributor account is required.");
 const status=input.action==="accept"?"accepted":"declined";if(row.status===status)return {status,version:row.version};
 await tx.update(schema.coauthorInvitations).set({status,version:row.version+1,respondedAt:new Date(),updatedAt:new Date()}).where(eq(schema.coauthorInvitations.id,id));
 await audit(req,u,"submission.coauthor_"+status,{type:"submission",id:s.id},{invitationId:id,status:row.status},{status,manuscriptVersion:s.currentVersion,editRevision:s.editRevision},tx);
 await tx.insert(schema.submissionEvents).values({submissionId:s.id,actorId:u.id,kind:"coauthor_"+status,note:`${u.name} ${status} the co-author invitation.`});
 await notify(tx,{userId:s.authorId,kind:"coauthor_"+status,category:"coauthors",title:`${u.name} ${status} your co-author invitation`,body:`The co-author list for “${s.title}” has been updated.`,href:`/portal/${contentFamily(s.type)}/${s.id}/edit`,permission:"submission.own",dedupeKey:`coauthor:${id}:${row.version+1}:${status}`});
 return {status,version:row.version+1};
});}
/** API clients cannot create or rewrite authenticated article/report bylines. */
export function checkManagedCoauthors(type:string,details:Record<string,unknown>,previous:Record<string,unknown>={}){
 if(PEER_REVIEWED.has(type)){if(Array.isArray(details.coauthors)&&details.coauthors.some(a=>a.userId||a.requestId||a.requestVersion))throw bad("Research co-authors must be entered using research author fields.","coauthors");return;}
 const list=details.coauthors;
 if(Array.isArray(list)&&list.length&&stable(list)!==stable(previous.coauthors||[]))throw bad("Use co-author invitations to manage the article or report byline.","coauthors");
}
export async function freezeCoauthors(tx:Tx,req:Request,u:AuthUser,s:Sub,opts:{coauthorState?:string;removeUnaccepted?:boolean}){
 if(PEER_REVIEWED.has(s.type))return;
 const state=await coauthorState(s,tx);
 if(state.hasHistory&&opts.coauthorState!==state.state)throw conflict("Review the current co-author list before submitting.","coauthors");
 const excluded=state.items.filter(i=>i.status!=="accepted"||!i.eligible);
 if(excluded.length&&!opts.removeUnaccepted)throw conflict("Some co-authors have not accepted or are no longer eligible. Confirm that they will be removed before submitting.","coauthors");
 if(!state.hasHistory&&Array.isArray(s.details.coauthors)&&s.details.coauthors.length)throw conflict("The saved byline has no active consent. Restore co-author invitations before submitting.","coauthors");
 if(excluded.length){
  await tx.update(schema.coauthorInvitations).set({status:"removed",version:sql`${schema.coauthorInvitations.version}+1`,updatedAt:new Date()}).where(inArray(schema.coauthorInvitations.id,excluded.map(i=>i.id)));
  await audit(req,u,"submission.unaccepted_coauthors_removed",{type:"submission",id:s.id},undefined,{invitationIds:excluded.map(i=>i.id)},tx);
 }
 const coauthors=state.accepted.map(({id,...a})=>({...a,userId:id}));
 if(stable(s.details.coauthors||[])===stable(coauthors))return;
 s.details={...s.details,coauthors};
 const [v]=await tx.select().from(schema.submissionVersions).where(and(eq(schema.submissionVersions.submissionId,s.id),eq(schema.submissionVersions.version,s.currentVersion)));
 if(!v)throw conflict("Save the draft before submitting.");
 if(v.frozenAt){s.currentVersion++;await tx.insert(schema.submissionVersions).values({submissionId:s.id,version:s.currentVersion,body:v.body,doc:v.doc,coverNote:v.coverNote,metadata:snapshotMetadata(s)});}
 else await tx.update(schema.submissionVersions).set({metadata:snapshotMetadata(s)}).where(eq(schema.submissionVersions.id,v.id));
 await tx.update(schema.submissions).set({details:s.details,currentVersion:s.currentVersion}).where(eq(schema.submissions.id,s.id));
}

/** Publication cannot elevate fabricated draft identities into an approved byline. */
export async function assertCoauthorConsent(tx:Reader,s:{id:string;type:string;details:Record<string,unknown>}){
 if(PEER_REVIEWED.has(s.type))return;
 const authors=Array.isArray(s.details.coauthors)?s.details.coauthors:[];
 for(const a of authors){
  if(!a.userId||!a.requestId)throw conflict("A co-author is missing authenticated consent. Return this manuscript for revision.");
  const [row]=await tx.select().from(schema.coauthorInvitations).where(and(eq(schema.coauthorInvitations.id,a.requestId),eq(schema.coauthorInvitations.submissionId,s.id),eq(schema.coauthorInvitations.userId,a.userId),eq(schema.coauthorInvitations.status,"accepted")));
  if(!row||!await eligible(a.userId,tx))throw conflict("A co-author is no longer eligible. Return the manuscript for revision before publishing.");
 }
}
