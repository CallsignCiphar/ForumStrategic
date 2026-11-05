import {api} from '@/server/route';import {galleryPublicMedia} from '@/server/gallery-public';
export const GET=api(async(_req,{params})=>galleryPublicMedia(params.id,params.variant));
