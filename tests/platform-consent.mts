import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {COOKIE_POLICY_VERSION} from '../backend/src/lib/legal.ts';
import {ACCEPT_OPTIONAL,REJECT_OPTIONAL,CONSENT_VERSION,makeConsent,parseConsent,consentFromCookies,serializeConsent} from '../frontend/src/lib/consent.ts';
const now=Date.parse('2026-10-18T10:15:00Z');let checks=0;
const encode=(value:any)=>encodeURIComponent(JSON.stringify(value));
function good(v:unknown,expected:unknown){assert.deepEqual(v,expected);checks++;}
for(const choices of [REJECT_OPTIONAL,ACCEPT_OPTIONAL,{analytics:true,social:false,video:false},{analytics:false,social:true,video:false},{analytics:false,social:false,video:true}]){
 const record=makeConsent(choices,CONSENT_VERSION,now);good(parseConsent(encode(record),CONSENT_VERSION,now),record);good(record.expiresAt,Date.parse('2027-10-18T10:15:00Z'));
 good(consentFromCookies('unrelated=abc; psf_consent='+encode(record),CONSENT_VERSION,now),record);
 good(consentFromCookies('psf_consent='+encode(record)+'; psf_consent='+encode(record),CONSENT_VERSION,now),null);
 good(parseConsent(encode(record),'new-policy',now),null);good(parseConsent(encode(record),CONSENT_VERSION,record.expiresAt),null);
 assert.match(serializeConsent(record,true,now),/; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/);checks++;
 assert.ok(!serializeConsent(record,false,now).includes('Secure'));checks++;
 for(const category of ['analytics','social','video'])for(const bad of ['true','false',1,0,null,[],{}])good(parseConsent(encode({...record,[category]:bad}),CONSENT_VERSION,now),null);
}
const record=makeConsent(ACCEPT_OPTIONAL,CONSENT_VERSION,now);
for(const input of [undefined,null,'','{','%','%E0%A4%A',encode([]),encode(true),encode('accepted'),encode({...record,extra:true}),encode({...record,version:''}),encode({...record,version:1}),encode({...record,chosenAt:now+300001}),encode({...record,chosenAt:0}),encode({...record,chosenAt:now+0.1}),encode({...record,chosenAt:'yesterday'}),encode({...record,expiresAt:now}),encode({...record,expiresAt:now-1}),encode({...record,expiresAt:now+367*86400000}),encode({...record,expiresAt:'tomorrow'}),encode({...record,expiresAt:Infinity}),'x'.repeat(1025)])good(parseConsent(input,CONSENT_VERSION,now),null);
for(const key of Object.keys(record)){const { [key]:_removed,...rest}=record as any;good(parseConsent(encode(rest),CONSENT_VERSION,now),null);}
const leap=makeConsent(REJECT_OPTIONAL,CONSENT_VERSION,Date.parse('2024-02-29T10:00:00Z'));good(leap.expiresAt,Date.parse('2025-02-28T10:00:00Z'));good(parseConsent(encode(leap),CONSENT_VERSION,leap.chosenAt),leap);
const leapYear=makeConsent(REJECT_OPTIONAL,CONSENT_VERSION,Date.parse('2023-10-18T10:00:00Z'));good(parseConsent(encode(leapYear),CONSENT_VERSION,leapYear.chosenAt),leapYear);
good(makeConsent({analytics:'true',social:1,video:null} as any,CONSENT_VERSION,now),makeConsent(REJECT_OPTIONAL,CONSENT_VERSION,now));
good(consentFromCookies('psf_consent_fake='+encode(record),CONSENT_VERSION,now),null);good(consentFromCookies('psf_session=secret',CONSENT_VERSION,now),null);
good(CONSENT_VERSION,COOKIE_POLICY_VERSION);
const receipt={at:new Date().toISOString(),passed:checks,productionChanged:false,coverage:['all optional categories default off','boolean-only strict cookie schema, malformed and duplicate cookie denial','12-calendar-month expiry including leap years','version changes and expired records require a new choice','no identifiers, HTTPS Secure, SameSite=Lax, root path','frontend consent version matches legal version']};await fs.writeFile(new URL('../docs/platform-november-2026/CONSENT-REGRESSION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
