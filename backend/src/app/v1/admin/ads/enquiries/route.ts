import { api } from '@/server/route';
import { ok } from '@/server/http';
import { requireUser } from '@/server/session';
import { limit } from '@/server/rate-limit';
import { campaignEnquiries, CampaignEnquiryQuery } from '@/server/ads';

export const GET = api(async req => {
  const user = await requireUser(req, 'ads.manage');
  await limit('ads:enquiries:' + user.id, 120, 60);
  const query = CampaignEnquiryQuery.parse(new URL(req.url).searchParams.get('q') ?? '');
  return ok(await campaignEnquiries(user, query));
});
