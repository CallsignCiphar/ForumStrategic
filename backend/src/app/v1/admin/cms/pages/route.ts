import {api} from '@/server/route';import {ok,body} from '@/server/http';import {pageList,createPage,NewPage} from '@/server/page-content';export const GET=api(async req=>ok(await pageList(req)));

export const POST=api(async req=>ok(await createPage(req,await body(req,NewPage)),{status:201}));
