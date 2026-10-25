import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {BulkUserAction,executeUserBulk} from '@/server/user-bulk';
export const POST=api(async req=>ok(await executeUserBulk(req,await requireUser(req,'users.view'),await body(req,BulkUserAction))));
