import {body, ok} from '@/server/http';
import {applyGalleryQueueAction, GalleryQueueAction} from '@/server/gallery-queue-actions';
import {api} from '@/server/route';
import {requireUser} from '@/server/session';

export const POST = api(async req => {
  const actor = await requireUser(req, 'gallery.view_all');
  return ok(await applyGalleryQueueAction(req, actor, await body(req, GalleryQueueAction)));
});
