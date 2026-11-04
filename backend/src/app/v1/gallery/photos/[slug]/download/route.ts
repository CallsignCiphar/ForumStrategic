import {api} from '@/server/route';import {galleryDownload} from '@/server/gallery-public';
export const GET=api(async(req,{params})=>galleryDownload(req,params.slug));
