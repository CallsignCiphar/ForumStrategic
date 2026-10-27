import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {operationsStatus} from '@/server/background-jobs';
export const GET=api(async req=>{await requireSettingsUser(req);const status=await operationsStatus();await requireSettingsUser(req);return ok(status);});
