import {api} from '@/server/route';import {downloadAdminExport} from '@/server/admin-exports';
export const GET=api(async(req,{params})=>downloadAdminExport(req,params.id));
