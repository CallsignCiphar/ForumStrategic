import {randomUUID} from 'node:crypto';
import {and,asc,desc,eq,inArray,sql,type SQL} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import type {AuthUser} from './session';
import type {AccountTransaction as Tx} from './account-security';
import {lockRoleManagement} from './role-management';
import {targetUser} from './guard';
import {bad,conflict,forbidden,notFound} from './http';
import {audit} from './audit';
import {digest,roleOperation} from './role-assignments';
import {RANK} from './permissions';
import {notify,notifyStaff} from './notifications';
const s=schema,OPEN=['pending','in_review','waiting_owner'];
const text=z.string().trim().max(2000).refine(v=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v),'Use plain text.');
export const NewDeletionRequest=z.object({requestId:z.uuid(),reason:text.default(''),email:z.email(),acknowledged:z.literal(true)}).strict();
export const WithdrawDeletion=z.object({requestId:z.uuid(),version:z.number().int().positive(),action:z.literal('withdraw')}).strict();
export const ReviewDeletion=z.object({requestId:z.uuid(),version:z.number().int().positive(),action:z.enum(['in_review','waiting_owner','closed']),message:text.refine(v=>v.length>=10,'Write a response of at least 10 characters.')}).strict();
export const RequestQuery=z.object({state:z.enum(['open','all','pending','in_review','waiting_owner','closed','withdrawn']).default('open'),page:z.coerce.number().int().positive().max(100000).default(1)}).strict();
/** Same legacy/modern rank union as targetUser, used for task counts and queue pagination. */
export function manageableRequestUsers(actor:AuthUser,column:SQL){return sql`${column}<>${actor.id}::uuid and greatest(coalesce((select max(r.rank) from platform_role_grants g join platform_roles r on r.id=g.role_id where g.user_id=${column}),0),coalesce((select max(case ur.role::text ${sql.join(Object.entries(RANK).map(([r,n])=>sql`when ${r} then ${n}::int`),sql` `)} else 0 end) from user_roles ur where ur.user_id=${column}),0))<${actor.rank}`;}
async function reviewer(tx:Tx,actor:AuthUser){const u=await lockRoleManagement(tx,actor,'users.edit');if(!u.permissions.has('users.view'))throw forbidden();return u;}
async function detail(tx:Tx,id:string){
 const [row]=await tx.select().from(s.accountRequests).where(eq(s.accountRequests.id,id));if(!row)throw notFound();
 const events=await tx.select({id:s.accountRequestEvents.id,kind:s.accountRequestEvents.kind,message:s.accountRequestEvents.message,createdAt:s.accountRequestEvents.createdAt,byAccount:sql<boolean>`${s.accountRequestEvents.actorId}=${row.userId}::uuid`}).from(s.accountRequestEvents).where(eq(s.accountRequestEvents.requestId,id)).orderBy(asc(s.accountRequestEvents.createdAt),s.accountRequestEvents.id);
 return {...row,events};
}
export async function myRequests(actor:AuthUser){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),rows=await tx.select().from(s.accountRequests).where(eq(s.accountRequests.userId,u.id)).orderBy(desc(s.accountRequests.createdAt)).limit(10);
 const items=[];for(const row of rows)items.push(await detail(tx,row.id));return {items};
});}
export async function createDeletionRequest(req:Request,actor:AuthUser,input:z.infer<typeof NewDeletionRequest>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),[account]=await tx.select().from(s.users).where(eq(s.users.id,u.id));
 if(!account.emailVerifiedAt)throw forbidden('Verify your email before sending this request.');
 if(input.email.toLowerCase()!==account.email.toLowerCase())throw bad('Enter your current account email to confirm.','email');
 const [same]=await tx.select().from(s.accountRequests).where(eq(s.accountRequests.id,input.requestId));
 if(same){if(same.userId!==u.id)throw notFound();if(same.reason!==input.reason)throw conflict('This request was already submitted with different details.');return detail(tx,same.id);}
 const [open]=await tx.select().from(s.accountRequests).where(and(eq(s.accountRequests.userId,u.id),inArray(s.accountRequests.state,OPEN)));if(open)throw conflict('You already have an open deletion request. Review it in Account.');
 await tx.insert(s.accountRequests).values({id:input.requestId,userId:u.id,reason:input.reason});
 await tx.insert(s.accountRequestEvents).values({id:randomUUID(),requestId:input.requestId,actorId:u.id,kind:'requested',message:'Deletion requested. Account access and published work remain unchanged while PSF reviews the request.'});
 await audit(req,u,'user.deletion_requested',{type:'user',id:u.id},undefined,{caseId:input.requestId},tx);
 await notify(tx,{userId:u.id,kind:'account_deletion_requested',category:'account',title:'Account deletion request received',body:'PSF will review your request and respond in Account. This request does not itself remove your account or published work.',href:'/portal/account',dedupeKey:'deletion-request:'+input.requestId});
 await notifyStaff(tx,'users.edit',{kind:'account_deletion_review',category:'account',title:'Account deletion request needs review',body:'A new account deletion request is waiting in the protected account-request queue.',href:'/admin/users/requests',dedupeKey:'deletion-review:'+input.requestId,email:false});
 return detail(tx,input.requestId);
});}
export async function withdrawDeletion(req:Request,actor:AuthUser,id:string,input:z.infer<typeof WithdrawDeletion>){return db.transaction(async tx=>{
 const u=await lockRoleManagement(tx,actor,'account.self'),row=await detail(tx,id);if(row.userId!==u.id)throw notFound();
 const action='user.deletion_withdrawn',hash=digest({...input,id});const replay=await roleOperation(tx,u,input.requestId,hash,action,u.id);if(replay)return detail(tx,id);
 if(row.version!==input.version)throw conflict('Your request changed. Reload it before continuing.');if(!OPEN.includes(row.state))throw conflict('This request is already closed.');
 await tx.update(s.accountRequests).set({state:'withdrawn',version:row.version+1,updatedAt:new Date()}).where(eq(s.accountRequests.id,id));
 await tx.insert(s.accountRequestEvents).values({id:randomUUID(),requestId:id,actorId:u.id,kind:'withdrawn',message:'The account holder withdrew this request. No account data or publications were removed.'});
 await audit(req,u,action,{type:'user',id:u.id},undefined,{caseId:id,requestId:input.requestId,inputDigest:hash,result:{ok:true}},tx);
 await notify(tx,{userId:u.id,kind:'account_deletion_withdrawn',category:'account',title:'Deletion request withdrawn',body:'Your request has been withdrawn. Your account and published work remain unchanged.',href:'/portal/account',dedupeKey:'deletion-withdraw:'+id});
 return detail(tx,id);
});}
export async function deletionQueue(actor:AuthUser,input:z.infer<typeof RequestQuery>){return db.transaction(async tx=>{
 const u=await reviewer(tx,actor),where=and(manageableRequestUsers(u,sql`${s.accountRequests.userId}`),input.state==='all'?undefined:input.state==='open'?inArray(s.accountRequests.state,OPEN):eq(s.accountRequests.state,input.state));
 const [{total}]=await tx.select({total:sql<number>`count(*)::int`}).from(s.accountRequests).where(where),pageCount=Math.max(1,Math.ceil(total/25)),page=Math.min(pageCount,input.page);
 const items=await tx.select({id:s.accountRequests.id,userId:s.accountRequests.userId,name:s.users.name,email:s.users.email,state:s.accountRequests.state,createdAt:s.accountRequests.createdAt,updatedAt:s.accountRequests.updatedAt}).from(s.accountRequests).innerJoin(s.users,eq(s.users.id,s.accountRequests.userId)).where(where).orderBy(desc(s.accountRequests.createdAt),s.accountRequests.id).limit(25).offset((page-1)*25);
 return {items,page,pageCount,total};
});}
export async function deletionReview(actor:AuthUser,id:string){return db.transaction(async tx=>{
 const u=await reviewer(tx,actor),row=await detail(tx,id),{user}=await targetUser(u,row.userId,false,tx);
 return {item:row,user:{id:user.id,name:user.name,email:user.email},erasureEnabled:false};
});}
export async function reviewDeletion(req:Request,actor:AuthUser,id:string,input:z.infer<typeof ReviewDeletion>){return db.transaction(async tx=>{
 const u=await reviewer(tx,actor),row=await detail(tx,id);await targetUser(u,row.userId,false,tx);
 const action='user.deletion_reviewed',hash=digest({...input,id});const replay=await roleOperation(tx,u,input.requestId,hash,action,row.userId);if(replay)return detail(tx,id);
 if(row.version!==input.version)throw conflict('This request changed. Reload it before sending a response.');if(!OPEN.includes(row.state))throw conflict('This request is closed.');
 await tx.update(s.accountRequests).set({state:input.action,version:row.version+1,updatedAt:new Date()}).where(eq(s.accountRequests.id,id));
 await tx.insert(s.accountRequestEvents).values({id:randomUUID(),requestId:id,actorId:u.id,kind:input.action,message:input.message});
 await audit(req,u,action,{type:'user',id:row.userId},{state:row.state},{state:input.action,caseId:id,requestId:input.requestId,inputDigest:hash,result:{ok:true},message:input.message},tx);
 await notify(tx,{userId:row.userId,kind:'account_deletion_response',category:'account',title:'An update on your account deletion request',body:input.message+'\n\n'+(input.action==='closed'?'This request is closed. Closing the request does not delete your account.':'Your account and published work remain unchanged during review.'),href:'/portal/account',dedupeKey:'deletion-response:'+id+':'+(row.version+1)});
 return detail(tx,id);
});}
