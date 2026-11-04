import assert from 'node:assert/strict';
function mailpitBase(){const database=new URL(process.env.DATABASE_URL!),smtp=new URL(process.env.SMTP_URL!);assert.equal(database.hostname,'127.0.0.1');assert.equal(database.pathname,'/psf_platform_v1');assert.ok(['localhost','127.0.0.1'].includes(smtp.hostname));if(process.env.GITHUB_ACTIONS==='true'){assert.equal(database.port,'5433');assert.equal(smtp.port,'1025');return 'http://127.0.0.1:8025';}assert.equal(database.port,'15433');assert.equal(smtp.port,'11025');return 'http://127.0.0.1:18025';}
/** Remove only this test's exact synthetic recipients from the isolated local mail catcher. */
export async function cleanupTestMailpit(emails:string[]){
 let count=0;
 for(const email of new Set(emails)){
  assert.match(email,/^[a-z0-9.+_-]+@example\.invalid$/i);
  const response=await fetch(mailpitBase()+'/api/v1/search?query='+encodeURIComponent('to:'+email));assert.ok(response.ok,'Local mail catcher must be available for verified cleanup');
  const rows=(await response.json()).messages||[],owned=rows.filter((message:any)=>Array.isArray(message.To)&&message.To.some((to:any)=>to.Address?.toLowerCase()===email.toLowerCase()));
  if(owned.length){const result=await fetch(mailpitBase()+'/api/v1/messages',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({IDs:owned.map((message:any)=>message.ID)})});assert.ok(result.ok);count+=owned.length;}
  const after=await fetch(mailpitBase()+'/api/v1/search?query='+encodeURIComponent('to:'+email));assert.ok(after.ok);assert.equal(((await after.json()).messages||[]).filter((message:any)=>message.To?.some((to:any)=>to.Address?.toLowerCase()===email.toLowerCase())).length,0);
 }
 return count;
}

/** Remove staff notices only when the captured body links to one exact disposable application. */
export async function cleanupTestMailpitApplications(ids:string[]){
 let removed=0;
 async function matching(id:string){
  const response=await fetch(mailpitBase()+'/api/v1/search?query='+encodeURIComponent(id)+'&limit=200');assert.ok(response.ok);const result=await response.json();assert.ok((result.messages||[]).length<200,'Unexpectedly large application fixture mail set');const owned:string[]=[];
  for(const row of result.messages||[]){const response=await fetch(mailpitBase()+'/api/v1/message/'+encodeURIComponent(row.ID));assert.ok(response.ok);const detail=await response.json();if([detail.Text,detail.HTML].some(value=>typeof value==='string'&&value.includes('/admin/applications/'+id)))owned.push(row.ID);}
  return owned;
 }
 for(const id of new Set(ids)){assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i);const ids=await matching(id);if(ids.length){const response=await fetch(mailpitBase()+'/api/v1/messages',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({IDs:ids})});assert.ok(response.ok);removed+=ids.length;}assert.equal((await matching(id)).length,0);}
 return removed;
}
