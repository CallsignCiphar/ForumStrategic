import {api} from '@/server/route';
import {ok} from '@/server/http';
import {userDirectory} from '@/server/user-listing';
export const GET=api(async req=>ok(await userDirectory(req)));
