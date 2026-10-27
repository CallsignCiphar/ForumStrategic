import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {readConfig} from '@/server/platform-config';
import {requireSettingsUser,bumpConsent,BumpConsent} from '@/server/platform-settings';
export const GET=api(async req=>{await requireSettingsUser(req);const result=await readConfig('consent');await requireSettingsUser(req);return ok(result);});
export const POST=api(async req=>ok(await bumpConsent(req,await requireSettingsUser(req),await body(req,BumpConsent))));
