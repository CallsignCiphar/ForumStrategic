import {api} from '@/server/route';import {ok} from '@/server/http';import {galleryHome} from '@/server/gallery-public';
export const GET=api(async()=>ok(await galleryHome()));
