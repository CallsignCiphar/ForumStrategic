import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {GalleryEdit,editGallery,getGalleryDetail} from '@/server/gallery-management';
export const GET=api(async(req,{params})=>ok(await getGalleryDetail(await requireUser(req,'gallery.submit'),params.id)));
export const PATCH=api(async(req,{params})=>ok(await editGallery(req,await requireUser(req,'gallery.submit'),params.id,await body(req,GalleryEdit))));
