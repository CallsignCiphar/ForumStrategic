import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const base='http://www.localhost:3001';let checks=0;
for(const path of ['/admin/featured?slot=home_top_stories','/portal/submissions/new?type=report','/admin/articles?q=Pakistan&page=2']){
 const response=await fetch(base+path,{redirect:'manual',headers:{'x-psf-return-path':'https://untrusted.invalid/path'},signal:AbortSignal.timeout(60000)});
 const target=new URL(response.headers.get('location')||'',base);
 assert.equal(target.pathname,'/sign-in');assert.equal(target.searchParams.get('next'),path);checks+=2;
}
const receipt={passed:true,checks,coverage:['workspace destination and query retained','client-supplied return header overwritten']};
await writeFile('/tmp/psf-workspace-navigation-results.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt));
