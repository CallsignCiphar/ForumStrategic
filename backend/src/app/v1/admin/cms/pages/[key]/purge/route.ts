import {api} from '@/server/route';
import {ok,body} from '@/server/http';
import {purgePage,PagePurge} from '@/server/page-content';
export const POST=api<{key:string}>(async(req,{params})=>ok(await purgePage(req,params.key,await body(req,PagePurge))));
