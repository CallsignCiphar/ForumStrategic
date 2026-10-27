import {api} from "@/server/route";
import {body,ok} from "@/server/http";
import {requireUser} from "@/server/session";
import {saveGlobeSettings,GlobeSettingsInput} from "@/server/globe-management";
export const PUT=api(async req=>ok(await saveGlobeSettings(req,await requireUser(req,"globe.manage"),await body(req,GlobeSettingsInput))));
