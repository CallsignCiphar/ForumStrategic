import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {sampleEmail} from '@/server/email-templates';
import {TemplatePreview} from '@/server/email-template-settings';
export const POST=api(async(req,{params})=>{await requireSettingsUser(req);const input=await body(req,TemplatePreview),preview=sampleEmail(params.key,input.value);await requireSettingsUser(req);return ok(preview);});
