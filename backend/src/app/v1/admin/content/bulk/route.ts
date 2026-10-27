import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {limit} from '@/server/rate-limit';
import {ContentBulkAction,executeContentBulk} from '@/server/content-bulk';
export const POST=api(async req=>{const actor=await requireUser(req);await limit('content-bulk:'+actor.id,30,900);return ok(await executeContentBulk(req,actor,await body(req,ContentBulkAction)));});
