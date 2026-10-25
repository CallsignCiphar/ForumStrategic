import {api} from '@/server/route';
import {ok} from '@/server/http';
import {resolveRedirect} from '@/server/redirects';
export const GET=api(async req=>ok(await resolveRedirect(new URL(req.url).searchParams.get('path')||'')));
