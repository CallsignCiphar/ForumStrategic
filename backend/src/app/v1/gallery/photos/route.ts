import {api} from '@/server/route';import {ok} from '@/server/http';import {galleryFeed} from '@/server/gallery-public';
export const GET=api(async req=>ok(await galleryFeed(new URL(req.url).searchParams)));
