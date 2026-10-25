import {api} from '@/server/route';
import {ok,forbidden} from '@/server/http';
import {requireUser} from '@/server/session';
import {currentPublicArticles} from '@/server/public-visibility';
import {tagKey,tagName} from '@/server/taxonomy-tags';
import {limit} from '@/server/rate-limit';
async function contributorOrEditor(req:Request){const user=await requireUser(req,'account.self');if(!['submission.create','articles.edit_any','reports.edit_any'].some(p=>user.permissions.has(p as import('@/server/permissions').Permission)))throw forbidden();return user;}
export const GET=api(async req=>{
 const user=await contributorOrEditor(req);
 await limit(`editor:tags:${user.id}`,120,60);
 const q=tagKey(new URL(req.url).searchParams.get('q')||'').slice(0,40);
 if(!q)return ok({items:[]});
 const names=new Map<string,string>();
 for(const article of await currentPublicArticles())for(const tag of article.tags){const name=tagName(tag),key=tagKey(name);if(name.length<=40&&key.includes(q))names.set(key,name);}
 const items=[...names].sort(([a],[b])=>Number(!a.startsWith(q))-Number(!b.startsWith(q))||a.localeCompare(b)).slice(0,12).map(([,name])=>name);
 await contributorOrEditor(req);return ok({items});
});
