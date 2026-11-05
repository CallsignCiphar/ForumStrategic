import {api} from '@/server/route';import {ok} from '@/server/http';import {publicPageLinks} from '@/server/page-content';export const GET=api(async()=>ok(await publicPageLinks()));
