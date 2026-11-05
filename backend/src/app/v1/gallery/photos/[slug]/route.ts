import {api} from '@/server/route';import {ok} from '@/server/http';import {galleryPage} from '@/server/gallery-public';
export const GET=api(async(_req,{params})=>ok(await galleryPage(params.slug)));
