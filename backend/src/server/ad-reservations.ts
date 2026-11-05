import {sql} from 'drizzle-orm';import {schema} from '@/db/client';
/** Recoverable deletion keeps booked windows; an archived or permanently removed campaign releases them. */
export const campaignReservesWindows=()=>sql<boolean>`${schema.adCampaigns.purgedAt} is null and (${schema.adCampaigns.state} not in ('archived','deleted') or (${schema.adCampaigns.state}='deleted' and coalesce(${schema.adCampaigns.deletedFromState},'draft')<>'archived'))`;
