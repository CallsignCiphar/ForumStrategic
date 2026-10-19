import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {BulkPreview,previewUserBulk} from '@/server/user-bulk';
export const POST=api(async req=>ok(await previewUserBulk(await requireUser(req,'users.view'),await body(req,BulkPreview))));
