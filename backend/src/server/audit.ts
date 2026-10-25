import { eq, or } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { securityContext } from "./security-context";

type Actor = { id: string; email: string } | null;
export type AuditExecutor = Pick<typeof db,"insert"|"select">;
export type AuditInput = Omit<typeof schema.auditLog.$inferInsert,"id">;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET=/(?:password|secret|token|authorization|cookie|otp|recovery.?codes?|backup.?codes?|challenge|receipt|linkNonce|requestHash|credential|api.?key|private.?key)/i;
/** Defensive projection for both new metadata and legacy records. Never rewrite old audit rows. */
export function safeAuditDetails(value:unknown):unknown {
 let budget=24_000,nodes=2000;const seen=new WeakSet<object>();
 function visit(v:unknown,depth:number):unknown {
  if(--nodes<0)return '[truncated]';
  if(v==null||typeof v==='boolean'||typeof v==='number')return v??null;
  if(v instanceof Date)return v.toISOString();
  if(typeof v==='string'){const text=v.slice(0,Math.max(0,Math.min(4000,budget))).replace(/\bBearer\s+\S+/gi,'Bearer [redacted]').replace(/([?&](?:token|key|code|secret|challenge|signature)=)[^&#\s]*/gi,'$1[redacted]');budget-=text.length;return text+(text.length<v.length?'…':'');}
  if(typeof v!=='object')return null;
  if(depth>=7||budget<=0)return '[truncated]';
  if(seen.has(v))return '[circular]';seen.add(v);
  if(Array.isArray(v))return v.slice(0,100).map(x=>visit(x,depth+1));
  const out:Record<string,unknown>={};for(const [key,x]of Object.entries(v).slice(0,100)){if(['__proto__','constructor','prototype'].includes(key))continue;out[key.slice(0,120)]=SECRET.test(key)&&!(key==='passwordMinLength'&&typeof x==='number')?'[redacted]':visit(x,depth+1);}return out;
 }
 return visit(value,0);
}
function labelFrom(values:AuditInput){for(const v of [values.after,values.before])if(v&&typeof v==='object'&&!Array.isArray(v)){const r=v as Record<string,unknown>;for(const key of ['title','headline','name','label'])if(typeof r[key]==='string')return (r[key] as string).slice(0,300);}return null;}
async function targetLabel(v:AuditInput,executor:AuditExecutor){
 if(v.targetLabel)return v.targetLabel.slice(0,300);const found=labelFrom(v);if(found)return found;
 if(!v.targetId||!v.targetType)return null;const id=v.targetId;
 if(v.targetType==='post'){const [r]=await executor.select({label:schema.posts.title}).from(schema.posts).where(UUID.test(id)?or(eq(schema.posts.id,id),eq(schema.posts.slug,id)):eq(schema.posts.slug,id)).limit(1);return r?.label?.slice(0,300)||null;}
 if(!UUID.test(id))return null;
 switch(v.targetType){
  case 'user':{const [r]=await executor.select({label:schema.users.name}).from(schema.users).where(eq(schema.users.id,id));return r?.label||null;}
  case 'submission':{const [r]=await executor.select({label:schema.submissions.title}).from(schema.submissions).where(eq(schema.submissions.id,id));return r?.label?.slice(0,300)||null;}
  case 'role':{const [r]=await executor.select({label:schema.platformRoles.name}).from(schema.platformRoles).where(eq(schema.platformRoles.id,id));return r?.label||null;}
  case 'newsroom':{const [r]=await executor.select({label:schema.newsroomPosts.headline}).from(schema.newsroomPosts).where(eq(schema.newsroomPosts.id,id));return r?.label?.slice(0,300)||null;}
  case 'ad_campaign':{const [r]=await executor.select({label:schema.adCampaigns.name}).from(schema.adCampaigns).where(eq(schema.adCampaigns.id,id));return r?.label||null;}
  case 'inbox':{const [r]=await executor.select({label:schema.inboxThreads.subject}).from(schema.inboxThreads).where(eq(schema.inboxThreads.id,id));return r?.label?.slice(0,300)||null;}
  case 'id_card':{const [r]=await executor.select({label:schema.idCards.cardId}).from(schema.idCards).where(eq(schema.idCards.id,id));return r?.label||null;}
  case 'media':{const [r]=await executor.select({label:schema.media.originalName}).from(schema.media).where(eq(schema.media.id,id));return r?.label?.slice(0,300)||null;}
  case 'category':{const [r]=await executor.select({label:schema.taxonomyCategories.name}).from(schema.taxonomyCategories).where(eq(schema.taxonomyCategories.id,id));return r?.label||null;}
  case 'tag':{const [r]=await executor.select({label:schema.taxonomyTags.name}).from(schema.taxonomyTags).where(eq(schema.taxonomyTags.id,id));return r?.label||null;}
  case 'application':{const [r]=await executor.select({label:schema.users.name}).from(schema.contributorApplications).innerJoin(schema.users,eq(schema.users.id,schema.contributorApplications.userId)).where(eq(schema.contributorApplications.id,id));return r?.label||null;}
  default:return null;
 }
}
/** Capture the actor's roles and request context now, in the same transaction as the action. */
export async function auditValues(req:Request|null,values:AuditInput,executor:AuditExecutor=db):Promise<AuditInput>{
 const internal=!!req&&(new URL(req.url).hostname==='internal'||new URL(req.url).hostname.endsWith('.internal')||new URL(req.url).pathname.startsWith('/internal/'));
 const context=req&&!internal?await securityContext(req):null;
 let actorName:string|null=null,actorRoles:{key:string;name:string}[]=[];
 if(values.actorId){
  const [user]=await executor.select({name:schema.users.name}).from(schema.users).where(eq(schema.users.id,values.actorId));actorName=user?.name||null;
  const roles=await executor.select({key:schema.platformRoles.key,name:schema.platformRoles.name}).from(schema.platformRoleGrants).innerJoin(schema.platformRoles,eq(schema.platformRoles.id,schema.platformRoleGrants.roleId)).where(eq(schema.platformRoleGrants.userId,values.actorId));
  const legacy=await executor.select({key:schema.userRoles.role}).from(schema.userRoles).where(eq(schema.userRoles.userId,values.actorId));
  actorRoles=[...roles,...legacy.filter(r=>!roles.some(t=>t.key===r.key)).map(r=>({key:r.key,name:r.key.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}))];
  if(!actorRoles.length&&user)actorRoles=[{key:'reader',name:'Reader'}];
 }
 return {...values,actorName:values.actorName??actorName,actorType:values.actorType??(values.actorId?'user':req&&!internal?'visitor':'system'),actorRoles:values.actorRoles??actorRoles,targetLabel:await targetLabel(values,executor),
  url:req?new URL(req.url).pathname.slice(0,500):null,method:req?.method||null,
  result:values.result??(/(?:failed|denied|blocked|locked)$/.test(values.action)?'failed':'success'),
  ip:context?.ip??null,userAgent:context?.userAgent??null,country:context?.country??null,city:context?.city??null,browser:context?.browser??null,os:context?.os??null,device:context?.device??null,
  before:safeAuditDetails(values.before),after:safeAuditDetails(values.after)};
}
export async function appendAudit(req:Request|null,values:AuditInput,executor:AuditExecutor=db){await executor.insert(schema.auditLog).values(await auditValues(req,values,executor));}
/** Append-only record of staff and security-relevant actions. */
export async function audit(req:Request,actor:Actor,action:string,target?:{type:string;id:string},before?:unknown,after?:unknown,executor:AuditExecutor=db){
 await appendAudit(req,{actorId:actor?.id??null,actorEmail:actor?.email??null,action,targetType:target?.type,targetId:target?.id,before,after},executor);
}
