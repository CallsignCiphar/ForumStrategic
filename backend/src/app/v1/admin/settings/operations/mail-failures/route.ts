import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {mailFailureReview,MailFailureQuery} from '@/server/mail-failure-review';
export const GET=api(async req=>{await requireSettingsUser(req);const result=await mailFailureReview(MailFailureQuery.parse(Object.fromEntries(new URL(req.url).searchParams)));await requireSettingsUser(req);return ok(result);});
