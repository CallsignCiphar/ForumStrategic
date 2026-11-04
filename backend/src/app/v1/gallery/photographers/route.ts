import {api} from '@/server/route';import {ok} from '@/server/http';import {galleryPhotographers} from '@/server/gallery-public';
export const GET=api(async()=>ok(await galleryPhotographers()));
