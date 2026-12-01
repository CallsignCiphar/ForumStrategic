import type {LaunchConfiguration} from '../../../shared/launch';
import {cache} from 'react';
export type PublicPlatformConfig={turnstileSiteKey?:string|null;turnstileSecretConfigured?:boolean;googleAnalyticsMeasurementId?:string|null;modules:{research:{enabled:boolean}};launch:LaunchConfiguration;general:{siteName:string;tagline:string;dateFormat:'long'|'short';contactEmails:{contact:string;corrections:string;advertise:string;copyright:string}};consentVersion:string;maintenance:{enabled:boolean;title:string;message:string;retryAfterMinutes:number};timezone:'Asia/Karachi'};
/** Server calls pass trusted incoming network headers; only public configuration is returned; provider secrets are never returned. */
export const publicPlatformConfig = cache(async (incoming?: Headers): Promise<PublicPlatformConfig> => {
  const headers: Record<string, string> = {};
  if (incoming) {
    for (const key of ['x-forwarded-for', 'x-real-ip', ...(process.env.CLIENT_IP_HEADER ? [process.env.CLIENT_IP_HEADER] : [])]) {
      const value = incoming.get(key);
      if (value) headers[key] = value;
    }
  }
  const response = await fetch((process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '') + '/v1/platform/config', {
    headers, cache: 'no-store', signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error('Platform configuration unavailable');
  return response.json();
});
