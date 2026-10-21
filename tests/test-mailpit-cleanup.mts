import assert from 'node:assert/strict';
/** Remove only this test's exact synthetic recipients from the isolated local mail catcher. */
export async function cleanupTestMailpit(emails:string[]){
 let count=0;
 for(const email of new Set(emails)){
  assert.match(email,/^[a-z0-9.+_-]+@example\.invalid$/i);
  const response=await fetch('http://localhost:8025/api/v1/search?query='+encodeURIComponent('to:'+email));assert.ok(response.ok,'Local mail catcher must be available for verified cleanup');
  const rows=(await response.json()).messages||[],owned=rows.filter((message:any)=>Array.isArray(message.To)&&message.To.some((to:any)=>to.Address?.toLowerCase()===email.toLowerCase()));
  if(owned.length){const result=await fetch('http://localhost:8025/api/v1/messages',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({IDs:owned.map((message:any)=>message.ID)})});assert.ok(result.ok);count+=owned.length;}
  const after=await fetch('http://localhost:8025/api/v1/search?query='+encodeURIComponent('to:'+email));assert.ok(after.ok);assert.equal(((await after.json()).messages||[]).filter((message:any)=>message.To?.some((to:any)=>to.Address?.toLowerCase()===email.toLowerCase())).length,0);
 }
 return count;
}
