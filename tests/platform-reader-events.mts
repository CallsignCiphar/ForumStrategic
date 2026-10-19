import assert from 'node:assert/strict';
import {setBrowserConsentVersion,CONSENT_VERSION,makeConsent,ACCEPT_OPTIONAL,REJECT_OPTIONAL} from '../frontend/src/lib/consent.ts';
import {readerEvent,subscribeReaderEvents,type ReaderEvent} from '../frontend/src/lib/reader-events.ts';
const received:ReaderEvent[]=[];let checks=0;
const doc={cookie:''},url={pathname:'/search',search:'?q=Pakistan%20Navy'};
Object.assign(globalThis,{window:{},document:doc,location:url});
setBrowserConsentVersion(CONSENT_VERSION);
const first=makeConsent(ACCEPT_OPTIONAL);const set=(record:unknown)=>{doc.cookie='psf_consent='+encodeURIComponent(JSON.stringify(record));};
const count=(n:number)=>{assert.equal(received.length,n);checks++;};
// No-consent events must never become eligible after later acceptance.
readerEvent('search','private query',0);set(first);
let stop=subscribeReaderEvents('/search?q=Pakistan+Navy',first.chosenAt,e=>received.push(e));count(0);stop();
// A search effect can run before the tracker effect, even on a direct document load.
readerEvent('search','Pakistan Navy',87);stop=subscribeReaderEvents('/search?q=Pakistan+Navy',first.chosenAt,e=>received.push(e));count(1);assert.equal(received[0].resultCount,87);checks++;
// During SPA navigation the old listener must not consume the next page's event.
url.search='?q=zzqxvnytrzz';readerEvent('search','zzqxvnytrzz',0);count(1);stop();
stop=subscribeReaderEvents('/search?q=zzqxvnytrzz',first.chosenAt,e=>received.push(e));count(2);assert.equal(received[1].resultCount,0);checks++;stop();
// Old-navigation events are discarded; no replay into unrelated pages.
readerEvent('search','stale',1);url.pathname='/latest';url.search='';stop=subscribeReaderEvents('/latest?',first.chosenAt,e=>received.push(e));count(2);stop();
// Withdrawal, expiry and re-consent cannot replay buffered actions.
readerEvent('share_click','copy');set(makeConsent(REJECT_OPTIONAL));stop=subscribeReaderEvents('/latest?',first.chosenAt,e=>received.push(e));count(2);stop();
set(first);readerEvent('share_click','copy');const renewed=makeConsent(ACCEPT_OPTIONAL,undefined,first.chosenAt+1);set(renewed);stop=subscribeReaderEvents('/latest?',renewed.chosenAt,e=>received.push(e));count(2);readerEvent('share_click','copy');count(3);stop();
readerEvent('search','expired',0);set({...renewed,expiresAt:Date.now()-1});stop=subscribeReaderEvents('/latest?',renewed.chosenAt,e=>received.push(e));count(3);stop();
set(renewed);setBrowserConsentVersion(null);readerEvent('share_click','copy');stop=subscribeReaderEvents('/latest?',renewed.chosenAt,e=>received.push(e));count(3);stop();setBrowserConsentVersion('new-policy');readerEvent('share_click','copy');count(3);
console.log(JSON.stringify({passed:checks,coverage:'effect-order race, SPA attribution, zero results, missing/withdrawn/expired consent and renewed-consent replay denial'}));
