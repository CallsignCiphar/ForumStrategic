import {z} from 'zod';
import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {IntegrationVersion,ProviderKind} from '@/server/integration-input';
import {testProviderIntegration} from '@/server/provider-integrations';
const Test=IntegrationVersion.extend({turnstileToken:z.string().trim().max(2048).optional()});
export const POST=api(async(req,{params})=>ok(await testProviderIntegration(req,await requireSettingsUser(req),ProviderKind.parse(params.kind),await body(req,Test,6000))));
