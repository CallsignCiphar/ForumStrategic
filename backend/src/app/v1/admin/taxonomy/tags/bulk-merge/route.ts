import { api } from '@/server/route';
import { requireUser } from '@/server/session';
import { body, ok } from '@/server/http';
import { BulkTagAction, bulkTagChange } from '@/server/tag-management';
import { limit } from '@/server/rate-limit';

export const POST = api(async req => {
  const user = await requireUser(req, 'taxonomy.manage');
  await limit('tags:bulk-merge:' + user.id, 60, 60);
  const input = await body(req, BulkTagAction);
  const result = await bulkTagChange(req, user, input);
  if (input.action === 'review') await requireUser(req, 'taxonomy.manage');
  return ok(result);
});
