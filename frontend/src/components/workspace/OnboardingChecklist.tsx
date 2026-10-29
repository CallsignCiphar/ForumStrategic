'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {accountApi} from '@/lib/auth-client';
export type OnboardingData={profileComplete:boolean;agreementRead:boolean;started:boolean;agreementVersion:string;dismissed:boolean;complete:boolean;startHref:string};
export function OnboardingChecklist({initial}:{initial:OnboardingData}){
 const [data,setData]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');const heading=useRef<HTMLHeadingElement>(null),feedback=useRef<HTMLParagraphElement>(null);
 useEffect(()=>setData(initial),[initial]);
 useEffect(()=>{if(error)feedback.current?.focus();},[error]);
 async function change(action:string){setBusy(true);setError('');try{setData(await accountApi('/me/onboarding','POST',{action,...action==='read_agreement'?{version:data.agreementVersion}:{}}));requestAnimationFrame(()=>(heading.current||document.querySelector<HTMLElement>('.portal-overview>.workspace-heading h1'))?.focus());}catch(e){setError((e as Error).message);if(action==='read_agreement'){const fresh=await accountApi<OnboardingData>('/me/onboarding').catch(()=>null);if(fresh)setData(fresh);}}finally{setBusy(false);}}
 const errorNotice=error&&<p ref={feedback} tabIndex={-1} className="auth-error" role="alert">{error}</p>;
 if(data.complete)return null;
 if(data.dismissed)return null;
 return <section className="workspace-panel onboarding-checklist" aria-labelledby="getting-started-heading"><div className="onboarding-welcome-head"><div><h2 ref={heading} tabIndex={-1} id="getting-started-heading">Getting started</h2><p>Get started with your contributor portal.</p></div><div className="onboarding-welcome-actions"><button className="text-link" disabled={busy} onClick={()=>void change('dismiss')}>Hide checklist</button></div></div>{errorNotice}<ol role="list">{[{done:data.profileComplete,label:'Complete your profile',description:'Add your bio, expertise and professional links.',href:'/portal/profile',action:'Edit profile'},{done:data.agreementRead,label:'Read the Contributor Agreement',description:'Review the terms that apply to your contributions.',href:'/contributor-agreement',action:'Read agreement'},{done:data.started,label:'Start your first piece',description:'Develop a draft for editorial review.',href:data.startHref,action:'Start writing'}].map((step,i)=><li key={step.href}><span className="checklist-marker" aria-label={step.done?'Complete':'To do'}>{step.done?'✓':i+1}</span><div className="onboarding-step-copy"><strong>{step.label}</strong><p>{step.description}</p></div><div className="btn-row"><Link className="text-link" href={step.href} {...i===1?{target:'_blank',rel:'noopener noreferrer'}:{}}>{step.action}{i===1&&<span className="sr-only"> (opens in a new tab)</span>}</Link>{i===1&&!step.done&&<button className="text-link" disabled={busy} onClick={()=>void change('read_agreement')}>Mark as read</button>}</div></li>)}</ol></section>;
}
