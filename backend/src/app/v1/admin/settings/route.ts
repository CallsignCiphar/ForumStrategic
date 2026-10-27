import {api} from '@/server/route';
import {ok} from '@/server/http';
import {settingsOverview} from '@/server/platform-settings';
export const GET=api(async req=>ok(await settingsOverview(req)));
