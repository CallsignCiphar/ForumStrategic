import {api} from '@/server/route';import {requireUser} from '@/server/session';import {body,ok} from '@/server/http';import {limit} from '@/server/rate-limit';import {myRequests,createDeletionRequest,NewDeletionRequest} from '@/server/account-requests';
export const GET=api(async req=>ok(await myRequests(await requireUser(req))));
export const POST=api(async req=>{const u=await requireUser(req);await limit('deletion-request:'+u.id,10,3600);return ok(await createDeletionRequest(req,u,await body(req,NewDeletionRequest)),{status:201});});
