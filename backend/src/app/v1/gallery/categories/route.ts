import {api} from '@/server/route';import {ok} from '@/server/http';import {publicGalleryCategories} from '@/server/gallery-domain';
export const GET=api(async()=>ok({items:await publicGalleryCategories()}));
