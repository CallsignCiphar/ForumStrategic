import type {JobSpec} from './job-specs';
type Timer={unref:()=>unknown};
type Timers={setTimeout:(run:()=>void,ms:number)=>Timer;setInterval:(run:()=>void,ms:number)=>Timer};
/** Poll durable due times; a startup offset or a few ms of DB latency must not skip a whole interval. */
export function scheduleBackgroundJob(spec:JobSpec,run:()=>void,timers:Timers={setTimeout,setInterval}){
 const pollMs=Math.max(1000,Math.min(30000,Math.floor(spec.intervalMs/4)));
 timers.setTimeout(()=>{timers.setInterval(run,pollMs).unref();run();},spec.startAfterMs).unref();
}
