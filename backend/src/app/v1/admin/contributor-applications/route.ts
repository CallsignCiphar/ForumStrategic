import {api} from '@/server/route';
import {ok} from '@/server/http';
import {applicationList} from '@/server/application-review';
export const GET=api(async req=>ok(await applicationList(req)));
