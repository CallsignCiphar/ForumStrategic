import {api} from '@/server/route';
import {body,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {sampleEmail,templateDefinition} from '@/server/email-templates';
import {TemplatePreview} from '@/server/email-template-settings';
import {renderStandardEmail,STANDARD_EMAIL_SOURCE_SHA256} from '@/server/standard-email';
export const POST=api(async(req,{params})=>{await requireSettingsUser(req);await body(req,TemplatePreview);const definition=templateDefinition(params.key),preview=sampleEmail(params.key);await requireSettingsUser(req);return ok({...preview,locked:true,sourceDigest:STANDARD_EMAIL_SOURCE_SHA256,sender:{from:process.env.MAIL_FROM||'Pakistan Strategic Forum <noreply@forumstrategic.com>',replyTo:process.env.MAIL_REPLY_TO||null},html:renderStandardEmail(preview.subject,preview.body,{label:definition.label,variables:preview.variables})});});
