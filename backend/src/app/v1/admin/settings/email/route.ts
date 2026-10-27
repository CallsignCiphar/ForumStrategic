import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {listEmailTemplates} from '@/server/email-templates';
export const GET=api(async req=>{await requireSettingsUser(req);const items=await listEmailTemplates();await requireSettingsUser(req);return ok({items});});
