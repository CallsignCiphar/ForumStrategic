import {ExportRequest,requestExport,exportList} from '@/server/account-exports';
import {api} from '@/server/route';import {body,ok} from '@/server/http';import {requireUser} from '@/server/session';import {limit} from '@/server/rate-limit';
export const GET=api(async req=>ok(await exportList(await requireUser(req))));
export const POST=api(async req=>{const u=await requireUser(req);await limit('account-export:'+u.id,10,3600);return ok(await requestExport(req,u,await body(req,ExportRequest)),{status:202});});
