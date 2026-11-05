import {api} from '@/server/route';import {ok} from '@/server/http';import {countGalleryEvent} from '@/server/gallery-public';
export const POST=api(async(req,{params})=>ok(await countGalleryEvent(req,params.slug,'view')));
