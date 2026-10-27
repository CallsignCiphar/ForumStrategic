import {api} from '@/server/route';import {ok} from '@/server/http';import {currentLegalVersions} from '@/server/legal-versions';export const GET=api(async()=>ok(await currentLegalVersions()));
