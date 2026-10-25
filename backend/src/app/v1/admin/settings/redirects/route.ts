import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {redirectListing,RedirectChange,saveRedirect} from '@/server/redirects';
export const GET=api(async req=>ok(await redirectListing(req)));
export const PUT=api(async req=>ok(await saveRedirect(req,await requireSettingsUser(req),await body(req,RedirectChange))));
