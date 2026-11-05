import {api} from '@/server/route';
import {forbidden,ok} from '@/server/http';
import {requireSettingsUser} from '@/server/platform-settings';
import {readEmailTemplate} from '@/server/email-templates';
export const GET=api(async(req,{params})=>{await requireSettingsUser(req);const result=await readEmailTemplate(params.key);await requireSettingsUser(req);return ok(result);});
export const PUT=api(async req=>{await requireSettingsUser(req);throw forbidden('Email uses the code-managed PSF standard template. Editing is locked.');});
