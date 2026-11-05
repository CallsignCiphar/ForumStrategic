import {and,desc,eq,gt,isNull,ne} from 'drizzle-orm';
import {isIP} from 'node:net';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {audit} from '@/server/audit';
import {body,notFound,ok} from '@/server/http';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {lockAccount} from '@/server/account-security';
import {describeClient} from '@/server/security-context';
import {geographyForIp} from '@/server/geoip';
/** Own devices remain available during mandatory authenticator setup. */
export const GET=api(async req=>{
 const u=await requireUser(req);
 const sessions=await db.transaction(async tx=>{
  await lockAccount(tx,u);
  const rows=await tx.select({id:schema.sessions.id,createdAt:schema.sessions.createdAt,lastSeenAt:schema.sessions.lastSeenAt,ip:schema.sessions.ip,userAgent:schema.sessions.userAgent}).from(schema.sessions).where(and(eq(schema.sessions.userId,u.id),isNull(schema.sessions.revokedAt),gt(schema.sessions.expiresAt,new Date()),gt(schema.sessions.idleExpiresAt,new Date()))).orderBy(desc(schema.sessions.lastSeenAt));
  return Promise.all(rows.map(async r=>({...r,ip:r.ip&&isIP(r.ip)?r.ip:null,...describeClient(r.userAgent),...r.ip?await geographyForIp(r.ip):{country:null,region:null,city:null},current:r.id===u.sessionId})));
 });await requireUser(req);return ok({sessions});
});
const Input=z.union([z.object({id:z.uuid()}).strict(),z.object({all:z.literal(true)}).strict()]);
export const POST=api(async req=>{
 const u=await requireUser(req),input=await body(req,Input);
 return ok(await db.transaction(async tx=>{
  await lockAccount(tx,u);
  if('id'in input){const [row]=await tx.select().from(schema.sessions).where(and(eq(schema.sessions.id,input.id),eq(schema.sessions.userId,u.id)));if(!row)throw notFound('Session not found.');}
  const rows=await tx.update(schema.sessions).set({revokedAt:new Date()}).where(and(eq(schema.sessions.userId,u.id),isNull(schema.sessions.revokedAt),'all'in input?ne(schema.sessions.id,u.sessionId):eq(schema.sessions.id,input.id))).returning({id:schema.sessions.id});
  if('all' in input){
   const [current]=await tx.select({deviceId:schema.sessions.trustedDeviceId}).from(schema.sessions).where(eq(schema.sessions.id,u.sessionId));
   await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(and(eq(schema.trustedDevices.userId,u.id),isNull(schema.trustedDevices.revokedAt),current?.deviceId?ne(schema.trustedDevices.id,current.deviceId):undefined));
  }else{
   const [selected]=await tx.select({deviceId:schema.sessions.trustedDeviceId}).from(schema.sessions).where(eq(schema.sessions.id,input.id));
   if(selected?.deviceId)await tx.update(schema.trustedDevices).set({revokedAt:new Date()}).where(and(eq(schema.trustedDevices.userId,u.id),eq(schema.trustedDevices.id,selected.deviceId)));
  }
  if(rows.length)await audit(req,u,'auth.sessions_revoked',{type:'user',id:u.id},undefined,{...input,count:rows.length},tx);
  return {ok:true};
 }));
});
