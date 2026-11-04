import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {uploadGalleryPhoto} from '@/server/gallery-upload';
export const POST=api(async(req,{params})=>ok(await uploadGalleryPhoto(req,await requireUser(req,'gallery.submit'),params.id),{status:201}));
