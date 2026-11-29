import {api} from '@/server/route';
import {body,notFound,ok} from '@/server/http';
import {CONFIG_SCHEMAS,readConfig,type ConfigKey} from '@/server/platform-config';
import {requireSettingUser,saveSetting,SettingChange} from '@/server/platform-settings';
function key(value:string):ConfigKey{if(!Object.hasOwn(CONFIG_SCHEMAS,value))throw notFound();return value as ConfigKey;}
export const GET=api(async(req,{params})=>{const setting=key(params.key);await requireSettingUser(req,setting);const result=await readConfig(setting);await requireSettingUser(req,setting);return ok(result);});
export const PUT=api(async(req,{params})=>{const setting=key(params.key);return ok(await saveSetting(req,await requireSettingUser(req,setting),setting,await body(req,SettingChange)));});
