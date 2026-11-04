import {api} from '@/server/route';import {galleryOriginal} from '@/server/gallery-public';
export const GET=api(async(req,{params})=>galleryOriginal(req,params.id,false,'display'));
