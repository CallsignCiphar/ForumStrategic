/** Read the real local policy versions for explicitly synthetic account fixtures. */
import assert from 'node:assert/strict';
export async function testLegalVersions(){
 const base=process.env.QA_API_BASE||'http://localhost:4000';assert.ok(['http://localhost:4000','http://127.0.0.1:4000','http://localhost:4012'].includes(base));
 const response=await fetch(base+'/v1/platform/legal-versions',{signal:AbortSignal.timeout(15000)});assert.equal(response.status,200);const versions=await response.json();for(const key of ['terms','privacy','agreement'])assert.equal(typeof versions[key],'string');return versions as {terms:string;privacy:string;agreement:string};
}
