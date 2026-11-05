import {api} from '@/server/route';import {ok} from '@/server/http';import {galleryPhotographer} from '@/server/gallery-public';
export const GET=api(async(_req,{params})=>ok(await galleryPhotographer(params.slug)));
