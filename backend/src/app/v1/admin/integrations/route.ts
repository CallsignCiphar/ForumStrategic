import {api} from '@/server/route';
import {ok} from '@/server/http';
import {listProviderIntegrations} from '@/server/provider-integrations';
export const GET=api(async req=>ok(await listProviderIntegrations(req)));
