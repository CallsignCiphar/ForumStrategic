import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {canonicalShareUrl,taggedShareUrl,shareDestinations} from '../shared/share-links.ts';
let checks=0;const eq=(a:unknown,b:unknown)=>{assert.deepEqual(a,b);checks++;};
const base='https://www.forumstrategic.com/articles/a-publication',raw=base+'?token=private&utm_source=previous&email=private%40example.invalid#private';eq(canonicalShareUrl(raw),base);
for(const target of ['whatsapp','x','facebook','copy','native'] as const){const url=new URL(taggedShareUrl(raw,target));eq(url.origin+url.pathname,base);eq([...url.searchParams],[['utm_source',target],['utm_medium','share']]);eq(url.hash,'');eq(taggedShareUrl(taggedShareUrl(raw,target),target),url.href);}
for(const url of ['javascript:alert(1)','file:///private/path','https://user:pass@www.forumstrategic.com/story']){assert.throws(()=>canonicalShareUrl(url));checks++;}
const result=shareDestinations(raw,'A title & assessment');eq(result.map(r=>r[0]),['WhatsApp','X','Facebook']);
for(const [name,url] of result){const destination=new URL(url),shared=name==='WhatsApp'?destination.searchParams.get('text')!.slice('A title & assessment '.length):destination.searchParams.get(name==='X'?'url':'u')!;eq(shared,taggedShareUrl(base,name==='WhatsApp'?'whatsapp':name==='X'?'x':'facebook'));eq(url.includes('private'),false);}
const receipt={observedAt:new Date().toISOString(),passed:true,checks,scope:'Pure public share links, exactly three external destinations, fixed channel tags, incoming query/fragment/credential exclusion',externalNetwork:false};await fs.writeFile(new URL('../docs/platform-november-2026/SHARE-LINKS-VERIFICATION.json',import.meta.url),JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
