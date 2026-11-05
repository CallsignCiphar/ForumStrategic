import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {GalleryAction,actOnGallery} from '@/server/gallery-management';
export const POST=api(async(req,{params})=>ok(await actOnGallery(req,await requireUser(req,'gallery.view_all'),params.id,await body(req,GalleryAction),true)));
