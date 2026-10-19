import {roleDirectory} from '@/server/role-listing';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {body,ok} from '@/server/http';
import {CreateRoleInput,createRole} from '@/server/role-catalogue';
export const GET=api(async req=>ok(await roleDirectory(req)));
export const POST=api(async req=>{const actor=await requireUser(req,'roles.manage'),data=await body(req,CreateRoleInput),result=await createRole(req,actor,data);return ok(result,{status:result.replayed?200:201});});
