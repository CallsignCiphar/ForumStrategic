import {cache} from 'react';
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {notFound} from 'next/navigation';
import {localStateDestination,publicStateCopy,type PublicFailureState} from '@/lib/public-state-response';
import {site} from '@/lib/site';
import {FailureCard} from '@/components/FailureCard';
import {ButtonLink} from '@/components/ui';
import {publicPlatformConfig} from '@/lib/platform-config';

/** Proxy alone supplies the state. Direct requests cannot choose a status or disclose hidden content. */
const load=cache(async()=>{
 const incoming=await headers(),state=incoming.get('x-psf-public-state') as PublicFailureState;
 const statuses={unknown:404,hidden:404,gone:410,temporary:503,maintenance:503} as const;
 if(!Object.hasOwn(statuses,state)||String(statuses[state])!==incoming.get('x-psf-public-status'))notFound();
 const status=statuses[state],key=state==='maintenance'?'maintenance':state==='temporary'?'server-error':state==='gone'?'gone':'not-found';
 const content=await publicStateCopy(key),fields=content.fields;
 let title=String(fields.title||'Page unavailable'),description=String(fields.description||'Please try again shortly.');
 if(state==='maintenance'){
  const configured=await publicPlatformConfig(incoming).catch(()=>null);
  if(configured?.maintenance.enabled){title=configured.maintenance.title||title;description=configured.maintenance.message||description;}
 }
 return{state,status,title,description,fields,returnPath:localStateDestination(incoming.get('x-psf-state-return'),'/')};
});
export async function generateMetadata():Promise<Metadata>{const value=await load();return{title:value.title,description:value.description,robots:{index:false,follow:false}};}
export default async function PublicStateDocument(){
 const {state,status,title,description,fields,returnPath}=await load(),primary=fields.primary as {label?:string;href?:string}|undefined,secondary=fields.secondary as {label?:string;href?:string}|undefined;
 return <div className="public-failure-document">
  <a className="skip" href="#main">Skip to main content</a>
  <header><a className="brand" href="/"><img src="/brand/psf-emblem-64.png" srcSet="/brand/psf-emblem-64.png 1x, /brand/psf-emblem-300.png 2x" alt="" width={56} height={56}/><span>{site.name}</span></a></header>
  <main id="main" tabIndex={-1}>
   <FailureCard code={state==='maintenance'?'Maintenance':String(status)} eyebrow={typeof fields.eyebrow==='string'?fields.eyebrow:undefined} title={title} description={description} search={status===404}
    retry={status===503&&<ButtonLink href={returnPath} size="lg" className="rounded-full">Try again</ButtonLink>}
    primary={state==='maintenance'?{href:'/sign-in',label:'Staff sign in'}:{href:localStateDestination(primary?.href,'/latest'),label:primary?.label||'Explore latest coverage'}}
    secondary={state!=='maintenance'?{href:localStateDestination(secondary?.href,'/contact'),label:secondary?.label||'Contact PSF'}:undefined}/>
  </main>
  <footer>© 2019–{new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Asia/Karachi'}).format(new Date())} {site.name}. All rights reserved.</footer>
 </div>;
}
