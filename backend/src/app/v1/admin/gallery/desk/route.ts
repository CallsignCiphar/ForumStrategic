import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {uploadGalleryPhoto} from '@/server/gallery-upload';
/** Staff with gallery.write_direct upload and publish a photograph under a PSF credit in one step. */
export const POST=api(async req=>ok(await uploadGalleryPhoto(req,await requireUser(req,'gallery.write_direct'),undefined,true),{status:201}));
