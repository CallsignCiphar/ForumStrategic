import {api} from '@/server/route';import {ok} from '@/server/http';import {publicSocial} from '@/server/social';export const GET=api(async()=>ok(await publicSocial()));
