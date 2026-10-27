import {api} from '@/server/route';import {requireUser} from '@/server/session';import {body,ok} from '@/server/http';import {limit} from '@/server/rate-limit';import {AdminSearch,searchAdmin,freshAdmin,assertAdmin} from '@/server/admin-overview';
/** Search text belongs in a bounded body, never in an access-log URL. */
export const POST=api(async req=>{const actor=await requireUser(req);assertAdmin(actor);await limit('admin:search:'+actor.id,60,60);const {query}=await body(req,AdminSearch,2000),data=await searchAdmin(actor,query);await freshAdmin(req,actor);return ok(data);});
