import {api} from '@/server/route';import {body,ok} from '@/server/http';import {AdminExportRequest,requestAdminExport,adminExportList} from '@/server/admin-exports';
export const POST=api(async req=>ok(await requestAdminExport(req,await body(req,AdminExportRequest)),{status:202}));
export const GET=api(async req=>ok(await adminExportList(req)));
