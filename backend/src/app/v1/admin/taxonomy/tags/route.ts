import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {ok} from '@/server/http';
import {tagsAdmin} from '@/server/tag-management';
export const GET=api(async req=>{await requireUser(req,'taxonomy.manage');const data=await tagsAdmin(new URL(req.url).searchParams);await requireUser(req,'taxonomy.manage');return ok(data);});
