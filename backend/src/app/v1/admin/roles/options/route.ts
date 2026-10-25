import {api} from '@/server/route';
import {requireUser} from '@/server/session';
import {ok} from '@/server/http';
import {roleCreationOptions} from '@/server/role-catalogue';
export const GET=api(async req=>ok(await roleCreationOptions(await requireUser(req,'roles.manage'))));
