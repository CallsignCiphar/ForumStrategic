import {api} from '@/server/route';
import {ok} from '@/server/http';
import {readConfig} from '@/server/platform-config';
export const GET=api(async()=>{const [general,consent,maintenance,launch]=await Promise.all([readConfig('general'),readConfig('consent'),readConfig('maintenance'),readConfig('launch')]);return ok({general:general.value,consentVersion:consent.value.version,maintenance:maintenance.value,launch:launch.value,timezone:'Asia/Karachi'});});
