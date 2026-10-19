import {and,eq,isNull,or,sql} from 'drizzle-orm';
import {z} from 'zod';
import {db,schema} from '@/db/client';
import {contentRows,ContentFamily,requireContentAccess} from './content-management';
import {lockRoleManagement} from './role-management';
import {requireUser} from './session';
import {notFound} from './http';
import {isSuperAdmin} from './publication-authors';
import {photoBytes} from './profile-photos';
export async function contentAuthorPhoto(req:Request,params:{kind:string;id:string;author:string}){
 const kind=z.enum(['publication','submission']).parse(params.kind),id=z.uuid().parse(params.id),author=z.uuid().parse(params.author),initial=await requireUser(req);
 const authorize=()=>db.transaction(async tx=>{
  const actor=await lockRoleManagement(tx,initial,'account.self');
  const row=(await tx.execute<{family:'articles'|'reports'|'research';author_ids:string[];status:string}>(sql`${contentRows} select family,author_ids,status from content where id=${id}::uuid and kind=${kind}`)).rows[0];
  if(!row||!row.author_ids.includes(author))throw notFound();requireContentAccess(actor,ContentFamily.parse(row.family));
  if(row.family==='research'&&!actor.permissions.has('research.see_identities')||row.status==='removed_ban'&&!isSuperAdmin(actor))throw notFound();
  const [photo]=await tx.select({photo:schema.profilePhotos}).from(schema.profiles).innerJoin(schema.profilePhotos,eq(schema.profilePhotos.id,schema.profiles.photoId)).where(and(eq(schema.profiles.userId,author),eq(schema.profilePhotos.userId,author),or(isNull(schema.profilePhotos.expiresAt),sql`${schema.profilePhotos.expiresAt}>now()`)));
  if(!photo)throw notFound();return photo.photo;
 });
 const photo=await authorize(),bytes=await photoBytes(photo);if(!bytes||(await authorize()).id!==photo.id)throw notFound();
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':photo.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox",'Referrer-Policy':'no-referrer'}});
}
