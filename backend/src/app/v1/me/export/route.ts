import {db} from '@/db/client';
import {personalData} from '@/server/personal-data';
import {lockRoleManagement} from '@/server/role-management';
import {audit} from '@/server/audit';
import {ok} from '@/server/http';
import {limit} from '@/server/rate-limit';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
/** Compatibility for the existing Portal; the replacement account page uses queued exports. */
export const GET=api(async req=>{
 const actor=await requireUser(req);await limit(`export:user:${actor.id}`,5,3600);
 const data=await db.transaction(async tx=>{const current=await lockRoleManagement(tx,actor,'account.self');const data=await personalData(tx,current);await audit(req,current,'user.data_exported',{type:'user',id:current.id},undefined,{mode:'legacy_direct'},tx);return data;});
 return ok(data,{headers:{'Content-Disposition':`attachment; filename="psf-my-data-${new Date().toISOString().slice(0,10)}.json"`,'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
});
