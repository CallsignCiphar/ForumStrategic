import {api} from '@/server/route';
import {ok} from '@/server/http';
import {activityUserOptions} from '@/server/activity-log';
export const GET=api(async req=>ok(await activityUserOptions(req)));
