/** Local root-operator stdio client; no network listener and no bearer credential. */
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {requireServiceValue} from './service-release.mjs';

export async function openServiceClient(plan,{inspect=false,recovery}={}){
 requireServiceValue(process.platform==='linux'&&process.getuid?.()===0,'root_linux_operator_required');
 requireServiceValue(!recovery||/^attempt-[a-z0-9_]{8,32}$/.test(recovery),'bounded_recovery_attempt_required');
 const child=spawn('/usr/bin/python3',[fileURLToPath(new URL('./service-host.py',import.meta.url)),'--sha',plan.sha,'--environment',plan.environment,...inspect?['--inspect']:[],...recovery?['--recovery',recovery]:[]],{stdio:['pipe','pipe','ignore'],env:process.env});
 const lines=createInterface({input:child.stdout}),queue=[],waiting=[];
 let ended=false;
 const fail=()=>{ended=true;for(const waiter of waiting.splice(0))waiter.reject(Error('service_host_stopped'));};
 child.on('error',fail);child.on('exit',fail);
 lines.on('line',line=>{let value;try{value=JSON.parse(line);}catch{fail();child.kill();return;}const waiter=waiting.shift();if(waiter)waiter.resolve(value);else queue.push(value);});
 const receive=()=>queue.length?Promise.resolve(queue.shift()):ended?Promise.reject(Error('service_host_stopped')):new Promise((resolve,reject)=>waiting.push({resolve,reject}));
 const bounded=async()=>{let timer;try{const value=await Promise.race([receive(),new Promise((_,reject)=>{timer=setTimeout(()=>{child.kill();reject(Error('service_host_timeout'));},960000);})]);if(value.error)throw Error(value.error);return value;}finally{clearTimeout(timer);}};
 try{
  const ready=await bounded();requireServiceValue(ready.ready===true&&JSON.stringify(ready.plan)===JSON.stringify(plan),'service_host_plan_mismatch');
  return{manifest:ready.manifest,approval:ready.approval,authorization:ready.authorization,evidence:ready.evidence,request:async(action,payload={})=>{child.stdin.write(JSON.stringify({action,payload})+'\n');return(await bounded()).result;},close:()=>{child.stdin.end();lines.close();child.kill();}};
 }catch(error){child.kill();throw error;}
}
