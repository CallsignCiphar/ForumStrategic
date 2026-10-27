import {api} from '@/server/route';
import {ok} from '@/server/http';
import {listActivity} from '@/server/activity-log';
/** Compatibility endpoint shares the same current authorization and safe projection. */
export const GET=api(async req=>ok(await listActivity(req)));
