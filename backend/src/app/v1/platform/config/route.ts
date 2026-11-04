import {api} from '@/server/route';
import {ok} from '@/server/http';
import {turnstileRuntime,providerRuntime} from '@/server/provider-runtime';
import {readConfig} from '@/server/platform-config';
export const GET=api(async()=>{const [general,consent,maintenance,launch,modules]=await Promise.all([readConfig('general'),readConfig('consent'),readConfig('maintenance'),readConfig('launch'),readConfig('modules')]);const [turnstile,analytics]=await Promise.all([turnstileRuntime(),providerRuntime('GOOGLE_ANALYTICS')]);return ok({turnstileSiteKey:turnstile.siteKey||null,turnstileSecretConfigured:!!turnstile.secret,googleAnalyticsMeasurementId:analytics.connected?analytics.config.measurementId||null:null,modules:modules.value,general:general.value,consentVersion:consent.value.version,maintenance:maintenance.value,launch:launch.value,timezone:'Asia/Karachi'});});
