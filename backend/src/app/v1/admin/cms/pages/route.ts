import {api} from '@/server/route';import {ok} from '@/server/http';import {pageList} from '@/server/page-content';export const GET=api(async req=>ok(await pageList(req)));
