import {api} from '@/server/route';
import {body,notFound,ok} from '@/server/http';
import {CONFIG_SCHEMAS,readConfig,type ConfigKey} from '@/server/platform-config';
import {requireSettingsUser,saveSetting,SettingChange} from '@/server/platform-settings';
function key(value:string):ConfigKey{if(!Object.hasOwn(CONFIG_SCHEMAS,value))throw notFound();return value as ConfigKey;}
export const GET=api(async(req,{params})=>{await requireSettingsUser(req);const result=await readConfig(key(params.key));await requireSettingsUser(req);return ok(result);});
export const PUT=api(async(req,{params})=>ok(await saveSetting(req,await requireSettingsUser(req),key(params.key),await body(req,SettingChange))));
