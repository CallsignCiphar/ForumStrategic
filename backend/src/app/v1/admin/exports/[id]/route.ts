import {api} from '@/server/route';import {ok} from '@/server/http';import {adminExportStatus} from '@/server/admin-exports';
export const GET=api(async(req,{params})=>ok(await adminExportStatus(req,params.id)));
