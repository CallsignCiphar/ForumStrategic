import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {IntegrationChange,IntegrationVersion,ProviderKind} from '@/server/integration-input';
import {saveProviderIntegration,disconnectProviderIntegration} from '@/server/provider-integrations';
export const PUT=api(async(req,{params})=>ok(await saveProviderIntegration(req,await requireSettingsUser(req),ProviderKind.parse(params.kind),await body(req,IntegrationChange,40000))));
export const DELETE=api(async(req,{params})=>ok(await disconnectProviderIntegration(req,await requireSettingsUser(req),ProviderKind.parse(params.kind),await body(req,IntegrationVersion,4000))));
