import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {limit} from '@/server/rate-limit';
import {ContentBulkPreview,previewContentBulk} from '@/server/content-bulk';
export const POST=api(async req=>{const actor=await requireUser(req);await limit('content-bulk-review:'+actor.id,90,900);return ok(await previewContentBulk(actor,await body(req,ContentBulkPreview)));});
