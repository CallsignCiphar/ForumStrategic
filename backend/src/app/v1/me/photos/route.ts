import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {listGallery} from '@/server/gallery-management';
import {uploadGalleryPhoto} from '@/server/gallery-upload';
export const GET=api(async req=>ok(await listGallery(await requireUser(req,'gallery.submit'),new URL(req.url).searchParams)));
export const POST=api(async req=>ok(await uploadGalleryPhoto(req,await requireUser(req,'gallery.submit')),{status:201}));
