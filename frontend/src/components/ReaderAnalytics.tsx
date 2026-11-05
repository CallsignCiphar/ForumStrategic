'use client';
import {useEffect,useRef} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';
import {useConsent} from './CookieConsent';
import {browserConsent} from '@/lib/consent';
import {newsroomClickValue} from '@/lib/newsroom-click';
import {subscribeReaderEvents,type ReaderInteraction,type ReaderEvent} from '@/lib/reader-events';

type Event={id:string;kind:ReaderInteraction|'engagement';duration:number;scrollDepth:number;value:string;resultCount?:number;targetPath?:string};
const endpoint='/api/v1/track/';
/** Only mounted in the publication layout. Authentication, workspaces and verification never mount it. */
export function ReaderAnalytics({initialViewId,initialPath}:{initialViewId:string|null;initialPath:string|null}){
 const pathname=usePathname(),query=useSearchParams().toString(),{ready,record}=useConsent(),navigation=useRef<{key:string;id:string}|null>(null),usedInitial=useRef(false);
 useEffect(()=>{
  if(!ready||!record?.analytics)return;
  const permitted=()=>{try{return browserConsent()?.analytics===true;}catch{return false;}};
  if(!permitted())return;
  const key=pathname+'?'+query+'|'+record.chosenAt;if(navigation.current?.key!==key){navigation.current={key,id:!usedInitial.current&&pathname===initialPath&&initialViewId?initialViewId:crypto.randomUUID()};usedInitial.current=true;}
  const controller=new AbortController();let stopped=false,token:string|null=null,id=navigation.current.id,seconds=0,depth=0,last=performance.now(),pending:Event[]=[],sending=false,opening=false,retries=0,resetting=false;
  const sample=()=>{const now=performance.now();if(document.visibilityState==='visible')seconds=Math.min(7200,seconds+Math.max(0,Math.min(5,(now-last)/1000)));last=now;};
  const engagement=():Event=>({id:crypto.randomUUID(),kind:'engagement',duration:Math.floor(seconds),scrollDepth:depth,value:''});
  const load=async()=>{
   if(stopped||opening||!permitted())return;opening=true;
   try{const url=new URL(location.href),r=await fetch(endpoint+'view',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({viewId:id,path:pathname,referrer:document.referrer,screenWidth:window.innerWidth,utmSource:url.searchParams.get('utm_source')||'',utmMedium:url.searchParams.get('utm_medium')||'',utmCampaign:url.searchParams.get('utm_campaign')||''}),signal:controller.signal});if(!r.ok)throw Error('unavailable');const data=await r.json();if(stopped||!permitted())return;if(data.reset){id=crypto.randomUUID();navigation.current={key,id};resetting=true;return;}token=data.token;retries=0;if(token)void flush();}catch{retries++;}finally{opening=false;if(resetting&&!stopped){resetting=false;void load();}}
  };
  const flush=async()=>{
   if(stopped||sending||!token||!pending.length||!permitted())return;sending=true;const batch=pending.slice(0,10),sentToken=token;
   try{const r=await fetch(endpoint+'events',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:sentToken,events:batch}),signal:controller.signal});if(!r.ok)throw Error('unavailable');const data=await r.json();if(stopped||!permitted())return;pending=pending.filter(e=>!batch.some(b=>b.id===e.id));if(data.reset){token=null;id=crypto.randomUUID();navigation.current={key,id};seconds=0;depth=0;pending=[];void load();}else if(data.token)token=data.token;}catch{/* Retry the same event UUIDs; the server deduplicates a response lost in transit. */}finally{sending=false;}
  };
  const enqueue=(event:Event)=>{if(!permitted())return;pending.push(event);if(pending.length>50)pending=pending.slice(-50);void flush();};
  const onScroll=()=>{sample();const distance=document.documentElement.scrollHeight-window.innerHeight;if(distance<=0)return;const next=Math.min(100,Math.floor(Math.max(0,window.scrollY)/distance*4)*25);if(next>depth){depth=next;enqueue(engagement());}};
  const custom=(data:ReaderEvent)=>{if(!data||typeof data.kind!=='string'||typeof data.value!=='string'||data.value.length>120)return;sample();enqueue({...engagement(),kind:data.kind,value:data.value,...typeof data.targetPath==='string'?{targetPath:data.targetPath}:{},...Number.isSafeInteger(data.resultCount)?{resultCount:data.resultCount}:{}});};
  const newsroomClick=(event:MouseEvent)=>{if(event.button!==0||!(event.target instanceof Element))return;const anchor=event.target.closest<HTMLAnchorElement>('a[data-newsroom-slug]');if(!anchor)return;const value=newsroomClickValue(anchor.href,anchor.dataset.newsroomSlug||'',location.origin,pathname);if(value)custom({kind:'ticker_click',value});};
  const final=()=>{sample();if(!token||!permitted())return;const events=[...pending.slice(-9),engagement()];try{navigator.sendBeacon(endpoint+'events',new Blob([JSON.stringify({token,events})],{type:'application/json'}));}catch{}};
  const visibility=()=>{last=performance.now();if(document.visibilityState==='hidden')final();else if(!token&&retries<4)void load();};
  let ticks=0;const interval=window.setInterval(()=>{sample();if(!permitted()){pending=[];token=null;controller.abort();return;}ticks++;if(!token&&retries<4&&ticks%5===0)void load();if(Math.floor(seconds)===10||ticks%30===0)enqueue(engagement());},1000);
  document.addEventListener('click',newsroomClick,true);window.addEventListener('scroll',onScroll,{passive:true});const unsubscribe=subscribeReaderEvents(pathname+'?'+query,record.chosenAt,custom);window.addEventListener('pagehide',final);document.addEventListener('visibilitychange',visibility);void load();
  return()=>{final();stopped=true;controller.abort();pending=[];window.clearInterval(interval);document.removeEventListener('click',newsroomClick,true);window.removeEventListener('scroll',onScroll);unsubscribe();window.removeEventListener('pagehide',final);document.removeEventListener('visibilitychange',visibility);};
 },[pathname,query,ready,record?.analytics,record?.chosenAt,initialPath,initialViewId]);
 return null;
}
