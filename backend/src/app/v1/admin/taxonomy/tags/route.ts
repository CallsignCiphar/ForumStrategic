import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body, ok} from '@/server/http';
import {CreateTag, createTag, tagsAdmin} from '@/server/tag-management';
export const GET=api(async req=>{await requireUser(req,'taxonomy.manage');const data=await tagsAdmin(new URL(req.url).searchParams);await requireUser(req,'taxonomy.manage');return ok(data);});
export const POST=api(async req=>ok(await createTag(req,await requireUser(req,'taxonomy.manage'),await body(req,CreateTag)),{status:201}));
