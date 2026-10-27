import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {readEmailTemplate} from '@/server/email-templates';
import {saveEmailTemplate,TemplateInput} from '@/server/email-template-settings';
export const GET=api(async(req,{params})=>{await requireSettingsUser(req);const result=await readEmailTemplate(params.key);await requireSettingsUser(req);return ok(result);});
export const PUT=api(async(req,{params})=>ok(await saveEmailTemplate(req,await requireSettingsUser(req),params.key,await body(req,TemplateInput))));
