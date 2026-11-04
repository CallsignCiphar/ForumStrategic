import {api} from '@/server/route';
import {ok} from '@/server/http';
import {requireUser} from '@/server/session';
import {listGallery} from '@/server/gallery-management';
export const GET=api(async req=>ok(await listGallery(await requireUser(req,'gallery.view_all'),new URL(req.url).searchParams,true)));
