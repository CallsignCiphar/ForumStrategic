import {api} from '@/server/route';
import {ok} from '@/server/http';
import {publicDiscovery} from '@/server/discovery';
export const GET=api(async()=>ok(await publicDiscovery()));
