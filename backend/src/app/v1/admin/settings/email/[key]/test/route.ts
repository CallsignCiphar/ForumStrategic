import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {testEmailTemplate,TemplatePreview} from '@/server/email-template-settings';
export const POST=api(async(req,{params})=>ok(await testEmailTemplate(req,await requireSettingsUser(req),params.key,await body(req,TemplatePreview)),{status:202}));
