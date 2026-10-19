import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireSettingsUser} from "@/server/platform-settings";
import {researchSettings,saveResearchSettings,ResearchSettingsInput} from "@/server/research-settings";
export const GET=api(async req=>{await requireSettingsUser(req);const value=await researchSettings();await requireSettingsUser(req);return ok(value);});
export const PUT=api(async req=>ok(await saveResearchSettings(req,await requireSettingsUser(req),await body(req,ResearchSettingsInput))));
